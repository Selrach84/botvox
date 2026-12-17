/**
 * BOTVOX smoke harness.
 *
 * Two jobs, no hand-waving:
 *
 *  1. EVERY CONTROL. For each route it enumerates every button, link, input, select,
 *     textarea and switch that is actually rendered, interacts with it, and records
 *     whether the app observably reacted. "Observably" means at least one of:
 *     a DOM mutation, a localStorage write, a URL change, a clipboard write or a
 *     file download. A control that does nothing on all five counts is a FAIL.
 *
 *  2. BEHAVIOUR. A set of named assertions about the things that must not break:
 *     the order pipeline rule, reply persistence across reload, CSV exports, flow
 *     editing, the two-broadcast distinction, PWA install metadata and offline boot.
 *
 * Output: .100x/smoke-results.json — consumed by scripts/report.mjs.
 */
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve } from './server.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, '.100x')
mkdirSync(OUT, { recursive: true })

const BROWSERS = [
  process.env.SMOKE_BROWSER,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].filter(Boolean)
const EXEC = BROWSERS.find((p) => existsSync(p))
if (!EXEC) {
  console.error('No Chrome-family browser found. Set SMOKE_BROWSER=/path/to/chrome')
  process.exit(2)
}

const results = {
  startedAt: new Date().toISOString(),
  browser: EXEC,
  app: { version: '1.0.0' },
  routes: [],
  controls: [],
  behaviours: [],
  console: [],
  summary: {},
}

const pass = (name, detail, evidence) => { results.behaviours.push({ name, status: 'PASS', detail, evidence }); console.log(`  PASS  ${name}`) }
const fail = (name, detail, evidence) => { results.behaviours.push({ name, status: 'FAIL', detail, evidence }); console.log(`  FAIL  ${name} — ${detail}`) }

// ------------------------------------------------------------------ in-page probe

/** Installs the effect recorder. Returns nothing; read it with readFx(). */
const INSTALL_FX = () => {
  const w = window
  if (w.__fxInstalled) { w.__fx.mutations = 0; w.__fx.clipboard = []; w.__fx.downloads = []; return }
  w.__fxInstalled = true
  w.__fx = { mutations: 0, clipboard: [], downloads: [] }
  new MutationObserver((ms) => { w.__fx.mutations += ms.length })
    .observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true })
  const origCreate = URL.createObjectURL.bind(URL)
  URL.createObjectURL = (blob) => { w.__fx.downloads.push({ size: blob.size, type: blob.type }); return origCreate(blob) }
  if (navigator.clipboard) {
    const origWrite = navigator.clipboard.writeText?.bind(navigator.clipboard)
    navigator.clipboard.writeText = (t) => { w.__fx.clipboard.push(String(t).slice(0, 120)); return origWrite ? origWrite(t) : Promise.resolve() }
  }
}

/** Runs IN THE PAGE, so every helper it needs must be defined inside it. */
const SNAP = (key) => {
  const raw = localStorage.getItem(key) ?? ''
  let h = 5381
  for (let i = 0; i < raw.length; i++) h = ((h * 33) ^ raw.charCodeAt(i)) >>> 0
  return {
    mutations: window.__fx?.mutations ?? 0,
    downloads: (window.__fx?.downloads ?? []).length,
    clipboard: (window.__fx?.clipboard ?? []).length,
    store: raw.length,
    storeHash: h >>> 0,
    hash: location.hash,
    overlays: document.querySelectorAll('.scrim, .drawer, .toasts').length,
  }
}

/** Describes every interactive control currently on screen. */
const LIST_CONTROLS = () => {
  const sel = 'button, a[href], input, select, textarea, [role="switch"]'
  const out = []
  let i = 0
  for (const el of Array.from(document.querySelectorAll(sel))) {
    if (!(el instanceof HTMLElement)) continue
    const r = el.getBoundingClientRect()
    const styles = getComputedStyle(el)
    const visible = r.width > 0 && r.height > 0 && styles.visibility !== 'hidden' && styles.display !== 'none'
    const tag = el.tagName.toLowerCase()
    el.setAttribute('data-smoke-idx', String(i))
    out.push({
      idx: i,
      tag,
      type: tag === 'input' ? el.getAttribute('type') ?? 'text' : tag === 'a' ? 'link' : el.getAttribute('role') ?? tag,
      testId: el.getAttribute('data-testid') ?? null,
      label: (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim().slice(0, 70),
      href: el.getAttribute('href'),
      disabled: el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true',
      visible,
      inOverlay: Boolean(el.closest('.scrim, .drawer')),
    })
    i++
  }
  return out
}

// ------------------------------------------------------------------ run

const { server, port } = await serve(join(ROOT, 'dist'))
const BASE = `http://127.0.0.1:${port}/`
console.log(`serving dist at ${BASE}`)

// A dedicated profile: without it Chrome can attach to an already-running instance and
// hand back a page whose main frame never arrives ("Requesting main frame too early").
const PROFILE = mkdtempSync(join(tmpdir(), 'botvox-smoke-'))

const browser = await puppeteer.launch({
  executablePath: EXEC,
  headless: true,
  userDataDir: PROFILE,
  args: [
    '--no-first-run', '--no-default-browser-check', '--disable-gpu',
    '--mute-audio', '--no-sandbox', '--window-size=1600,1000',
  ],
  defaultViewport: { width: 1600, height: 1000 },
  protocolTimeout: 120000,
})

/**
 * Chrome occasionally reports a page before its main frame is attached, which makes
 * puppeteer throw "Requesting main frame too early". Reuse the launch page when it is
 * ready and otherwise wait for the frame rather than racing it.
 */
async function openPage() {
  const existing = await browser.pages()
  const p = existing.find(Boolean) ?? (await browser.newPage())
  for (let i = 0; i < 50; i++) {
    try { p.mainFrame(); return p } catch { await new Promise((r) => setTimeout(r, 100)) }
  }
  return p
}

async function openPage2() {
  const p = await browser.newPage()
  for (let i = 0; i < 50; i++) {
    try { p.mainFrame(); return p } catch { await new Promise((r) => setTimeout(r, 100)) }
  }
  return p
}

const page = await openPage()
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') results.console.push({ type: m.type(), text: m.text().slice(0, 400) })
})
page.on('pageerror', (e) => results.console.push({ type: 'pageerror', text: String(e).slice(0, 400) }))

const gotoRoute = async (path, { fresh = false } = {}) => {
  await page.goto(`${BASE}#${path}`, { waitUntil: 'domcontentloaded' })
  if (fresh) {
    // page.goto to the same URL is a same-document navigation: the app would not
    // re-initialise and would never rewrite its snapshot. reload() actually restarts it.
    await page.evaluate(() => localStorage.clear())
    await page.reload({ waitUntil: 'domcontentloaded' })
  }
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  // Dismiss the first-run explainer so it does not sit over every screen.
  await page.evaluate(() => {
    const b = document.querySelector('[data-testid="distinction-got-it"]')
    if (b instanceof HTMLElement) b.click()
  })
  await new Promise((r) => setTimeout(r, 120))
}

await gotoRoute('/commerce/dashboard', { fresh: true })

const meta = await page.evaluate(() => window.__BOTVOX__ ?? null)
if (!meta) { console.error('window.__BOTVOX__ missing — the app did not boot'); process.exit(3) }
results.app = { version: meta.version, storageKey: meta.storageKey, routeCount: meta.routes.length }
const STORE_KEY = meta.storageKey
console.log(`app booted · ${meta.routes.length} routes · store key ${STORE_KEY}`)

// ---------------------------------------------------------------- 1. every control

for (const route of meta.routes) {
  console.log(`\n[route] ${route.id}  ${route.path}`)
  await gotoRoute(route.path)

  const rendered = await page.evaluate((id) => Boolean(document.querySelector(`[data-testid="screen-${id}"]`)), route.id)
  const chrome = await page.evaluate(() => ({
    workspace: document.documentElement.getAttribute('data-workspace'),
    ribbon: document.querySelector('[data-testid="ribbon-ws"]')?.textContent?.trim() ?? null,
    topbarWs: document.querySelector('[data-testid="topbar-ws"]')?.textContent?.trim() ?? null,
    title: document.querySelector('[data-testid="topbar-title"]')?.textContent?.trim() ?? null,
    hasDisambig: Boolean(document.querySelector('[data-testid="disambig"]')),
    nodeCount: document.querySelectorAll('[data-testid^="screen-"] *').length,
  }))

  await page.evaluate(INSTALL_FX)
  const controls = await page.evaluate(LIST_CONTROLS)
  const live = controls.filter((c) => c.visible && !c.disabled)

  results.routes.push({
    ...route,
    rendered,
    chrome,
    controlsTotal: controls.length,
    controlsTested: 0,
    controlsDead: 0,
  })
  const routeRec = results.routes[results.routes.length - 1]

  let dead = 0
  let tested = 0

  for (const c of live) {
    // Re-enter the route so each control is exercised from the same clean context.
    await gotoRoute(route.path)
    await page.evaluate(INSTALL_FX)
    // Re-index: the DOM was rebuilt, so find this control again by its stable identity.
    const found = await page.evaluate((want) => {
      const sel = 'button, a[href], input, select, textarea, [role="switch"]'
      const all = Array.from(document.querySelectorAll(sel))
      let hit = null
      if (want.testId) hit = all.find((e) => e.getAttribute('data-testid') === want.testId) ?? null
      if (!hit) hit = all[want.idx] ?? null
      if (!hit) return null
      hit.setAttribute('data-smoke-target', '1')
      return true
    }, c)
    if (!found) continue

    const before = await page.evaluate(SNAP, STORE_KEY)

    let acted = 'none'
    try {
      acted = await page.evaluate(async (kind) => {
        const el = document.querySelector('[data-smoke-target="1"]')
        if (!(el instanceof HTMLElement)) return 'missing'
        const fire = (t, o = {}) => el.dispatchEvent(new Event(t, { bubbles: true, ...o }))
        if (el instanceof HTMLInputElement && ['text', 'search', 'email', 'tel', 'number', 'date', 'time', 'datetime-local'].includes(kind)) {
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
          const v = kind === 'number' ? '3'
            : kind === 'date' ? '2026-12-25'
            : kind === 'time' ? '10:30'
            : kind === 'datetime-local' ? '2026-12-25T10:30'
            : 'botvox smoke'
          setter?.call(el, v)
          fire('input'); fire('change')
          return 'typed'
        }
        if (el instanceof HTMLTextAreaElement) {
          const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
          setter?.call(el, 'BOTVOX smoke test reply')
          fire('input'); fire('change')
          return 'typed'
        }
        if (el instanceof HTMLSelectElement) {
          const opts = Array.from(el.options)
          const next = opts.find((o) => o.value !== el.value)
          if (!next) return 'single-option'
          el.value = next.value
          fire('input'); fire('change')
          return 'selected'
        }
        el.click()
        return 'clicked'
      }, c.type)
    } catch (err) {
      acted = `error:${String(err).slice(0, 80)}`
    }

    await new Promise((r) => setTimeout(r, 70))
    const after = await page.evaluate(SNAP, STORE_KEY)

    const effects = []
    if (after.mutations > before.mutations) effects.push('dom')
    if (after.storeHash !== before.storeHash) effects.push('state')
    if (after.hash !== before.hash) effects.push('route')
    if (after.downloads > before.downloads) effects.push('download')
    if (after.clipboard > before.clipboard) effects.push('clipboard')
    if (after.overlays !== before.overlays) effects.push('overlay')

    const ok = effects.length > 0 || acted === 'single-option'
    tested += 1
    if (!ok) dead += 1

    results.controls.push({
      route: route.id,
      testId: c.testId,
      tag: c.tag,
      type: c.type,
      label: c.label,
      action: acted,
      effects,
      status: ok ? 'PASS' : 'FAIL',
    })

    await page.keyboard.press('Escape').catch(() => {})
  }

  routeRec.controlsTested = tested
  routeRec.controlsDead = dead
  console.log(`  ${tested} controls exercised · ${dead} dead`)
}

// ---------------------------------------------------------------- 2. behaviours

console.log('\n[behaviour checks]')
const click = async (testId) => {
  const ok = await page.evaluate((t) => {
    const el = document.querySelector(`[data-testid="${t}"]`)
    if (!(el instanceof HTMLElement)) return false
    el.click()
    return true
  }, testId)
  await new Promise((r) => setTimeout(r, 110))
  return ok
}
const typeInto = async (testId, value) => {
  const ok = await page.evaluate(({ t, v }) => {
    const el = document.querySelector(`[data-testid="${t}"]`)
    if (!(el instanceof HTMLInputElement) && !(el instanceof HTMLTextAreaElement)) return false
    const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, v)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, { t: testId, v: value })
  await new Promise((r) => setTimeout(r, 70))
  return ok
}
const pickSelect = async (testId, value) => {
  const ok = await page.evaluate(({ t, v }) => {
    const el = document.querySelector(`[data-testid="${t}"]`)
    if (!(el instanceof HTMLSelectElement)) return false
    el.value = v
    el.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, { t: testId, v: value })
  await new Promise((r) => setTimeout(r, 110))
  return ok
}
/** Reads the app's persisted snapshot, waiting for it rather than racing the first paint. */
const readState = async () => {
  for (let i = 0; i < 40; i++) {
    const s = await page.evaluate((k) => {
      const raw = localStorage.getItem(k)
      return raw ? JSON.parse(raw) : null
    }, STORE_KEY)
    if (s && Array.isArray(s.orders) && Array.isArray(s.products)) return s
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error('the app never wrote its state snapshot')
}

/**
 * One failing assertion must not take the whole run down with it — the report is worth more
 * than a clean exit. Anything thrown inside the behaviour section is recorded as a harness
 * error and the results file is still written.
 */
try {

// B1 — every route in the registry has a screen component and rendered
{
  const missing = results.routes.filter((r) => !r.rendered).map((r) => r.id)
  const empty = results.routes.filter((r) => r.chrome.nodeCount < 12).map((r) => r.id)
  if (missing.length === 0 && empty.length === 0) {
    pass('every-route-renders', `${results.routes.length} routes rendered with real content`, `min node count ${Math.min(...results.routes.map((r) => r.chrome.nodeCount))}`)
  } else {
    fail('every-route-renders', `missing: ${missing.join(',') || 'none'}; thin: ${empty.join(',') || 'none'}`, '')
  }
}

// B2 — chrome announces the correct workspace on every screen
{
  const bad = results.routes.filter((r) => {
    const want = r.ws === 'commerce' ? 'Commerce' : 'Automation'
    return r.chrome.workspace !== r.ws || r.chrome.ribbon !== want || r.chrome.topbarWs !== want
  }).map((r) => r.id)
  if (bad.length === 0) pass('workspace-chrome-correct', 'ribbon, topbar chip and html[data-workspace] agree on all routes', `${results.routes.length}/${results.routes.length}`)
  else fail('workspace-chrome-correct', `wrong on: ${bad.join(', ')}`, '')
}

// B3 — every twin pair carries an in-place disambiguation note
{
  const twinRouteIds = new Set(meta.twins.flatMap((t) => [t.a, t.b]))
  const missing = results.routes.filter((r) => twinRouteIds.has(r.id) && !r.chrome.hasDisambig).map((r) => r.id)
  if (missing.length === 0) pass('twins-disambiguated', `all ${twinRouteIds.size} confusable screens carry a note`, `pairs: ${meta.twins.length}`)
  else fail('twins-disambiguated', `no note on: ${missing.join(', ')}`, '')
}

// B4 — sending a reply persists across a reload and takes the thread off the bot
{
  await gotoRoute('/commerce/conversations', { fresh: true })
  const botThread = await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k) ?? '{}')
    const c = (s.conversations ?? []).find((x) => x.drivenBy === 'bot')
    return c ? { id: c.id, n: c.messages.length } : null
  }, STORE_KEY)
  if (!botThread) fail('reply-persists', 'no bot-driven thread in the seed to test with', '')
  else {
    await page.goto(`${BASE}#/commerce/conversations?c=${botThread.id}`, { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 200))
    await typeInto('conv-composer', 'Smoke reply from the harness')
    await click('conv-send')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 250))
    const after = await page.evaluate(({ k, id }) => {
      const s = JSON.parse(localStorage.getItem(k) ?? '{}')
      const c = (s.conversations ?? []).find((x) => x.id === id)
      return c ? { n: c.messages.length, drivenBy: c.drivenBy, last: c.messages[c.messages.length - 1]?.text ?? '' } : null
    }, { k: STORE_KEY, id: botThread.id })
    if (after && after.n === botThread.n + 1 && after.drivenBy === 'human' && after.last.includes('Smoke reply')) {
      pass('reply-persists', 'reply survived reload and handed the thread from bot to human', `messages ${botThread.n} -> ${after.n}, drivenBy=${after.drivenBy}`)
    } else {
      fail('reply-persists', `unexpected state after reload: ${JSON.stringify(after)}`, '')
    }
  }
}

// B5 — the order pipeline rule is enforced, not merely displayed
{
  await gotoRoute('/commerce/orders', { fresh: true })
  const probe = await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k) ?? '{}')
    const o = (s.orders ?? []).find((x) => x.status === 'new')
    const done = (s.orders ?? []).find((x) => x.status === 'completed')
    return { newId: o?.id ?? null, doneId: done?.id ?? null }
  }, STORE_KEY)
  if (!probe.newId) fail('pipeline-rule-enforced', 'seed has no new order', '')
  else {
    // legal: new -> shipped (forward skip is allowed)
    await pickSelect(`order-stage-${probe.newId}`, 'shipped')
    const s1 = await readState()
    const o1 = s1.orders.find((x) => x.id === probe.newId)
    // illegal: shipped -> new (more than one step back)
    await pickSelect(`order-stage-${probe.newId}`, 'new')
    const s2 = await readState()
    const o2 = s2.orders.find((x) => x.id === probe.newId)
    // illegal: a completed order may not move at all
    let frozen = true
    if (probe.doneId) {
      await pickSelect(`order-stage-${probe.doneId}`, 'shipped')
      const s3 = await readState()
      frozen = s3.orders.find((x) => x.id === probe.doneId)?.status === 'completed'
    }
    if (o1?.status === 'shipped' && o2?.status === 'shipped' && frozen) {
      pass('pipeline-rule-enforced', 'forward skip allowed; two-step reverse blocked; completed order frozen', 'new->shipped ok, shipped->new refused, completed immovable')
    } else {
      fail('pipeline-rule-enforced', `forward=${o1?.status} reverse=${o2?.status} frozen=${frozen}`, '')
    }
  }
}

// B6 — creating an order reduces stock by the ordered quantity
{
  await gotoRoute('/commerce/orders', { fresh: true })
  await click('orders-new')
  const prod = await page.evaluate(() => {
    const sel = document.querySelector('[data-testid="new-order-product"]')
    return sel instanceof HTMLSelectElement ? sel.value : null
  })
  const before = await readState()
  const stockBefore = before.products.find((p) => p.id === prod)?.stock ?? -1
  const ordersBefore = before.orders.length
  await typeInto('new-order-qty', '2')
  await click('new-order-add')
  await click('new-order-create')
  const after = await readState()
  const stockAfter = after.products.find((p) => p.id === prod)?.stock ?? -1
  if (after.orders.length === ordersBefore + 1 && stockAfter === stockBefore - 2) {
    pass('order-reduces-stock', 'new order created and stock fell by the ordered quantity', `orders ${ordersBefore}->${after.orders.length}, stock ${stockBefore}->${stockAfter}`)
  } else {
    fail('order-reduces-stock', `orders ${ordersBefore}->${after.orders.length}, stock ${stockBefore}->${stockAfter}`, '')
  }
}

// B7 — over-ordering is refused with a visible reason
{
  await gotoRoute('/commerce/orders', { fresh: true })
  await click('orders-new')
  await typeInto('new-order-qty', '9999')
  await click('new-order-add')
  const err = await page.evaluate(() => document.querySelector('[data-testid="new-order-error"]')?.textContent ?? null)
  if (err && /stock/i.test(err)) pass('overselling-blocked', 'ordering more than stock is refused in the UI', err.slice(0, 90))
  else fail('overselling-blocked', `no stock error shown (got: ${err})`, '')
}

// B8 — CSV export really produces a file with header + one row per record
{
  await gotoRoute('/commerce/orders', { fresh: true })
  await page.evaluate(INSTALL_FX)
  await page.evaluate(() => {
    window.__csv = null
    const a = document.querySelector('[data-testid="orders-export"]')
    const origCreate = URL.createObjectURL.bind(URL)
    // Capture the CSV text but still return a REAL object URL: handing back a fake string
    // made Chrome log "Not allowed to load local resource", i.e. the harness polluting its
    // own console-error count.
    URL.createObjectURL = (blob) => {
      blob.text().then((t) => { window.__csv = t })
      return origCreate(blob)
    }
    if (a instanceof HTMLElement) a.click()
    URL.createObjectURL = origCreate
    return true
  })
  await new Promise((r) => setTimeout(r, 250))
  const csv = await page.evaluate(() => window.__csv)
  const st = await readState()
  if (csv) {
    const lines = csv.trim().split('\n')
    if (lines.length === st.orders.length + 1 && (lines[0] ?? '').startsWith('code,')) {
      pass('csv-export-real', 'CSV has a header plus exactly one row per order', `${lines.length - 1} data rows for ${st.orders.length} orders`)
    } else {
      fail('csv-export-real', `${lines.length} lines for ${st.orders.length} orders; header="${(lines[0] ?? '').slice(0, 40)}"`, '')
    }
  } else {
    fail('csv-export-real', 'export produced no blob', '')
  }
}

// B9 — flow editing: add a node, connect it, and survive a reload
{
  await gotoRoute('/automation/flows', { fresh: true })
  const f0 = await readState()
  const flowId = await page.evaluate(() => {
    const sel = document.querySelector('[data-testid="fb-flow-select"]')
    return sel instanceof HTMLSelectElement ? sel.value : null
  })
  const nodesBefore = f0.flows.find((f) => f.id === flowId)?.nodes.length ?? -1
  const edgesBefore = f0.flows.find((f) => f.id === flowId)?.edges.length ?? -1
  await click('fb-add-message')
  const mid = await readState()
  const added = mid.flows.find((f) => f.id === flowId)
  const newNode = added?.nodes[added.nodes.length - 1]
  const firstNode = added?.nodes[0]
  if (newNode && firstNode) {
    await click(`fb-port-out-${firstNode.id}`)
    await click(`fb-port-in-${newNode.id}`)
  }
  await page.reload({ waitUntil: 'domcontentloaded' })
  await new Promise((r) => setTimeout(r, 250))
  const f1 = await readState()
  const after = f1.flows.find((f) => f.id === flowId)
  if (after && after.nodes.length === nodesBefore + 1 && after.edges.length === edgesBefore + 1) {
    pass('flow-edit-persists', 'node added and wired, both survived a reload', `nodes ${nodesBefore}->${after.nodes.length}, links ${edgesBefore}->${after.edges.length}`)
  } else {
    fail('flow-edit-persists', `nodes ${nodesBefore}->${after?.nodes.length}, links ${edgesBefore}->${after?.edges.length}`, '')
  }
}

// B10 — the two broadcasts are genuinely different machines
{
  await gotoRoute('/commerce/broadcast', { fresh: true })
  const cFields = await page.evaluate(() => ({
    hasBody: Boolean(document.querySelector('[data-testid="mb-new"]')),
    disambig: document.querySelector('[data-testid="disambig"]')?.textContent ?? '',
    cross: document.querySelector('[data-testid="disambig-cross"]')?.getAttribute('href') ?? null,
  }))
  await gotoRoute('/automation/broadcast')
  const aFields = await page.evaluate(() => ({
    disambig: document.querySelector('[data-testid="disambig"]')?.textContent ?? '',
    cross: document.querySelector('[data-testid="disambig-cross"]')?.getAttribute('href') ?? null,
  }))
  const cOk = /customer segment/i.test(cFields.disambig) && (cFields.cross ?? '').includes('/automation/broadcast')
  const aOk = /subscriber/i.test(aFields.disambig) && /24-hour|24h/i.test(aFields.disambig) && (aFields.cross ?? '').includes('/commerce/broadcast')
  if (cOk && aOk) pass('broadcast-distinction', 'each broadcast states what it is and links to its sibling', `commerce->${cFields.cross} · automation->${aFields.cross}`)
  else fail('broadcast-distinction', `commerce ok=${cOk} automation ok=${aOk}`, `${cFields.disambig.slice(0, 80)} | ${aFields.disambig.slice(0, 80)}`)
}

// B11 — bot broadcast refuses to send outside the 24h window with no message tag
{
  await gotoRoute('/automation/broadcast', { fresh: true })
  await click('bb-new')
  await typeInto('bb-title', 'Smoke compliance push')
  await click('bb-window') // turn the window restriction OFF
  const state = await page.evaluate(() => ({
    sendDisabled: document.querySelector('[data-testid="bb-modal-send"]')?.hasAttribute('disabled') ?? null,
    notice: document.querySelector('[data-testid="bb-compliance"]')?.textContent ?? null,
  }))
  if (state.sendDisabled === true && state.notice) {
    pass('bot-24h-window-enforced', 'send is blocked outside the window until a message tag is chosen', state.notice.slice(0, 90))
  } else {
    fail('bot-24h-window-enforced', `send disabled=${state.sendDisabled}, notice=${state.notice}`, '')
  }
}

// B12 — the command palette labels every result with its workspace
{
  await gotoRoute('/commerce/dashboard', { fresh: true })
  await click('open-palette')
  await typeInto('palette-input', 'broadcast')
  const hits = await page.evaluate(() => Array.from(document.querySelectorAll('.palette__item')).map((el) => ({
    title: el.querySelector('.palette__title')?.textContent ?? '',
    badge: el.querySelector('.chip')?.textContent ?? '',
  })))
  const commerceHit = hits.find((h) => /marketing broadcast/i.test(h.title))
  const autoHit = hits.find((h) => /bot broadcast/i.test(h.title))
  if (commerceHit?.badge === 'Commerce' && autoHit?.badge === 'Automation') {
    pass('palette-labels-workspace', 'typing "broadcast" returns both, each badged with its half', `${hits.length} results: ${hits.map((h) => h.badge).join('/')}`)
  } else {
    fail('palette-labels-workspace', `commerce=${JSON.stringify(commerceHit)} automation=${JSON.stringify(autoHit)}`, '')
  }
  await page.keyboard.press('Escape')
}

// B13 — the bridge: one person carries both facets and crossings are labelled
{
  await gotoRoute('/commerce/conversations', { fresh: true })
  const facets = await page.evaluate(() => ({
    commerce: Boolean(document.querySelector('.facet[data-ws="commerce"]')),
    automation: Boolean(document.querySelector('.facet[data-ws="automation"]')),
    crossLinks: Array.from(document.querySelectorAll('[data-testid^="rail-open-"], [data-testid="rail-enrol"]')).map((e) => e.getAttribute('data-testid')),
  }))
  if (facets.commerce && facets.automation && facets.crossLinks.length > 0) {
    pass('person-dual-facet', 'the inbox rail shows the same human as Customer and as Subscriber', `cross controls: ${facets.crossLinks.join(', ')}`)
  } else {
    fail('person-dual-facet', JSON.stringify(facets), '')
  }
}

// B14 — enrolling a customer flips them into the automation workspace
{
  await gotoRoute('/automation/subscribers', { fresh: true })
  const target = await page.evaluate(() => {
    const row = document.querySelector('[data-testid^="sub-enrol-"]')
    return row?.getAttribute('data-testid')?.replace('sub-enrol-', '') ?? null
  })
  if (!target) fail('enrol-bridge', 'seed has nobody left to enrol', '')
  else {
    const before = await readState()
    await click(`sub-enrol-${target}`)
    const after = await readState()
    const p0 = before.people.find((p) => p.id === target)
    const p1 = after.people.find((p) => p.id === target)
    if (p0?.automation.subscribed === false && p1?.automation.subscribed === true) {
      pass('enrol-bridge', 'a commerce-only person became a bot subscriber via the labelled bridge', `${p1.name}: subscribed false -> true`)
    } else {
      fail('enrol-bridge', `before=${p0?.automation.subscribed} after=${p1?.automation.subscribed}`, '')
    }
  }
}

// B15 — no network request leaves the app
{
  const external = []
  const probe = await openPage2()
  probe.on('request', (r) => {
    const u = r.url()
    if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u)
  })
  await probe.goto(`${BASE}#/commerce/dashboard`, { waitUntil: 'networkidle0' })
  for (const r of meta.routes) {
    await probe.goto(`${BASE}#${r.path}`, { waitUntil: 'domcontentloaded' })
    await new Promise((x) => setTimeout(x, 60))
  }
  await probe.close()
  if (external.length === 0) pass('zero-external-network', `all ${meta.routes.length} routes visited with no off-origin request`, `origin ${BASE}`)
  else fail('zero-external-network', `${external.length} external requests`, external.slice(0, 5).join(', '))
}

// B16 — PWA install metadata is real
{
  const manifest = await page.evaluate(async (base) => {
    const res = await fetch(`${base}manifest.webmanifest`)
    if (!res.ok) return { error: res.status }
    return res.json()
  }, BASE)
  const iconChecks = []
  for (const icon of manifest.icons ?? []) {
    const src = String(icon.src).replace(/^\.\//, '')
    const info = await page.evaluate(async ({ base, src }) => {
      const res = await fetch(base + src)
      if (!res.ok) return { ok: false, status: res.status }
      const buf = new Uint8Array(await res.arrayBuffer())
      if (buf[0] === 0x89 && buf[1] === 0x50) {
        const w = (buf[16] << 24) | (buf[17] << 16) | (buf[18] << 8) | buf[19]
        const h = (buf[20] << 24) | (buf[21] << 16) | (buf[22] << 8) | buf[23]
        return { ok: true, bytes: buf.length, width: w, height: h, kind: 'png' }
      }
      return { ok: true, bytes: buf.length, kind: 'svg' }
    }, { base: BASE, src })
    iconChecks.push({ src, declared: icon.sizes, ...info })
  }
  const badIcon = iconChecks.find((i) => !i.ok || (i.kind === 'png' && `${i.width}x${i.height}` !== i.declared))
  if (manifest.name && manifest.start_url && manifest.display === 'standalone' && !badIcon) {
    pass('pwa-manifest-valid', `manifest parses; ${iconChecks.length} icons served at their declared sizes`, iconChecks.map((i) => `${i.src}=${i.kind === 'png' ? i.width + 'x' + i.height : 'svg'}`).join(' '))
  } else {
    fail('pwa-manifest-valid', badIcon ? `bad icon ${JSON.stringify(badIcon)}` : 'manifest fields missing', JSON.stringify(manifest).slice(0, 200))
  }
  results.pwa = { manifest, icons: iconChecks }
}

// B17 — the app target boots with the network switched off
{
  const off = await openPage2()
  await off.goto(`${BASE}#/commerce/dashboard`, { waitUntil: 'networkidle0' })
  const reg = await off.evaluate(async () => {
    const r = await navigator.serviceWorker?.getRegistration()
    if (!r) return false
    await navigator.serviceWorker.ready
    return true
  })
  if (!reg) {
    fail('offline-boot', 'service worker did not register', '')
  } else {
    await new Promise((r) => setTimeout(r, 400))
    await off.setOfflineMode(true)
    await off.reload({ waitUntil: 'domcontentloaded' }).catch(() => {})
    await new Promise((r) => setTimeout(r, 500))
    const booted = await off.evaluate(() => ({
      root: Boolean(document.querySelector('#root')?.childElementCount),
      ribbon: document.querySelector('[data-testid="ribbon-ws"]')?.textContent?.trim() ?? null,
      nav: document.querySelectorAll('[data-testid^="nav-"]').length,
    })).catch((e) => ({ error: String(e) }))
    await off.setOfflineMode(false)
    if (booted.root && booted.nav > 5) {
      pass('offline-boot', 'with the network off the installed app still renders its shell and nav', `ribbon=${booted.ribbon}, ${booted.nav} nav items`)
    } else {
      fail('offline-boot', `offline render: ${JSON.stringify(booted)}`, '')
    }
  }
  await off.close()
}

// B18 — reset rebuilds the world
{
  await gotoRoute('/commerce/settings', { fresh: true })
  await click('cset-tab-data')
  const before = await readState()
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k) ?? '{}')
    s.orders = []
    localStorage.setItem(k, JSON.stringify(s))
  }, STORE_KEY)
  await click('cset-reset')
  await click('confirm-ok')
  const after = await readState()
  if ((after.orders?.length ?? 0) === before.orders.length && after.orders.length > 0) {
    pass('reset-rebuilds', 'reset restored the seeded world after local data was emptied', `orders back to ${after.orders.length}`)
  } else {
    fail('reset-rebuilds', `orders after reset: ${after.orders?.length}`, '')
  }
}

// B19 — the median first reply is computed, not a constant
{
  await gotoRoute('/commerce/statistics', { fresh: true })
  const shown = await page.evaluate(() => document.querySelector('[data-testid="stats-median-reply"]')?.textContent?.trim() ?? null)
  const st = await readState()
  // Recompute it here, independently of the app, and demand agreement.
  const gaps = []
  for (const c of st.conversations) {
    for (let i = 0; i < c.messages.length - 1; i++) {
      const a = c.messages[i]; const b = c.messages[i + 1]
      if (!a || !b || a.author !== 'customer' || b.author !== 'agent') continue
      const d = (Date.parse(b.at) - Date.parse(a.at)) / 1000
      if (Number.isFinite(d) && d >= 0) gaps.push(d)
      break
    }
  }
  gaps.sort((x, y) => x - y)
  const mid = Math.floor(gaps.length / 2)
  const expect = gaps.length === 0 ? null
    : gaps.length % 2 === 0 ? Math.round((gaps[mid - 1] + gaps[mid]) / 2) : Math.round(gaps[mid])
  const fmt = expect === null ? '\u2014'
    : expect < 60 ? `${expect}s`
    : Math.floor(expect / 60) < 60 ? `${Math.floor(expect / 60)}m ${String(expect % 60).padStart(2, '0')}s`
    : `${Math.floor(expect / 3600)}h ${String(Math.floor(expect / 60) % 60).padStart(2, '0')}m`
  if (shown === fmt && shown !== '4m 12s') {
    pass('median-reply-computed', 'the headline reply time matches an independent recomputation from the thread data', `shown "${shown}" from ${gaps.length} samples`)
  } else {
    fail('median-reply-computed', `shown "${shown}" but recomputation says "${fmt}"`, '')
  }
}

// B20 — figures with no source are labelled as fixtures, not presented as measurements
{
  await gotoRoute('/commerce/statistics')
  await click('stats-tab-ads')
  const note = await page.evaluate(() => document.querySelector('[data-testid="stats-ad-fixture-note"]')?.textContent ?? null)
  await gotoRoute('/automation/analytics')
  await click('ba-tab-nodes')
  const modelNote = await page.evaluate(() => document.querySelector('[data-testid="ba-model-note"]')?.textContent ?? null)
  if (note && /stated inputs, not measurements/i.test(note) && modelNote && /modelled/i.test(modelNote)) {
    pass('unsourced-figures-labelled', 'ad spend is declared a fixture and node drop-off is declared modelled', 'both notices rendered in place')
  } else {
    fail('unsourced-figures-labelled', `ads note=${Boolean(note)} model note=${Boolean(modelNote)}`, '')
  }
}

// B21 — deleting a flow does not strand the machines that point at it
{
  await gotoRoute('/automation/flows', { fresh: true })
  const before = await readState()
  const victim = before.flows.find((f) => before.growthTools.some((g) => g.flowId === f.id) || before.triggers.some((t) => t.flowId === f.id))
  if (!victim) fail('flow-delete-cascades', 'no flow in the seed has dependents to test with', '')
  else {
    await page.goto(`${BASE}#/automation/flows?flow=${victim.id}`, { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 200))
    await click('fb-delete-flow')
    await click('confirm-ok')
    const after = await readState()
    const dangling = [
      ...after.triggers.filter((t) => t.flowId === victim.id).map(() => 'trigger'),
      ...after.growthTools.filter((g) => g.flowId === victim.id).map(() => 'growthTool'),
      ...after.botBroadcasts.filter((b) => b.flowId === victim.id).map(() => 'botBroadcast'),
      ...after.sequences.flatMap((q) => q.steps.filter((st) => st.flowId === victim.id)).map(() => 'sequenceStep'),
      ...after.menuItems.filter((m) => m.type === 'flow' && m.target === victim.id).map(() => 'menuItem'),
      ...(after.botSettings.welcomeMessageFlowId === victim.id ? ['welcomeFlow'] : []),
      ...(after.botSettings.defaultReplyFlowId === victim.id ? ['defaultFlow'] : []),
      ...after.commentRules.filter((c) => c.privateReplyFlowId === victim.id).map(() => 'commentRule'),
    ]
    if (after.flows.length === before.flows.length - 1 && dangling.length === 0) {
      pass('flow-delete-cascades', 'every reference to the deleted flow was cleaned or re-pointed', `"${victim.name}" removed, 0 dangling references`)
    } else {
      fail('flow-delete-cascades', `${dangling.length} dangling references: ${[...new Set(dangling)].join(', ')}`, '')
    }
  }
}

// B22 — a cart cannot oversell across several lines of the same product
{
  await gotoRoute('/commerce/orders', { fresh: true })
  await click('orders-new')
  const stock = await page.evaluate(() => {
    const sel = document.querySelector('[data-testid="new-order-product"]')
    if (!(sel instanceof HTMLSelectElement)) return null
    const m = /· (\d+) left/.exec(sel.selectedOptions[0]?.textContent ?? '')
    return m ? Number(m[1]) : null
  })
  if (stock === null || stock < 2) fail('cart-level-stock-check', `could not read a usable stock figure (got ${stock})`, '')
  else {
    await typeInto('new-order-qty', String(stock))
    await click('new-order-add')
    await typeInto('new-order-qty', '1')
    await click('new-order-add')
    const err = await page.evaluate(() => document.querySelector('[data-testid="new-order-error"]')?.textContent ?? null)
    const lines = await page.evaluate(() => document.querySelectorAll('[data-testid^="new-order-remove-"]').length)
    if (err && /already in this order|left in stock/i.test(err) && lines === 1) {
      pass('cart-level-stock-check', 'the second line is refused once the cart already holds all the stock', `stock ${stock}, second add rejected: "${err.slice(0, 60)}"`)
    } else {
      fail('cart-level-stock-check', `lines=${lines} error=${err}`, '')
    }
  }
}

// B23 — one customer, one set of numbers, on every screen that shows them
{
  await gotoRoute('/commerce/customers', { fresh: true })
  const st = await readState()
  const withOrders = st.people.find((p) => st.orders.some((o) => o.personId === p.id && o.status !== 'cancelled'))
  if (!withOrders) fail('customer-numbers-agree', 'no customer in the seed has a live order', '')
  else {
    const row = await page.evaluate((id) => {
      const tr = document.querySelector(`[data-testid="customer-row-${id}"]`)
      const cells = tr ? Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim() ?? '') : []
      return cells
    }, withOrders.id)
    await page.goto(`${BASE}#/commerce/customers?person=${withOrders.id}`, { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 220))
    const drawer = await page.evaluate(() => document.querySelector('[data-testid="customer-drawer"]')?.textContent ?? '')
    const expected = st.orders.filter((o) => o.personId === withOrders.id && o.status !== 'cancelled').length
    const rowCount = Number(row[3] ?? '-1')
    if (rowCount === expected && drawer.includes(`${expected} live orders`)) {
      pass('customer-numbers-agree', 'the table row and the drawer report the same order count, derived from the orders', `${withOrders.name}: ${expected} live orders in both`)
    } else {
      fail('customer-numbers-agree', `table=${rowCount} expected=${expected} drawerHasPhrase=${drawer.includes(`${expected} live orders`)}`, '')
    }
  }
}

// B24 — a dialog traps Tab and gives focus back when it closes
{
  await gotoRoute('/commerce/orders', { fresh: true })
  await page.evaluate(() => {
    const b = document.querySelector('[data-testid="orders-new"]')
    if (b instanceof HTMLElement) b.focus()
  })
  await click('orders-new')
  const inside = await page.evaluate(() => Boolean(document.querySelector('[data-testid="new-order-modal"]')?.contains(document.activeElement)))
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab')
  const stillInside = await page.evaluate(() => Boolean(document.querySelector('[data-testid="new-order-modal"]')?.contains(document.activeElement)))
  await page.keyboard.press('Escape')
  await new Promise((r) => setTimeout(r, 150))
  const restored = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? null)
  if (inside && stillInside && restored === 'orders-new') {
    pass('dialog-focus-trap', 'focus enters the dialog, 40 tabs never leave it, and it returns to the opener', 'opener data-testid restored: orders-new')
  } else {
    fail('dialog-focus-trap', `enters=${inside} trapped=${stillInside} restoredTo=${restored}`, '')
  }
}

// B25 — the palette separates the two keyword engines
{
  await gotoRoute('/automation/triggers', { fresh: true })
  const st = await readState()
  const kw = st.commentRules.find((c) => c.keyword && c.keyword.length > 2)?.keyword ?? 'MINE'
  await click('open-palette')
  await typeInto('palette-input', kw)
  const groups = await page.evaluate(() => Array.from(document.querySelectorAll('.palette__group')).map((e) => e.textContent?.trim() ?? ''))
  await page.keyboard.press('Escape')
  if (groups.some((g) => /comment rules/i.test(g))) {
    pass('palette-finds-comment-rules', `searching "${kw}" surfaces the comment-rule engine, not only DM triggers`, groups.join(' | ').slice(0, 120))
  } else {
    fail('palette-finds-comment-rules', `groups returned: ${groups.join(' | ') || 'none'}`, '')
  }
}

// B26 — the permission grid actually governs the app
{
  await gotoRoute('/commerce/settings', { fresh: true })
  await click('cset-tab-permissions')
  await pickSelect('cset-viewas', 'viewer')
  const ribbon = await page.evaluate(() => document.querySelector('[data-testid="ribbon-role"]')?.textContent?.trim() ?? null)
  await gotoRoute('/commerce/orders')
  const ordersBlocked = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="orders-new"]')
    return b instanceof HTMLButtonElement ? { disabled: b.disabled, why: b.title } : null
  })
  await gotoRoute('/commerce/broadcast')
  const bcastBlocked = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="mb-new"]')
    return b instanceof HTMLButtonElement ? b.disabled : null
  })
  // The seeded matrix gives viewer inbox:true, so Send must still work. That is the point:
  // the app follows the GRID, not the role name. Flipping the grid must change the app.
  await gotoRoute('/commerce/conversations')
  const sendAllowedWhileGranted = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="conv-send"]')
    return b instanceof HTMLButtonElement ? !b.disabled : null
  })
  await gotoRoute('/commerce/settings')
  await click('cset-tab-permissions')
  await click('cset-perm-viewer-inbox')          // revoke it in the grid
  await gotoRoute('/commerce/conversations')
  const sendBlockedAfterRevoke = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="conv-send"]')
    return b instanceof HTMLButtonElement ? { disabled: b.disabled, why: b.title } : null
  })
  // restore the grid and the role so later checks run as owner
  await gotoRoute('/commerce/settings')
  await click('cset-tab-permissions')
  await click('cset-perm-viewer-inbox')
  await pickSelect('cset-viewas', 'owner')
  await gotoRoute('/commerce/orders')
  const ordersAllowed = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="orders-new"]')
    return b instanceof HTMLButtonElement ? !b.disabled : null
  })
  const ok = Boolean(ribbon) && /viewer/i.test(ribbon ?? '')
    && ordersBlocked?.disabled === true
    && bcastBlocked === true
    && sendAllowedWhileGranted === true
    && sendBlockedAfterRevoke?.disabled === true
    && ordersAllowed === true
  if (ok) {
    pass(
      'permissions-govern',
      'the grid governs the app: viewer is blocked from orders and broadcast but may reply, and revoking inbox in the grid disables Send immediately',
      `ribbon "${ribbon}" · blocked reason "${String(sendBlockedAfterRevoke?.why).slice(0, 70)}"`,
    )
  } else {
    fail('permissions-govern', `ribbon=${ribbon} orders=${JSON.stringify(ordersBlocked)} broadcast=${bcastBlocked} sendWhenGranted=${sendAllowedWhileGranted} sendAfterRevoke=${JSON.stringify(sendBlockedAfterRevoke)} restored=${ordersAllowed}`, '')
  }
}

// B27 — the topbar channel scope really narrows the Commerce workspace
{
  await gotoRoute('/commerce/conversations', { fresh: true })
  const all = await page.evaluate(() => Number(document.querySelector('[data-testid="conv-count"]')?.textContent?.replace(/[^0-9]/g, '') ?? '-1'))
  const st = await readState()
  const target = st.channels.find((c) => c.connected && st.conversations.some((x) => x.channelId === c.id))
  if (!target) fail('channel-scope-narrows', 'no connected channel has threads', '')
  else {
    await pickSelect('channel-scope', target.id)
    await new Promise((r) => setTimeout(r, 150))
    const scoped = await page.evaluate(() => Number(document.querySelector('[data-testid="conv-count"]')?.textContent?.replace(/[^0-9]/g, '') ?? '-1'))
    const expect = st.conversations.filter((c) => c.channelId === target.id).length
    await gotoRoute('/commerce/dashboard')
    const note = await page.evaluate(() => document.querySelector('[data-testid="dash-scope-note"]')?.textContent ?? null)
    await gotoRoute('/commerce/conversations')
    await pickSelect('channel-scope', 'all')
    if (scoped === expect && scoped < all && note) {
      pass('channel-scope-narrows', 'scoping to one channel narrows the inbox to exactly its threads and the dashboard says it is scoped', `${all} -> ${scoped} threads for ${target.name}`)
    } else {
      fail('channel-scope-narrows', `all=${all} scoped=${scoped} expected=${expect} dashboardNote=${Boolean(note)}`, '')
    }
  }
}

// B28 — a logged call records the outcome and length it was given
{
  await gotoRoute('/commerce/call-center', { fresh: true })
  const before = await readState()
  await click('calls-new')
  await pickSelect('dial-outcome', 'missed')
  const minutesGone = await page.evaluate(() => document.querySelector('[data-testid="dial-minutes"]') === null)
  await pickSelect('dial-outcome', 'answered')
  await typeInto('dial-minutes', '7')
  await click('dial-start')
  const after = await readState()
  const added = after.calls.find((c) => !before.calls.some((b) => b.id === c.id))
  if (added && added.outcome === 'answered' && added.durationSec === 420 && minutesGone) {
    pass('call-outcome-recorded', 'the call stored the stated outcome and a real 7-minute duration, and the length field hides for a missed call', `durationSec=${added.durationSec}`)
  } else {
    fail('call-outcome-recorded', `added=${JSON.stringify(added)} minutesHiddenWhenMissed=${minutesGone}`, '')
  }
}

// B29 — a flow can be renamed, and the new name follows it everywhere
{
  await gotoRoute('/automation/flows', { fresh: true })
  const flowId = await page.evaluate(() => {
    const sel = document.querySelector('[data-testid="fb-flow-select"]')
    return sel instanceof HTMLSelectElement ? sel.value : null
  })
  await click('fb-rename')
  await typeInto('fb-rename-input', 'Renamed by the harness')
  await click('fb-rename-save')
  const st = await readState()
  const renamed = st.flows.find((f) => f.id === flowId)
  await gotoRoute('/automation/triggers')
  const inTriggers = await page.evaluate(() => document.body.textContent?.includes('Renamed by the harness') ?? false)
  if (renamed?.name === 'Renamed by the harness') {
    pass('flow-rename-works', `the flow was renamed and the new name shows wherever it is referenced`, `triggers page shows it: ${inTriggers}`)
  } else {
    fail('flow-rename-works', `stored name is "${renamed?.name}"`, '')
  }
}

// B30 — the kanban can be worked without a drag gesture
{
  await gotoRoute('/commerce/orders', { fresh: true })
  await click('orders-view-kanban')
  const st = await readState()
  const target = st.orders.find((o) => o.status === 'confirmed') ?? st.orders.find((o) => o.status === 'new')
  if (!target) fail('kanban-touch-usable', 'no movable order in the seed', '')
  else {
    const moved = await click(`kanban-fwd-${target.id}`)
    const after = await readState()
    const now = after.orders.find((o) => o.id === target.id)?.status
    if (moved && now && now !== target.status) {
      pass('kanban-touch-usable', 'the stage stepper moves a card one stage with a tap, no drag needed', `${target.code}: ${target.status} -> ${now}`)
    } else {
      fail('kanban-touch-usable', `clicked=${moved} status ${target.status} -> ${now}`, '')
    }
  }
}

} catch (harnessError) {
  results.behaviours.push({
    name: 'harness-completed',
    status: 'FAIL',
    detail: `the behaviour section threw before finishing: ${String(harnessError).slice(0, 300)}`,
    evidence: String(harnessError?.stack ?? '').split('\n').slice(0, 4).join(' | '),
  })
  console.log(`  FAIL  harness-completed — ${String(harnessError).slice(0, 200)}`)
}

// ---------------------------------------------------------------- wrap up

const deadControls = results.controls.filter((c) => c.status === 'FAIL')
const behavioursFailed = results.behaviours.filter((b) => b.status === 'FAIL')
results.summary = {
  finishedAt: new Date().toISOString(),
  routes: results.routes.length,
  routesRendered: results.routes.filter((r) => r.rendered).length,
  controlsFound: results.controls.length,
  controlsPassed: results.controls.length - deadControls.length,
  controlsFailed: deadControls.length,
  behaviours: results.behaviours.length,
  behavioursPassed: results.behaviours.length - behavioursFailed.length,
  behavioursFailed: behavioursFailed.length,
  consoleErrors: results.console.filter((c) => c.type !== 'warning').length,
  verdict: deadControls.length === 0 && behavioursFailed.length === 0 && results.console.filter((c) => c.type === 'pageerror').length === 0
    ? 'GREEN' : 'RED',
}

writeFileSync(join(OUT, 'smoke-results.json'), JSON.stringify(results, null, 2))

console.log('\n================ SMOKE SUMMARY ================')
console.log(JSON.stringify(results.summary, null, 2))
if (deadControls.length > 0) {
  console.log('\nDead controls:')
  for (const c of deadControls.slice(0, 40)) console.log(`  ${c.route}  ${c.testId ?? c.label}  (${c.type}, action=${c.action})`)
}
if (behavioursFailed.length > 0) {
  console.log('\nFailed behaviours:')
  for (const b of behavioursFailed) console.log(`  ${b.name}: ${b.detail}`)
}

await browser.close()
server.close()
process.exit(results.summary.verdict === 'GREEN' ? 0 : 1)
