/**
 * Checks the PUBLISHED site, not the local build: does the deployed webapp boot, does it
 * carry the route registry, and is the installable app's metadata reachable from there?
 */
import puppeteer from 'puppeteer-core'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = process.argv[2] ?? 'https://selrach84.github.io/botvox/'
const EXEC = [
  process.env.SMOKE_BROWSER,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
].filter(Boolean).find((p) => existsSync(p))
if (!EXEC) { console.error('no browser'); process.exit(2) }

const browser = await puppeteer.launch({
  executablePath: EXEC,
  headless: true,
  userDataDir: mkdtempSync(join(tmpdir(), 'botvox-live-')),
  args: ['--no-first-run', '--no-default-browser-check', '--disable-gpu', '--mute-audio', '--no-sandbox'],
  defaultViewport: { width: 1600, height: 1000 },
  protocolTimeout: 90000,
})
const page = await browser.newPage()
for (let i = 0; i < 40; i++) { try { page.mainFrame(); break } catch { await new Promise((r) => setTimeout(r, 100)) } }

const out = {}

// landing page
await page.goto(BASE, { waitUntil: 'networkidle2', timeout: 60000 })
out.landing = await page.evaluate(() => ({
  title: document.title,
  verdict: document.querySelector('.verdict')?.textContent?.trim() ?? null,
  appLink: document.querySelector('a[href="./app/"]')?.getAttribute('href') ?? null,
  reportLink: document.querySelector('a[href="./smoke-report.html"]')?.getAttribute('href') ?? null,
}))

// the webapp itself
await page.goto(`${BASE}app/`, { waitUntil: 'networkidle2', timeout: 60000 })
await new Promise((r) => setTimeout(r, 1200))
out.app = await page.evaluate(() => ({
  rootChildren: document.querySelector('#root')?.childElementCount ?? 0,
  routes: window.__BOTVOX__?.routes?.length ?? 0,
  twins: window.__BOTVOX__?.twins?.length ?? 0,
  ribbon: document.querySelector('[data-testid="ribbon-ws"]')?.textContent?.trim() ?? null,
  navItems: document.querySelectorAll('[data-testid^="nav-"]').length,
  workspace: document.documentElement.getAttribute('data-workspace'),
}))

// switch half, confirm the chrome follows
await page.evaluate(() => {
  const b = document.querySelector('[data-testid="distinction-got-it"]')
  if (b instanceof HTMLElement) b.click()
})
await page.goto(`${BASE}app/#/automation/flows`, { waitUntil: 'domcontentloaded' })
await new Promise((r) => setTimeout(r, 900))
out.automation = await page.evaluate(() => ({
  workspace: document.documentElement.getAttribute('data-workspace'),
  ribbon: document.querySelector('[data-testid="ribbon-ws"]')?.textContent?.trim() ?? null,
  nodes: document.querySelectorAll('[data-testid^="fb-node-"]').length,
}))

// install metadata + service worker, served from the published path
out.pwa = await page.evaluate(async (base) => {
  const m = await fetch(`${base}app/manifest.webmanifest`).then((r) => (r.ok ? r.json() : { error: r.status }))
  const sw = await fetch(`${base}app/sw.js`).then((r) => ({ ok: r.ok, type: r.headers.get('content-type') }))
  const reg = await navigator.serviceWorker?.getRegistration()
  return { name: m.name, display: m.display, icons: (m.icons ?? []).length, shortcuts: (m.shortcuts ?? []).length, sw, registered: Boolean(reg) }
}, BASE)

// the report
await page.goto(`${BASE}smoke-report.html`, { waitUntil: 'domcontentloaded', timeout: 60000 })
out.report = await page.evaluate(() => ({
  verdict: document.querySelector('.verdict')?.textContent?.trim() ?? null,
  cards: Array.from(document.querySelectorAll('.card')).slice(0, 6).map((c) => `${c.querySelector('.l')?.textContent}: ${c.querySelector('.n')?.textContent}`),
  routeBlocks: document.querySelectorAll('details.route').length,
  behaviourRows: document.querySelectorAll('table tbody tr').length,
}))

console.log(JSON.stringify(out, null, 2))
await browser.close()
