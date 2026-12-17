/**
 * Turns .100x/smoke-results.json into a single self-contained HTML report.
 * No CDN, no external font, no image reference — it opens from disk, offline, forever.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(ROOT, '.100x', 'smoke-results.json')
if (!existsSync(SRC)) {
  console.error('No smoke-results.json. Run: npm run smoke')
  process.exit(2)
}
const r = JSON.parse(readFileSync(SRC, 'utf8'))
const s = r.summary ?? {}

const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const pct = (a, b) => (b === 0 ? '0' : Math.round((a / b) * 100))

const dist = join(ROOT, 'dist')
const bundle = existsSync(dist)
  ? (() => {
      const assets = join(dist, 'assets')
      let js = 0, css = 0
      if (existsSync(assets)) {
        for (const f of readdirSafe(assets)) {
          const p = join(assets, f)
          const size = statSync(p).size
          if (f.endsWith('.js')) js += size
          if (f.endsWith('.css')) css += size
        }
      }
      return { js, css }
    })()
  : { js: 0, css: 0 }

function readdirSafe(p) {
  try { return require('node:fs').readdirSync(p) } catch { return [] }
}

const byRoute = new Map()
for (const c of r.controls ?? []) {
  if (!byRoute.has(c.route)) byRoute.set(c.route, [])
  byRoute.get(c.route).push(c)
}

const wsLabel = (ws) => (ws === 'commerce' ? 'Commerce' : 'Automation')

const effectChips = (fx) => (fx ?? []).map((f) => `<span class="fx fx-${esc(f)}">${esc(f)}</span>`).join('')

const routeRows = (r.routes ?? []).map((rt) => {
  const ctrl = byRoute.get(rt.id) ?? []
  const deadList = ctrl.filter((c) => c.status === 'FAIL')
  return `
  <details class="route ${rt.ws}" ${deadList.length ? 'open' : ''}>
    <summary>
      <span class="ws ws-${esc(rt.ws)}">${esc(wsLabel(rt.ws))}</span>
      <span class="rname">${esc(rt.label)}</span>
      <code>${esc(rt.path)}</code>
      <span class="grow"></span>
      <span class="pill ${rt.rendered ? 'ok' : 'bad'}">${rt.rendered ? 'rendered' : 'NOT RENDERED'}</span>
      <span class="pill ${rt.chrome?.hasDisambig ? 'ok' : 'muted'}">${rt.chrome?.hasDisambig ? 'distinction note' : 'no note'}</span>
      <span class="pill">${ctrl.length} controls</span>
      <span class="pill ${deadList.length ? 'bad' : 'ok'}">${deadList.length} dead</span>
    </summary>
    <div class="rbody">
      <dl class="kv">
        <dt>html[data-workspace]</dt><dd><code>${esc(rt.chrome?.workspace)}</code></dd>
        <dt>Ribbon reads</dt><dd><code>${esc(rt.chrome?.ribbon)}</code></dd>
        <dt>Topbar chip reads</dt><dd><code>${esc(rt.chrome?.topbarWs)}</code></dd>
        <dt>Rendered elements</dt><dd>${esc(rt.chrome?.nodeCount)}</dd>
        <dt>Confusable twin</dt><dd>${rt.twin ? `<code>${esc(rt.twin)}</code>` : '<span class="muted">none</span>'}</dd>
      </dl>
      <table class="ctl">
        <thead><tr><th>Control</th><th>Kind</th><th>Action</th><th>Observed effect</th><th>Result</th></tr></thead>
        <tbody>
          ${ctrl.map((c) => `<tr class="${c.status === 'FAIL' ? 'row-bad' : ''}">
            <td><code>${esc(c.testId ?? '—')}</code><div class="lbl">${esc(c.label)}</div></td>
            <td>${esc(c.type)}</td>
            <td>${esc(c.action)}</td>
            <td>${effectChips(c.effects) || '<span class="muted">none</span>'}</td>
            <td><span class="pill ${c.status === 'PASS' ? 'ok' : 'bad'}">${esc(c.status)}</span></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </details>`
}).join('')

const behaviourRows = (r.behaviours ?? []).map((b) => `
  <tr class="${b.status === 'FAIL' ? 'row-bad' : ''}">
    <td><code>${esc(b.name)}</code></td>
    <td>${esc(b.detail)}</td>
    <td class="ev">${esc(b.evidence)}</td>
    <td><span class="pill ${b.status === 'PASS' ? 'ok' : 'bad'}">${esc(b.status)}</span></td>
  </tr>`).join('')

const consoleRows = (r.console ?? []).length === 0
  ? '<tr><td colspan="2" class="muted">No console error or warning was emitted during the run.</td></tr>'
  : r.console.map((c) => `<tr><td><span class="pill ${c.type === 'pageerror' ? 'bad' : 'warn'}">${esc(c.type)}</span></td><td><code>${esc(c.text)}</code></td></tr>`).join('')

const iconRows = (r.pwa?.icons ?? []).map((i) => `
  <tr>
    <td><code>${esc(i.src)}</code></td>
    <td>${esc(i.declared)}</td>
    <td>${i.kind === 'png' ? esc(`${i.width}x${i.height}`) : 'vector'}</td>
    <td>${esc(i.bytes)} bytes</td>
    <td><span class="pill ${i.ok && (i.kind !== 'png' || `${i.width}x${i.height}` === i.declared) ? 'ok' : 'bad'}">${i.ok ? 'served' : 'missing'}</span></td>
  </tr>`).join('')

const verdict = s.verdict ?? 'UNKNOWN'

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BOTVOX — smoke test report</title>
<style>
  :root {
    --bg:#0b0e14; --bg1:#11151d; --bg2:#161b25; --bg3:#1d2330;
    --line:#242c3a; --fg:#e8ecf4; --fg1:#a7b1c2; --fg2:#6f7b8e;
    --ok:#22c55e; --bad:#ef4444; --warn:#f59e0b; --info:#3b82f6;
    --commerce:#00b5a3; --automation:#7c5cff;
    --mono: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  * { box-sizing:border-box }
  body { margin:0; background:var(--bg); color:var(--fg); font:14px/1.55 ui-sans-serif,-apple-system,"Segoe UI",Inter,sans-serif; -webkit-font-smoothing:antialiased }
  .wrap { max-width:1180px; margin:0 auto; padding:34px 20px 80px }
  header.hero { border:1px solid var(--line); border-radius:18px; padding:26px 28px; background:linear-gradient(135deg,rgba(0,181,163,.12),rgba(124,92,255,.12)); margin-bottom:26px }
  h1 { margin:0 0 6px; font-size:28px; letter-spacing:-.02em }
  h1 em { font-style:normal; background:linear-gradient(90deg,var(--commerce),var(--automation)); -webkit-background-clip:text; background-clip:text; color:transparent }
  .sub { color:var(--fg1); margin:0 0 16px; max-width:76ch }
  h2 { font-size:18px; margin:34px 0 12px; letter-spacing:-.01em }
  h3 { font-size:14px; margin:22px 0 8px; color:var(--fg1) }
  p { color:var(--fg1) }
  code { font-family:var(--mono); font-size:.9em; color:var(--fg) }
  .muted { color:var(--fg2) }
  .grow { flex:1 }
  .verdict { display:inline-flex; align-items:center; gap:9px; font-size:13px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; padding:7px 15px; border-radius:999px }
  .verdict.GREEN { background:rgba(34,197,94,.16); color:var(--ok); border:1px solid rgba(34,197,94,.45) }
  .verdict.RED { background:rgba(239,68,68,.16); color:var(--bad); border:1px solid rgba(239,68,68,.45) }
  .cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; margin:20px 0 0 }
  .card { background:var(--bg1); border:1px solid var(--line); border-radius:13px; padding:15px }
  .card .n { font-size:26px; font-weight:750; letter-spacing:-.02em; font-variant-numeric:tabular-nums }
  .card .l { font-size:10.5px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:var(--fg2); margin-bottom:7px }
  .card .f { font-size:11.5px; color:var(--fg2); margin-top:5px }
  table { width:100%; border-collapse:collapse; background:var(--bg1); border:1px solid var(--line); border-radius:13px; overflow:hidden }
  th { text-align:left; font-size:10.5px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:var(--fg2); padding:10px 13px; border-bottom:1px solid var(--line); background:var(--bg2) }
  td { padding:9px 13px; border-bottom:1px solid rgba(36,44,58,.6); vertical-align:top; font-size:13px }
  tr:last-child td { border-bottom:0 }
  tr.row-bad { background:rgba(239,68,68,.08) }
  .pill { display:inline-block; padding:2px 9px; border-radius:999px; font-size:11px; font-weight:650; background:var(--bg3); color:var(--fg1); border:1px solid var(--line); white-space:nowrap }
  .pill.ok { color:var(--ok); border-color:rgba(34,197,94,.4); background:rgba(34,197,94,.12) }
  .pill.bad { color:var(--bad); border-color:rgba(239,68,68,.4); background:rgba(239,68,68,.12) }
  .pill.warn { color:var(--warn); border-color:rgba(245,158,11,.4); background:rgba(245,158,11,.12) }
  .pill.muted { color:var(--fg2) }
  .ws { font-size:10px; font-weight:800; letter-spacing:.07em; text-transform:uppercase; padding:2px 8px; border-radius:999px; white-space:nowrap }
  .ws-commerce { color:var(--commerce); background:rgba(0,181,163,.13); border:1px solid rgba(0,181,163,.4) }
  .ws-automation { color:var(--automation); background:rgba(124,92,255,.13); border:1px solid rgba(124,92,255,.4) }
  details.route { background:var(--bg1); border:1px solid var(--line); border-radius:13px; margin-bottom:9px; overflow:hidden }
  details.route[open] { border-color:var(--fg2) }
  summary { display:flex; align-items:center; gap:10px; padding:12px 15px; cursor:pointer; list-style:none; flex-wrap:wrap }
  summary::-webkit-details-marker { display:none }
  .rname { font-weight:650 }
  .rbody { padding:0 15px 15px; border-top:1px solid var(--line) }
  .ctl { margin-top:12px }
  .lbl { color:var(--fg2); font-size:11.5px; margin-top:2px; max-width:34ch }
  .ev { color:var(--fg2); font-family:var(--mono); font-size:11.5px }
  .fx { display:inline-block; padding:1px 7px; border-radius:999px; font-size:10.5px; font-weight:650; margin:1px 2px 1px 0; border:1px solid var(--line); background:var(--bg3) }
  .fx-dom { color:var(--info); border-color:rgba(59,130,246,.4) }
  .fx-state { color:var(--ok); border-color:rgba(34,197,94,.4) }
  .fx-route { color:var(--automation); border-color:rgba(124,92,255,.4) }
  .fx-download, .fx-clipboard { color:var(--warn); border-color:rgba(245,158,11,.4) }
  .fx-overlay { color:var(--commerce); border-color:rgba(0,181,163,.4) }
  dl.kv { display:grid; grid-template-columns:auto 1fr; gap:4px 16px; margin:12px 0 0; font-size:12.5px }
  dl.kv dt { color:var(--fg2) }
  dl.kv dd { margin:0 }
  .note { border:1px solid var(--line); border-left:3px solid var(--commerce); background:var(--bg1); border-radius:11px; padding:13px 15px; margin:14px 0; font-size:13px }
  .note.auto { border-left-color:var(--automation) }
  .note.warn { border-left-color:var(--warn) }
  footer { margin-top:40px; padding-top:18px; border-top:1px solid var(--line); color:var(--fg2); font-size:12px }
  ul { color:var(--fg1) }
  li { margin-bottom:5px }
</style>
</head>
<body>
<div class="wrap">

<header class="hero">
  <h1>BOT<em>VOX</em> — smoke test report</h1>
  <p class="sub">
    Two product surfaces in one app, kept strictly distinct: a <strong>Commerce</strong> workspace in the lineage of
    pancake.ph, and an <strong>Automation</strong> workspace in the lineage of botcake.io. This report records what was
    actually driven in a headless browser, control by control.
  </p>
  <span class="verdict ${esc(verdict)}">${esc(verdict)}</span>
  <div class="cards">
    <div class="card"><div class="l">Routes</div><div class="n">${esc(s.routesRendered)}/${esc(s.routes)}</div><div class="f">rendered with real content</div></div>
    <div class="card"><div class="l">Controls exercised</div><div class="n">${esc(s.controlsFound)}</div><div class="f">every visible, enabled control</div></div>
    <div class="card"><div class="l">Controls functional</div><div class="n">${esc(s.controlsPassed)}</div><div class="f">${pct(s.controlsPassed ?? 0, s.controlsFound ?? 1)}% produced an observable effect</div></div>
    <div class="card"><div class="l">Dead controls</div><div class="n" style="color:${(s.controlsFailed ?? 0) > 0 ? 'var(--bad)' : 'var(--ok)'}">${esc(s.controlsFailed)}</div><div class="f">rendered but did nothing</div></div>
    <div class="card"><div class="l">Behaviour checks</div><div class="n">${esc(s.behavioursPassed)}/${esc(s.behaviours)}</div><div class="f">named assertions</div></div>
    <div class="card"><div class="l">Console errors</div><div class="n" style="color:${(s.consoleErrors ?? 0) > 0 ? 'var(--warn)' : 'var(--ok)'}">${esc(s.consoleErrors)}</div><div class="f">during the whole run</div></div>
  </div>
</header>

<h2>What “functional” means here</h2>
<div class="note">
  A control counts as functional only if interacting with it produced at least one <em>observable</em> effect:
  a DOM mutation, a write to the app's <code>localStorage</code> snapshot, a route change, an overlay opening or
  closing, a clipboard write, or a real file download. The harness records which of those fired for every single
  control. A control that rendered and produced none of them is reported as <strong>dead</strong>, not as a stub,
  not as "by design".
</div>
<div class="note warn">
  <strong>Scope, stated plainly.</strong> BOTVOX is a self-contained front end over seeded local data. Both source
  dashboards (<code>pancake.ph/dashboard</code>, <code>botcake.io/dashboard</code>) sit behind OAuth, so the feature
  surface comes from public documentation and public bundles, never from an authenticated session. Nothing in the
  shipped app contacts a network — assertion <code>zero-external-network</code> below checks that on every route.
  Sends, broadcasts and calls update local state and say so in the UI.
</div>

<h2>Behaviour checks</h2>
<p>Named assertions about the things that must not break. Each row is a real interaction, not a render check.</p>
<table>
  <thead><tr><th style="width:200px">Assertion</th><th>What it proves</th><th style="width:230px">Evidence</th><th style="width:80px">Result</th></tr></thead>
  <tbody>${behaviourRows}</tbody>
</table>

<h2>The two halves, and why they cannot be confused</h2>
<div class="note">
  <strong>Commerce</strong> (teal) is what humans do: answer a thread, take an order, pack it, ship it, report the money.
</div>
<div class="note auto">
  <strong>Automation</strong> (violet) is what the bot does: match a keyword, run a flow, auto-reply to a comment, push a sequence.
</div>
<p>
  Seven capabilities exist on both sides and are the only places a user could get lost. Each of those screens carries an
  in-place note saying what it is and linking to its sibling; assertion <code>twins-disambiguated</code> checks every one
  of them, and <code>palette-labels-workspace</code> checks that searching an ambiguous word returns both, each badged.
</p>

<h2>Every route, every control</h2>
<p>Expand a route to see each control, what the harness did to it, and which effect fired.</p>
${routeRows}

<h2>Installable app target (PWA)</h2>
<p>The <em>webapp</em> is the static build served over HTTP. The <em>app</em> is the same build installed from the browser, which requires valid install metadata and an offline boot.</p>
<table>
  <thead><tr><th>Icon</th><th>Declared</th><th>Actual</th><th>Size</th><th>Result</th></tr></thead>
  <tbody>${iconRows || '<tr><td colspan="5" class="muted">No icon data recorded.</td></tr>'}</tbody>
</table>
<dl class="kv" style="margin-top:14px">
  <dt>Manifest name</dt><dd><code>${esc(r.pwa?.manifest?.name)}</code></dd>
  <dt>Display mode</dt><dd><code>${esc(r.pwa?.manifest?.display)}</code></dd>
  <dt>Start URL</dt><dd><code>${esc(r.pwa?.manifest?.start_url)}</code></dd>
  <dt>Shortcuts</dt><dd>${esc((r.pwa?.manifest?.shortcuts ?? []).length)} jump targets</dd>
  <dt>Bundle shipped</dt><dd>${esc(Math.round(bundle.js / 1024))} kB JavaScript · ${esc(Math.round(bundle.css / 1024))} kB CSS</dd>
</dl>

<h2>Console output during the run</h2>
<p>Every error and warning Chrome emitted across the whole run, verbatim. An empty table
means the app produced none.</p>
<table>
  <thead><tr><th style="width:110px">Type</th><th>Message</th></tr></thead>
  <tbody>${consoleRows}</tbody>
</table>

<h2>How to reproduce this report</h2>
<pre class="note" style="font-family:var(--mono); font-size:12px; white-space:pre-wrap"><code>npm install
npm run build        # typecheck + production bundle
npm run smoke        # drives every control in headless Chrome
npm run report       # regenerates this file from .100x/smoke-results.json</code></pre>

<footer>
  Run started ${esc(r.startedAt)} · finished ${esc(s.finishedAt)} · browser <code>${esc(r.browser)}</code> ·
  app version <code>${esc(r.app?.version)}</code> · store key <code>${esc(r.app?.storageKey)}</code>.
  Generated by <code>scripts/report.mjs</code> from <code>.100x/smoke-results.json</code>. No figure on this page was typed by hand.
</footer>

</div>
</body>
</html>
`

mkdirSync(join(ROOT, 'docs'), { recursive: true })
writeFileSync(join(ROOT, 'docs', 'smoke-report.html'), html)
writeFileSync(join(ROOT, 'docs', 'smoke-results.json'), JSON.stringify(r, null, 2))
console.log(`wrote docs/smoke-report.html (${Math.round(html.length / 1024)} kB) — verdict ${verdict}`)
