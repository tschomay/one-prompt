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
| Pixel 7 | **19 / 19**, title → credits (run 1 played 1-1 → 4-3 before a test timeout; run 2 resumed with `--from=4-4` to the credits) | 1 (recovered) | clean | 40 min + 14 min |

## 3. Tap precision (`tests/e2e/taps.cjs`)

For every board, every piece and every legal destination: tap the piece, then tap the screen-space centre
of **every cell** of that destination and a point near its edge, assert the intended move, undo. Cells
where another figure stands are counted separately (the "tap behind Ambrose" bug from game #1).

**487 / 492 taps landed where intended; 110 / 110 on cells partly behind or among other figures.** Every
board 1-1 to 5-2 is 100%. The 5 misses are all on the finale board 5-3: taps sending Whit or Tare to the
two-cell ladder ledge beside Bartolo's pan, after the suite has moved Bartolo there and undone it (isolated,
the same taps land). The finale's actual move — Whit into Bartolo's pan — lands every time. Known issue.

Also fixed from this suite: on 1-3 four pieces started in one cell, so the small key was hard to pick
(22/40 → 40/40): up to four pieces now spread within a cell, pan and spot drop zones are exactly one column
wide, and a second tap on a stack cycles to the next piece.

Found and fixed during this suite: with Bartolo selected, tapping the ledge his (large) body overlaps
deselected him instead of moving him. Tap priority is now "a legal destination under the finger wins,
even over the selected piece's own body".

### Live verification (the preview deployment)

Against the branch preview `makeweight-git-ccr-681d11c2-zignsg-tschomay.vercel.app` (commit `6912839`)
through its share link: iPhone 13 (reduced motion) and Pixel 7 each started from the title screen and
played all of Chapter 1 by touch — 4/4 puzzles, no console errors (5 and 9 minutes in software GL).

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

| Budget | Target | Measured |
|---|---|---|
| Payload (dist/) | < 15 MB | **0.89 MB** |
| First playable frame, Pixel 7, 4× CPU throttle, 4G (9 Mbps, 60 ms) | < 5 s | **3.38 s** |
| First playable frame, Pixel 7, 4× CPU throttle, Slow 4G (1.6 Mbps, 150 ms) | < 5 s | **3.94 s** |
| Draw calls per frame, worst board (5-2), High, incl. shadow pass | ≤ 260 | **229** |
| Triangles per frame, worst board | ≤ 300k | **57.1k** |

Measured on a frozen production build with the CPU otherwise idle (an earlier run while three test
jobs shared the machine read 4.4–5.5 s; the fixes that got it under were a cheaper sky texture, reusing the
renderer's GL context for tier detection, and showing the title menu before building the board).

Per board (High, calls incl. shadow pass / triangles): 120–229 calls, 27–57 k triangles.

## 7. Fresh-eyes playtests (subagents)

Two agents with no access to solutions played through `tests/e2e/playtest.cjs`, writing a plan before
each puzzle and reporting whether the first plan worked. (The first was cut short when the account hit
its usage limit; the second covered the back half.)

| Puzzle | Tester | Solved | Hints | First plan worked? | Notes |
|---|---|---|---|---|---|
| 1-1 | #1 | yes | — | yes | tutorial |
| 1-2 | #1 | yes | — | **yes** | |
| 2-1 | #1 | yes | — | **yes** | chapter opener |
| 2-3 | #1 | yes | tiers 1 + 2 | no | "much harder"; tier 1 was ambiguous ("which is the second scale?") → reworded |
| 3-1 | #1 | (cut off by the usage limit) | tiers 1 + 2 | no | didn't see who can lift a full jug (4) → both hints rewritten |
| 3-4 | #2 | yes, 17 moves | tier 1 | **no** | ~8 runs lost to a drag grabbing the creature next to a jug → picking fixed |
| 4-3 | #2 | yes, 14 moves | — | **no** (second plan worked) | the jug and spout are a red herring it never needed |
| 5-2 | #2 | yes, 19 moves | tiers 1 + 2 | **no** (third plan) | tier 2 pointed the wrong way → rewritten from the solution |
| 5-3 | #2 | yes, 1 move | — | yes | the ceremonial finale |

Back half: **0 of 3 real puzzles fell to the first plan** (the target was "not more than about a third").
Front half: 1-2 and 2-1 did — acceptable for a chapter-1 mid puzzle and a chapter opener.

**Fixed from the reports:** drags now pick the piece whose centre is nearest the finger (a small jug beside a
big seal); a second tap on a stack cycles to the next piece; drop zones are column-wide; the 2-3, 3-1 and
5-2 hints rewritten from the solver's solutions; the 5-2 reveal tightened (Whit works it out: "Gran. You
rode in Bartolo's pan."); the prologue no longer states all three weights; "It's heavy" (read as a rules
question) became "It's shiny"; "water only goes downhill" became "water won't climb a ladder"; rules wording
in the docs says the scale settles fully in one move and that stepping out of a pan can be refused.

**Writing that landed** (tester #2): "Tare isn't a passenger, dear. Tare is a condition." · "She waved. I
nodded. A nod's a wave, for a seal." · "One's the difference… No. But it sounded good." → "Turns out it
was." · "Somebody small went missing. That's all it ever takes." The ending "lands"; the Pinch mystery is
"very guessable… satisfying emotionally" — we cut clues and explanation rather than add any.
