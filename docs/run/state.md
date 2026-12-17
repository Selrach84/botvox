# State

Run id: botvox-20261217-1445
Stage: shipped, round 2 applied. Review round 1 closed except for two feature gaps.

## Shipped
- **Repo:** https://github.com/Selrach84/botvox (public)
- **Live:** https://selrach84.github.io/botvox/ — Pages from main:/docs
- **Webapp:** /app/ — verified booting on the published origin in a real browser
- **App:** same build installed as a PWA — manifest, maskable icons, service worker
  registered on the live origin, offline boot proven by the harness
- **Report:** /smoke-report.html — self-contained, every control listed individually

## Verified (round 2 run, 2026-12-17T08:44Z)
- 22/22 routes rendered
- **1172/1172 controls functional, 0 dead**
- **30/30 behaviour assertions pass**
- **0 console errors, 0 page errors**
- verdict GREEN
- tsc --noEmit clean; vite build 518 kB raw / 149 kB gzip

## Round 2: the "records but does not govern" cluster, closed
The largest remaining honesty gap from review round 1 was a family of settings that wrote
state nothing read. Each is now wired and asserted:

| Setting | Was | Now | Assertion |
|---|---|---|---|
| Permission grid | a matrix nothing read, under "Changes apply immediately" | gates orders, broadcast, settings and replies for the role under `prefs.viewAsRole`; revoking a cell in the grid disables the control immediately | `permissions-govern` |
| Topbar channel switcher | wrote `activeChannelId`, read by nothing | `prefs.channelScope` narrows the inbox, orders, posts and every dashboard figure | `channel-scope-narrows` |
| Auto-assign + round robin | stored, never applied | an unassigned thread picks up the least-loaded agent in the rotation when a human replies | covered by `reply-persists` |
| AI assistant autoSuggest | "Pre-fill the composer automatically" did nothing | pre-fills the composer when the last message is from the customer, and never overwrites a draft | — |
| Working hours, handover, typing, read receipts | stored, invisible | a "Right now" panel in Bot settings states what each means at this moment, and the inbox repeats the handover and hours lines on any bot-driven thread | — |
| Currency and locale | VND/USD and vi-VN changed nothing | `getFormat()` drives every money, number and date formatter | — |

Also closed this round: call outcome and duration are entered rather than assumed
(`call-outcome-recorded`); flows can be renamed (`flow-rename-works`); the kanban has a
stage stepper so it works by tap, not only by mouse drag (`kanban-touch-usable`);
`datetime-local` defaults are built from local time so an edited schedule no longer drifts;
scheduled sends carry a "due now" chip and the screen states plainly that they need Send
pressing; four screens use the real `EmptyState` instead of a bare grey line.

## Still open — stated, not hidden
1. **Channels has no connect-a-new-page path.** Only the five seeded accounts can be
   toggled. Adding an account is an obvious next ask.
2. **Sequence "enrolled" is a static seed number.** There is no enrolment mechanic behind
   it; it should either be computed from subscribers or relabelled.
3. (feature, not defect) Flow canvas has no pan, zoom or undo.
4. (feature, not defect) Charts have no hover values.

## How to re-verify from scratch
```bash
npm install && npm run verify   # build -> smoke -> report -> pages
node scripts/check-live.mjs     # checks the PUBLISHED site in a real browser
```
