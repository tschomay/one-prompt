# Testing

All of it runs against a production build (`npm run build && npm run preview`, port 4173).

| Layer | Command | What it proves |
|---|---|---|
| Story lint | `npm run lint:story` | Every plant is paid off; hidden facts stay hidden until their reveal; finds reference real rooms |
| Case verification | `npm run verify:cases` | Exactly one arrangement per case, equal to the story's truth; every non-herring entry is necessary; the minimum clues to pin the culprit and naive-agent failure meet the tier targets |
| Unit | `npm run test:unit` | Predicates, liar inversion, partial-board ✓/✗/● status, solver, hint `nextStep` |
| Bot | `node tests/e2e/play.cjs --device "iPhone 13"` | Plays title → six cases → ending → credits using **touch taps on screen coordinates**: glints, rooms, ring faces, buttons. It solves each case with a solver that only reads the ledger. No console errors. |
| Suite | `node tests/e2e/suite.cjs --device "Pixel 7"` | 28 checks (list below) |

The suite's 28 checks:
- payload under 15 MB (651 KB)
- first frame under 5 s on throttled 4G with 4× CPU (≈2.4–2.7 s)
- every setting applies and persists
- credits, how to play and pause
- Continue after reload, keeping found evidence
- per-case screenshots at High and Low with draw calls (worst 135) and an HDR pixel scan
- tap precision: 54/54 taps across all nine rooms open the right room
- the ground floor stays clear of the open ledger
- the tier-3 hint places a guest correctly; a wrong placement shows ✗; Clear empties the board
- no console errors

Results on 2026-12-06:
- iPhone 13: suite 28/28; bot 207 s, all six solved, finished, 0 errors
- Pixel 7: suite 28/28; bot 252 s, all six solved, finished, 0 errors

Fresh-eyes playtest: a subagent solved every case on paper. Its findings and fixes are in [design.md](design.md#fresh-eyes-playtest-2026-12-06).

Tips learned the hard way:
- Run the bot with `?dpr=1`. SwiftShader at DPR 3 is about 5× slower.
- Tap at a bounding-box centre instead of `locator.tap()`. Pulsing buttons are never "stable".
- A tap that opens an overlay must ignore its own trailing `click` (see `ringOpenedAt` in `main.js`).
