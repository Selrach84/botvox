# State

Run id: botvox-20261217-1445
Stage: shipped (round 1 of the goal). Review round 1 applied; round 2 findings open.

## Shipped
- **Repo:** https://github.com/Selrach84/botvox (public, 81 files tracked, node_modules excluded)
- **Live:** https://selrach84.github.io/botvox/ — Pages built from main:/docs, HTTP 200 on
  the landing page, /app/ and /smoke-report.html, all three confirmed in a real browser.
- **Webapp:** docs/app/ — boots on the published origin, 22 routes, 12 nav items, workspace
  switch verified live (data-workspace follows, ribbon follows).
- **App:** same build installed as a PWA — manifest with 4 icons and 4 shortcuts, service
  worker served as application/javascript and **registered on the live origin**, offline
  boot proven locally by the harness.
- **Report:** docs/smoke-report.html, self-contained, 22 route blocks, every control listed.

## Verified (final run 2026-12-17T08:14Z)
- 22/22 routes rendered with real content
- **1181/1181 controls functional, 0 dead**
- 25/25 behaviour assertions pass
- **0 console errors, 0 page errors**
- verdict GREEN
- tsc --noEmit clean; vite build 507 kB raw / 146 kB gzip

## Review round 1 — three independent judges, all findings triaged
See .100x/JUDGE.md (published as docs/run/review-rounds.md). 22 findings fixed, 9 open.
All three judges independently named the same worst defect — invented figures presented as
measured — and all of those are now either computed or labelled.

## Open, for the next round
1. Settings that record but do not govern: permissions, autoAssign, aiAssistant.autoSuggest,
   roundRobin, typingIndicator, markSeen, workingHours, handover, and the topbar channel
   switcher. Wire them or relabel each as recorded-not-enforced. Largest remaining gap.
2. Scheduled sends are stored and displayed but never fire.
3. Kanban stage drag is HTML5-only, so it is dead on touch (table select is a fallback).
4. Call center logs every call as answered with zero duration; endCall has no UI.
5. renameFlow exists with no control.
6. EmptyState is dead code; empty states are bare grey lines.
7. Channels has no connect-a-new-page path.
8. Sequence "enrolled" is a static seed number.
9. datetime-local defaults slice a UTC ISO string, so an edited schedule drifts by the offset.

## How to re-verify from scratch
```bash
npm install && npm run verify   # build -> smoke -> report -> pages
node scripts/check-live.mjs     # checks the PUBLISHED site in a real browser
```
