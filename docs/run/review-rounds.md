# Review round 1 — three judges, read-only, run in parallel

Three independent reviewers were given the same brief and the same read-only access, and
told not to touch the tree. None of them saw each other's findings.

| Judge | Role | Verdict |
|---|---|---|
| mattpocock axes | Standards (TypeScript/React correctness) + Spec (clause-by-clause against the brief) | **needs work** |
| pstack interrogate | Adversary: break "the halves cannot be confused" and "everything is strictly functional" | **BROKEN: yes** |
| fresh-eyes judge | UI/UX ship test from source | **not ready** |

All three independently landed on the same worst finding, which is the one the brief names:
**figures presented as measured that were actually invented.**

## What each judge confirmed as sound

- The commerce/automation/bridge seam is airtight. The adversary grepped every screen and
  found zero cross-namespace action calls; all three crossings go through `bridge.*` and
  each is labelled in the UI.
- `useSyncExternalStore` is loop-safe: stable snapshot, identity short-circuit, safe
  listener iteration.
- Strict TS with `noUncheckedIndexedAccess`, zero `any`, zero non-null assertions in `src`.
- The 60-second test passes: the explainer opens cold, and the ribbon, the switcher and the
  topbar chip all state the workspace in words, not only in colour.
- The adversary could not break the labelling devices themselves: "every crossing I traced
  is genuinely labelled, and both broadcast segment tables are owner-filtered — no screen
  shows the other half's data unlabelled." What it broke was *coverage*, not mechanism.

## Findings accepted and fixed in this round

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | BLOCKER | "Median first reply 4m 12s" captioned "derived from thread timestamps" was a string literal | computed in `src/commerce/metrics.ts`; the harness recomputes it independently and demands agreement (`median-reply-computed`) |
| 2 | BLOCKER | Ad statistics invented spend, attribution and per-channel figures, and matched spend to channels by list position | moved into a named `AD_FIXTURE`, keyed by platform, with an in-place notice saying they are stated inputs, not measurements (`unsourced-figures-labelled`) |
| 3 | BLOCKER | Both "Send now" modals recorded falsehoods: commerce sat at `sending` with 0 delivered for ever, automation claimed `sent` with 0 delivered | both create actions now return the id and the modal calls the same send action the row button uses |
| 4 | MAJOR | Customer order count and spend were stored AND derived, so table, drawer and inbox rail disagreed after any sale | the stored fields were **removed from the type**; `customerStats` derives them from the orders (`customer-numbers-agree`) |
| 5 | MAJOR | `deleteFlow` stripped only triggers, stranding sequences, growth tools, pushes, menu entries and the bot's default flows — including a Send button that would push a missing payload | every reference is cleaned or re-pointed (`flow-delete-cascades`) |
| 6 | MAJOR | Funnels and the 14-day entries chart applied invented multipliers under captions claiming they were real | each is labelled measured or modelled, per step, with the factors stated |
| 7 | MAJOR | `TWIN_NOTES` claimed to be the complete confusion set and was not; three same-workspace pairs were missing | added Triggers↔Comment rules, Sequences↔Bot broadcast, Posts↔Sequences, and the comment that claimed completeness was corrected |
| 8 | MAJOR | The palette indexed only half the keyword world: a comment-rule keyword returned the DM trigger instead | comment rules, customers and subscribers are indexed, each group naming its engine (`palette-finds-comment-rules`) |
| 9 | MAJOR | Reset wiped both workspaces with no confirmation from the palette and the user menu | both now route through the same confirm dialog as Settings |
| 10 | MAJOR | ⌘1/⌘2 mid-composition unmounted the dialog and discarded the draft | the hotkey refuses while a dialog is open and says why |
| 11 | MAJOR | The phone layout was decorative: the stylesheet expected `data-hide` on the inbox columns and no component ever set it | the inbox sets it from selection state and adds a back control under 860px |
| 12 | MAJOR | Currency and locale were placebos — VND/USD and vi-VN changed nothing | `getFormat()` drives every money, number and date formatter |
| 13 | MAJOR | Modal and Drawer moved focus in but never trapped it, never returned it, and two stacked dialogs closed on one Escape | Tab is trapped, focus returns to the opener, Escape is handled on capture and stopped (`dialog-focus-trap`) |
| 14 | MAJOR | A cart could oversell: 5 + 5 of a 7-stock item passed two per-line checks | the check sums the whole cart (`cart-level-stock-check`) |
| 15 | MAJOR | Bot broadcast reach trusted a static segment count while the Subscribers screen promised opted-out people are excluded | `subscriberReach` computes it from the real people list and honours opt-out and the window |
| 16 | MAJOR | Dark-theme violet measured ~4.4:1 against the 11–13px text it coloured | text tone lifted to #a28bff (~7.1:1); the brand hue stays on fills via `--accent-fill` |
| 17 | MINOR | A shipped button contained an empty placeholder loop | it syncs the channels it iterates |
| 18 | MINOR | A read-only summary was a controlled textarea that accepted typing and discarded it | replaced with a real `pre` |
| 19 | MINOR | `IconName` was `keyof typeof P | string`, which collapses to `string` and lets a typo render nothing | narrowed to `keyof typeof P` |
| 20 | MINOR | Dragging a node wrote the whole app state to localStorage on every pointermove | position is held in a ref and committed once on pointerup |
| 21 | MINOR | The seed clock was pinned to a fixed instant, so every dated chart would flatten to zero as the real date moved past it | the seed is built relative to `Date.now()` |
| 22 | — | The harness itself could pass a control on a bare state write, and `fresh` navigation never reloaded, so three assertions read an empty snapshot | `gotoRoute` reloads; `readState` waits for a real snapshot and throws rather than reading `{}` |

## Findings accepted and still open

Carried into the next round, with the judge that raised them:

- **Settings that record but do not govern** (both code judges). `permissions`, `autoAssign`,
  `aiAssistant.autoSuggest`, `roundRobin`, `typingIndicator`, `markSeen`, `workingHours`,
  `handover` and the topbar channel switcher write state that nothing reads. Either wire them
  or relabel each as recorded-not-enforced. This is the largest remaining honesty gap.
- **Scheduled sends never fire** (adversary #5). `scheduledFor` is written and only displayed.
- **Kanban stage drag is HTML5-only** (fresh eyes, adversary) — dead on touch. The table
  select and drawer chips are working fallbacks, so it degrades rather than breaks.
- **Call center logs every call as answered with zero duration**, and `endCall` has no UI.
- **`renameFlow` exists with no control**, so flow names cannot be changed.
- **`EmptyState` is dead code** — every empty state is a bare grey line.
- **Channels has no "connect a new page" path**, only toggles on the five seeded accounts.
- **Sequence `enrolled` is a static seed number** with no enrolment mechanic behind it.
- **`datetime-local` defaults slice a UTC ISO string**, so an edited schedule drifts by the
  local offset.

## Findings rejected

- None were rejected as wrong. Two were downgraded: the fresh-eyes judge called the missing
  pan/zoom/undo on the flow canvas a gap, and no-hover-values on the charts a gap — both are
  real but are absent features rather than defects, and are listed as next asks instead.
