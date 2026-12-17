/**
 * Assembles the GitHub Pages payload in docs/:
 *   docs/index.html         landing page linking both deliverables
 *   docs/app/               the webapp build (also the installable PWA)
 *   docs/smoke-report.html  the test report (written by report.mjs)
 *
 * Pages serves from main:/docs, so everything a reader needs is one commit away.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist')
const DOCS = join(ROOT, 'docs')

if (!existsSync(DIST)) {
  console.error('No dist/. Run: npm run build')
  process.exit(2)
}

mkdirSync(DOCS, { recursive: true })
cpSync(DIST, join(DOCS, 'app'), { recursive: true })

// Publish the working record next to the deliverables: the brief it had to satisfy, the
// review rounds, and every decision taken without the owner.
mkdirSync(join(DOCS, 'run'), { recursive: true })
for (const [from, to] of [
  ['project.md', 'brief-and-rules.md'],
  ['JUDGE.md', 'review-rounds.md'],
  ['decisions.tsv', 'decisions.tsv'],
  ['STATE.md', 'state.md'],
]) {
  const src = join(ROOT, '.100x', from)
  if (existsSync(src)) cpSync(src, join(DOCS, 'run', to))
}
// Pages would otherwise run the output through Jekyll and drop _-prefixed files.
writeFileSync(join(DOCS, '.nojekyll'), '')

let s = { verdict: 'not run', routes: 0, controlsFound: 0, controlsPassed: 0, controlsFailed: 0, behaviours: 0, behavioursPassed: 0 }
const resPath = join(ROOT, '.100x', 'smoke-results.json')
if (existsSync(resPath)) s = { ...s, ...JSON.parse(readFileSync(resPath, 'utf8')).summary }

const pctOk = s.controlsFound ? Math.round((s.controlsPassed / s.controlsFound) * 100) : 0

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BOTVOX — commerce inbox + bot automation studio</title>
<meta name="description" content="One app with two strictly separate halves: a Pancake-style omnichannel commerce inbox and a BotCake-style chatbot automation studio.">
<style>
  :root { --bg:#0b0e14; --bg1:#11151d; --line:#242c3a; --fg:#e8ecf4; --fg1:#a7b1c2; --fg2:#6f7b8e;
          --commerce:#00b5a3; --automation:#7c5cff; --ok:#22c55e; --bad:#ef4444;
          --mono: ui-monospace, SFMono-Regular, Menlo, monospace; }
  * { box-sizing:border-box }
  body { margin:0; background:var(--bg); color:var(--fg); font:15px/1.6 ui-sans-serif,-apple-system,"Segoe UI",Inter,sans-serif; -webkit-font-smoothing:antialiased }
  .wrap { max-width:940px; margin:0 auto; padding:56px 20px 90px }
  h1 { font-size:46px; margin:0 0 8px; letter-spacing:-.03em }
  h1 em { font-style:normal; background:linear-gradient(90deg,var(--commerce),var(--automation)); -webkit-background-clip:text; background-clip:text; color:transparent }
  .tag { color:var(--fg1); font-size:17px; margin:0 0 30px; max-width:62ch }
  h2 { font-size:19px; margin:44px 0 12px; letter-spacing:-.01em }
  p { color:var(--fg1) }
  code { font-family:var(--mono); font-size:.9em; color:var(--fg) }
  a { color:var(--commerce) }
  .halves { display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:14px; margin:26px 0 }
  .half { border:1px solid var(--line); border-radius:15px; padding:20px; background:var(--bg1) }
  .half.c { border-left:4px solid var(--commerce) }
  .half.a { border-left:4px solid var(--automation) }
  .half h3 { margin:0 0 5px; font-size:15px; letter-spacing:.06em; text-transform:uppercase }
  .half.c h3 { color:var(--commerce) }
  .half.a h3 { color:var(--automation) }
  .half .src { font-size:11.5px; color:var(--fg2); font-family:var(--mono); margin-bottom:10px }
  .half p { margin:0 0 10px; font-size:13.5px }
  .half ul { margin:0; padding-left:17px; font-size:13px; color:var(--fg1) }
  .half li { margin-bottom:3px }
  .cta { display:flex; gap:12px; flex-wrap:wrap; margin:30px 0 }
  .btn { display:inline-flex; align-items:center; gap:9px; padding:13px 22px; border-radius:11px;
         font-weight:650; text-decoration:none; border:1px solid var(--line); background:var(--bg1); color:var(--fg) }
  .btn.primary { background:linear-gradient(90deg,var(--commerce),var(--automation)); border:0; color:#04080e }
  .btn:hover { border-color:var(--fg2) }
  .stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:12px; margin:22px 0 }
  .stat { border:1px solid var(--line); border-radius:12px; padding:14px; background:var(--bg1) }
  .stat .n { font-size:24px; font-weight:750; font-variant-numeric:tabular-nums }
  .stat .l { font-size:10.5px; letter-spacing:.07em; text-transform:uppercase; color:var(--fg2); margin-bottom:6px }
  .verdict { display:inline-block; padding:5px 14px; border-radius:999px; font-size:12px; font-weight:800; letter-spacing:.08em; text-transform:uppercase }
  .verdict.GREEN { background:rgba(34,197,94,.16); color:var(--ok); border:1px solid rgba(34,197,94,.45) }
  .verdict.RED { background:rgba(239,68,68,.16); color:var(--bad); border:1px solid rgba(239,68,68,.45) }
  .note { border:1px solid var(--line); border-left:3px solid var(--fg2); border-radius:11px; padding:14px 16px; background:var(--bg1); font-size:13.5px; margin:16px 0 }
  footer { margin-top:50px; padding-top:20px; border-top:1px solid var(--line); color:var(--fg2); font-size:12.5px }
</style>
</head>
<body><div class="wrap">

<h1>BOT<em>VOX</em></h1>
<p class="tag">One app with two halves that never get confused for each other: an omnichannel
<strong>commerce inbox</strong> and a chatbot <strong>automation studio</strong>.</p>

<div class="cta">
  <a class="btn primary" href="./app/">Open the webapp →</a>
  <a class="btn" href="./smoke-report.html">Read the test report</a>
  <a class="btn" href="https://github.com/Selrach84/botvox">Source on GitHub</a>
</div>

<p style="font-size:13px;color:var(--fg2)">
  Working record, published as it was written:
  <a href="./run/brief-and-rules.md">the brief and the rules it had to hold to</a> ·
  <a href="./run/review-rounds.md">three independent review rounds and what each finding cost</a> ·
  <a href="./run/decisions.tsv">every decision taken without the owner, with its evidence</a> ·
  <a href="./smoke-results.json">the raw results JSON behind the report</a>
</p>

<div class="note">
  The webapp is also the <strong>app</strong>: open it in Chrome or Edge and install it. It carries a
  manifest, maskable icons and a service worker, and the installed copy boots with the network off.
  All data is seeded locally in your browser — nothing is sent anywhere.
</div>

<h2>The two halves</h2>
<div class="halves">
  <div class="half c">
    <h3>Commerce</h3>
    <div class="src">lineage: pancake.ph/dashboard</div>
    <p>What <strong>humans</strong> do.</p>
    <ul>
      <li>Conversations — 3-pane omnichannel inbox</li>
      <li>Orders — POS pipeline, table and kanban</li>
      <li>Products, Customers, Posts</li>
      <li>Marketing broadcast</li>
      <li>Statistics — 6 tabs, real CSV export</li>
      <li>Channels, Call center, Settings</li>
    </ul>
  </div>
  <div class="half a">
    <h3>Automation</h3>
    <div class="src">lineage: botcake.io/dashboard</div>
    <p>What the <strong>bot</strong> does.</p>
    <ul>
      <li>Flow builder — draggable canvas, wired ports</li>
      <li>Triggers, Sequences, Persistent menu</li>
      <li>Bot broadcast — 24-hour window enforced</li>
      <li>Comment rules</li>
      <li>Subscribers, Growth tools</li>
      <li>Bot analytics, Bot settings</li>
    </ul>
  </div>
</div>

<h2>Why they cannot be mixed up</h2>
<p>Seven capabilities exist on both sides under similar names — Broadcast, People, Reporting, Settings,
the home screen, posts-and-their-comments, who-is-talking. Those are the only places a user could get
lost, so BOTVOX attacks exactly them: each workspace re-tints the whole chrome, an always-on ribbon
names the half you are in, every confusable screen carries an in-place note pointing at its sibling,
and the command palette badges every result with its workspace. Type "broadcast" and you get two
clearly-labelled results instead of one ambiguous one.</p>

<h2>Verification</h2>
<p><span class="verdict ${s.verdict}">${s.verdict}</span></p>
<div class="stats">
  <div class="stat"><div class="l">Routes</div><div class="n">${s.routes}</div></div>
  <div class="stat"><div class="l">Controls driven</div><div class="n">${s.controlsFound}</div></div>
  <div class="stat"><div class="l">Functional</div><div class="n">${pctOk}%</div></div>
  <div class="stat"><div class="l">Dead controls</div><div class="n">${s.controlsFailed}</div></div>
  <div class="stat"><div class="l">Behaviour checks</div><div class="n">${s.behavioursPassed}/${s.behaviours}</div></div>
</div>
<p>Every button, link, input, select, textarea and switch on every route was driven in headless Chrome.
A control counts as functional only if it produced an observable effect: a DOM mutation, a state write,
a route change, an overlay, a clipboard write or a real download. <a href="./smoke-report.html">Full report →</a></p>

<footer>
  Built as a front end over seeded local data. Both source dashboards are behind OAuth, so the feature
  surface comes from public documentation and public bundles, never an authenticated session. Pancake and
  BotCake are trademarks of their respective owners; BOTVOX is an independent build.
</footer>

</div></body></html>
`

writeFileSync(join(DOCS, 'index.html'), html)
console.log(`docs/ assembled — app copied, landing page written (verdict ${s.verdict})`)
