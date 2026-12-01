# Testing

Everything runs headless in Playwright's Chromium with phone emulation (iPhone 13 and Pixel 7
descriptors: viewport, DPR, touch, mobile UA). Rendering is software WebGL (SwiftShader): colours and
correctness are real, absolute frame rates are not, so draw calls and triangles are the device-independent
performance budget. Long runs use a **frozen build** (`vite build` + `vite preview`), not the dev server.

```sh
npm run check                                   # story lint · puzzle targets · unit tests
node tests/e2e/playthrough.cjs "iPhone 13"      # the bot, title → credits, by touch
node tests/e2e/taps.cjs                         # tap precision on every board
node tests/e2e/menus.cjs                        # menus, save, settings, hints, pause
node tests/e2e/hdr.cjs                          # float-target NaN/Inf scan + flicker probe, every tier
node tests/e2e/budgets.cjs                      # payload, first playable frame, draw calls
node tests/e2e/playtest.cjs 2-3 story look …    # command-replay harness for human/agent playtests
```
(Set `BASE=http://localhost:4173/` to point any of them at a preview server.)

## 1. Rules, puzzles and story (`npm run check`)

| Check | Result |
|---|---|
| Story Package lint + story↔board checks (plant/payoff, hidden-fact leaks, prop mentions, goal named in every intro, prop names only on their own boards, speakers present) | 40 beats, 19 facts, 211 lines — **0 errors, 0 warnings** |
| Every puzzle solvable, settled start, difficulty target for its tier (see [puzzles.md](puzzles.md)) | **19 / 19** |
| Greedy naive agent (6 tie-break orders) fails every puzzle after the chapter openers | **0 / 6 runs solved** on all 15 non-opener puzzles |
| Unit tests (scale settling, gentle rides, team lift, ladders, jugs, feud, solver, dead-end detection, every level replays its own solution, story lint against the boards, linter catches a misplaced prop) | **11 / 11 pass** |

## 2. Playthrough bot (`tests/e2e/playthrough.cjs`)

Plays the whole game from the title screen to the credits using only real touch input over the Chrome
DevTools Protocol: taps through chapter cards and every caption, drags pieces onto pans and terraces. It
decides *what* to do by asking the same BFS as the hint system from the live state, so it recovers if a
drag lands somewhere unexpected; it fails on console errors, dead ends or stalls.

| Device | Result | Drags that missed first time | Console | Wall time (software GL) |
|---|---|---|---|---|
| iPhone 13 (reduced motion) | **19 / 19**, title → credits | 0 | clean | 25 min |
| Pixel 7 | PIXEL_RESULT | | | |

## 3. Tap precision (`tests/e2e/taps.cjs`)

For every board, every piece and every legal destination: tap the piece, then tap the screen-space centre
of **every cell** of that destination and a point near its edge, assert the intended move, undo. Cells
where another figure stands are counted separately (the "tap behind Ambrose" bug from game #1).

TAPS_RESULT

Found and fixed during this suite: with Bartolo selected, tapping the ledge his (large) body overlaps
deselected him instead of moving him. Tap priority is now "a legal destination under the finger wins,
even over the selected piece's own body".

## 4. Menus, save and settings (`tests/e2e/menus.cjs`)

All 14 checks pass, no console errors: Play with no save · chapter locks · caption size, left-handed
mirroring and graphics tier apply live and persist across reload · Continue appears and resumes at the
right puzzle · chapter 2 unlocks after chapter 1 · hint tiers 1 → 2 → 3 (tier 3 names and marks the next
move) · pause menu · undo with nothing to undo says so.

## 5. HDR sanity and flicker (`tests/e2e/hdr.cjs`)

Every board at every tier (57 renders) rendered into a float target and scanned: **0 NaN, 0 Inf pixels,
max linear value 1.50–1.94** (the glaze clamps at 4). The flicker probe diffs 30 consecutive frames
around every figure for sudden dark blocks: **0.0%** everywhere. (No tier uses a float render target or
MSAA on float in the first place — ADR 0001.)

## 6. Budgets (`tests/e2e/budgets.cjs`)

BUDGET_TABLE

Per board (High, calls incl. shadow pass / triangles): 120–229 calls, 27–57 k triangles.

## 7. Fresh-eyes playtests (subagents)

Two agents with no access to solutions played through `tests/e2e/playtest.cjs`, writing a plan before
each puzzle and reporting whether the first plan worked. (The first was cut short when the account hit
its usage limit; the second covered the back half.)

PLAYTEST_RESULT
