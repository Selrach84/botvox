# botvox

## Brief (word for word)

> use superpowers, Pstack, REA, 100x skill and mattpocock clone and combine the features of this 2 https://pancake.ph/dashboard and https://botcake.io/dashboard make sure user experience is good, make sure u dont confuse the feature of teh 2 there is a destinction on the two when using it, call teh new app BOTVOX make a webapp version too, make sure all the features are present, make it 100x user friendly. Smoke test it each button and fields must be functional. every thing bust be stricly functional. then provide html report of the results and test. STRICTLY NO BS and upload the the app and the webapp results to github

## Goal

One product, **BOTVOX**, carrying the full feature surface of BOTH source dashboards while keeping them
strictly distinct in use:

- **COMMERCE** (Pancake / pancake.ph lineage) — humans sell: omnichannel inbox, orders + POS, products,
  customers, posts, statistics, channels, call center, settings.
- **AUTOMATION** (BotCake / botcake.io lineage) — bots work: flow builder, triggers, sequences, comment
  rules, subscribers, growth tools, bot analytics, persistent menu, bot settings.

Two **workspaces** in one shell, never one blended menu. Crossings are explicit and labelled.

## The moment

The operator opens BOTVOX, sees instantly which half they are in (colour, ribbon, badge), hits Cmd-K, types
"broadcast", and the palette shows **two** results clearly marked — "Commerce / Marketing broadcast" and
"Automation / Bot broadcast" — one line each explaining the difference. They pick right on the first try.
No other clone of these two products makes that choice safe.

## Named tools (resolved this session)

| Named in brief | Resolved to | Evidence |
|---|---|---|
| superpowers | `using-superpowers` plugin skill v7.0.2 -> brainstorming / TDD / verification-before-completion process rules | `~/.claude/plugins/installed_plugins.json` |
| Pstack | Printing Press CLI stack (`*-pp-cli` in `~/.local/bin`) + the `pstack interrogate` adversary-subagent review role used in this vault's prior audits | `03 Resources/RAG/rustyfiles-audit-2026-12-16.md:114` |
| REA | `rea` / `rea-pp-cli` — "Reverse Engineer Anything", npm `rea-agents` 6.5.0, `~/projects/rea` | `03 Resources/Code/rea-pp-cli.md` |
| 100x | `100x` 0.1.8 at `~/.local/bin/100x`, this pipeline | `100x --version` |
| mattpocock clone | the `code-review` skill's two axes (Standards + Spec) plus the typed-design skills (`codebase-design`, `tdd`) | session skill catalog |

## Pre-flight

- **Number phrases read: NONE.** Normal full build, verification ON, 1 helper at a time, default judge rounds.
- **Owner away** (autonomous goal round). Never ask; decide, infer, log every row in `.100x/decisions.tsv`.
- **Both source dashboards are login-walled** (`pancake.ph/dashboard` -> OAuth, `botcake.io/dashboard` ->
  Facebook OAuth). Feature surface comes from public documentation, public JS chunks and the two prior clone
  runs in this vault — never from an authenticated session. Stated plainly in the report.
- **Prior art reused, not modified:** `pancake-dashboard-clone/` (12 modules, 33/33 checks) and
  `botcake-dashboard-clone/` (8 sections, 24/24 checks) are read as feature inventories.

## Rules (stops)

1. **Distinction is the product.** Any screen that does not state which workspace it belongs to is a defect.
   Any feature both products have ships twice, each with a note pointing at the other.
2. **Strictly functional.** Every button, link, input, select, toggle and form performs a real state change or
   navigation. A control that renders and does nothing is a FAIL, not a stub.
3. **No network, no secrets.** Zero runtime fetches to any host. Data seeded locally, persisted to localStorage.
4. **Drawn, not copied.** Logos and icons are inline SVG in BOTVOX's own palette. No proprietary asset bytes.
5. **Two targets, both proven.** `webapp` = static SPA over HTTP. `app` = same build installable as a PWA with
   a service worker and offline boot. Both verified, not claimed.
6. **Evidence or silence.** Every number in the report traces to a command whose output is retained under
   `.100x/`. No claim without a file behind it.

## Riskiest unknown

Can two full product surfaces live in one shell without the user ever being unsure which half they are in?
The core slice answers it: shell + both workspace roots + the one genuinely ambiguous feature (Broadcast,
which both products have).

## Asks

- [ ] 1. Shell: workspace switcher, re-tinting chrome, always-on ribbon, Cmd-K palette with workspace-badged
      results, Cmd-1/Cmd-2 hotkeys, theme switch, "What's the difference?" explainer.
- [ ] 2. COMMERCE: Dashboard, Conversations (3-pane), Orders (+POS pipeline), Products, Customers, Posts,
      Marketing Broadcast, Statistics (6 tabs), Channels, Call Center, Settings (8 sections).
- [ ] 3. AUTOMATION: Bot Overview, Flow Builder (draggable graph), Triggers/Keywords, Sequences, Bot Broadcast,
      Comment Rules, Subscribers, Growth Tools, Bot Analytics, Persistent Menu, Bot Settings.
- [ ] 4. Explicit bridges: person = Customer (Commerce) <-> Subscriber (Automation); post = Posts (Commerce)
      <-> Comment Rules (Automation); the two Broadcasts cross-link.
- [ ] 5. Webapp target: `npm run build` clean, served, every route reachable.
- [ ] 6. App target: installable PWA — manifest, service worker, offline boot proven.
- [ ] 7. Smoke test driving EVERY interactive control, with a per-control pass/fail record.
- [ ] 8. HTML report of results + tests, self-contained.
- [ ] 9. Judge rounds: mattpocock Standards + Spec axes, pstack interrogate adversaries, 100x-judge.
- [ ] 10. Pushed to GitHub with app + webapp + report.

## Scope

- In: one Vite + React 19 + TypeScript SPA, ~23 modules, seeded mock data, localStorage persistence,
  hand-drawn SVG charts and icons, light + dark, PWA, headless smoke harness, HTML report, GitHub push.
- Out: any backend, real platform APIs, auth, payments, multi-user sync, native mobile, proprietary assets.
- Lives: `botvox/` — its own git repo (the vault's PARA pre-commit gate does not apply to a nested repo).
