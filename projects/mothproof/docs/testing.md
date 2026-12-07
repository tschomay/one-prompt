# Testing — Mothproof

All long tests run against a frozen build (`npx vite build` + `vite preview`, port 4173).

| Check | Tool | Result |
|---|---|---|
| Sim / planner / balance certification | `npm run test:unit` (7 tests) | pass. Planner wins every night with ≥3 holes left; random spending wins ≤40% from night 3 on |
| Story ↔ board lint | `npm run lint:story` | pass (every named object exists on the board and is tappable) |
| Playthrough bot (touch input only) | `tests/e2e/playthrough.cjs` | iPhone 13: nights 1–11, 0 console errors (~175 s). Pixel 7: night 12 + finale (offer sweaters → ending → credits), `ended=true`, 0 errors |
| E2E suite (22 checks: title, settings persistence, handedness, hints, undo, pause, save/resume, tap precision on all 12 nights, HDR sanity) | `tests/e2e/suite.cjs` | Pixel 7 22/22; iPhone 13 22/22 after the settings-seed fix |
| Payload | `vite build` | ~0.66 MB total, ~170 KB gzip JS (budget 15 MB) |
| First playable frame | 4G + 4× CPU throttle | ~2.1–2.3 s (budget 5 s) |
| Draw calls (night 11 mid-wave) | renderer.info | 116 Medium / 204 High |
| Frame time | SwiftShader (software GL, pessimistic) | governor steps High → Medium → Low past 28 ms avg |
| Screenshots | `tests/e2e/shots/` | every night plan screen, map, hint tier 3, credits reviewed |

## Fresh-eyes playtest
A subagent with no project context played the live build; findings and fixes are listed below.


### Playtest findings (iPhone 13 emulation, nights 1–3, 7, 9) and what changed
Fixed: unlabeled HUD counters (now captioned "thread" / "lives"); Gus's "No refunds" contradicted full-refund selling (now "Not on the Quilt."); post-night lines ignored the result (1–2 star clears now get a scuffed-night line); Night 7 named beetles before they appear (reworded); settings Graphics row overflowed (wraps); Skip target enlarged.
Noted, not changed: Nights 1–2 are deliberately gentle teaching nights; tray icons have no names (long-press/tap shows them); Tuppence's banner can cover the top board rows briefly (auto-dismisses); sell refunds 100% by design (no softlock from mis-spending).
