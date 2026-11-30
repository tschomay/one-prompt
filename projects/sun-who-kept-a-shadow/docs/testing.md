# Testing

Everything below runs headless in Playwright's Chromium with phone emulation (iPhone 13 and
Pixel 7 descriptors: viewport, DPR, touch, mobile UA). Rendering is software WebGL (SwiftShader),
so colours and correctness are real but absolute frame rates are not; draw calls and triangles are
used as the device-independent performance budget, alongside throttled load times.

```sh
npm run check        # story lint · solver verification of all 19 puzzles · unit tests
npm run test:e2e     # builds, serves, then runs every suite below
```

## 1. Rules, puzzles and story (`npm run check`)

| Check | Result |
|---|---|
| Story Package lint (plant-after-payoff, undeclared plants, hidden-fact leaks, dropped setups, unknown refs) | 34 beats, 21 facts, 197 lines — **0 errors, 0 warnings** |
| Every puzzle solvable by BFS, starts stable, Dot starts in shade | **19 / 19** |
| Each chapter's mechanic is load-bearing (unsolvable without it) | seeds (Ch2), melting (Ch3), Ambrose (Ch4), melting + Ambrose / melting + lean (Ch5) |
| No solution-path tile in the ambiguous 30–70% shade band | all ≤ 0.69 and on the shaded side; 0 at 0.50 |
| Unit tests (ray primitives, sun direction, blocking rule, sprout/melt, Ambrose, Gloria, linter) | **11 / 11 pass** |

## 2. Automated playthrough bot (`tests/e2e/playthrough.cjs`)

Plays the **entire game from the title screen to the final full stop** using only real touch
input over the Chrome DevTools Protocol: tap tiles and characters, touch-drag the sun along the
dial, tap through captions and chapter cards, drag to make the sun rise in the prologue. To decide
*what* to do it reads the live state and re-solves with the same BFS the hint system uses (so it
recovers if a drag lands on a different hour). It fails on any console error or warning, on an
action that has no effect, or on a state with no solution.

| Device | Puzzles solved via touch | Console | Wall time (software GL) |
|---|---|---|---|
| iPhone 13 | **19 / 19**, title → credits → final full stop | clean | 6 min (reduced-motion mode for speed) |
| Pixel 7 | **19 / 19**, title → credits → final full stop | clean | 7 min |

## 3. Menus, save and settings (`tests/e2e/menus.cjs`)

Title offers Continue with progress · chapter select shows solved/locked correctly · settings
apply live (caption size, left-handed mirroring) and persist across reload · Continue resumes at
the right puzzle · hint tiers 1→2→3 (tier 3 marks a tile or a ghost sun) · pause menu.
**All checks pass, no console errors.**

## 4. Every scene (`tests/e2e/scenes.cjs`)

Screenshots every puzzle's opening state at 390×844 and fails on any page error. Contact sheet:
[media/all-scenes.jpg](media/all-scenes.jpg). Reviewed by eye for legibility (walkable vs shade
vs goal vs characters) — see the [slice review](slice-review.md).

## 5. Budgets (`tests/e2e/budgets.cjs`)

| Budget | Target | Measured |
|---|---|---|
| Total payload | < 15 MB | **0.76 MB** (206 KB gzipped) — everything is generated at runtime |
| First playable frame (title interactive + first 3D frame), Pixel 7, 4× CPU throttle | < 5 s | **1.63 s** on Slow 4G (1.6 Mbps, 150 ms RTT) · **0.59 s** on 4G (9 Mbps, 60 ms RTT) |
| Draw calls per frame, worst scene, incl. shadow pass | ≤ 260 | **115** (was 322 before static-mesh merging) |
| Triangles per frame, worst scene, incl. shadow pass | ≤ 300k | **19.4k** |

60 fps on a mid-range phone can't be measured honestly in a headless software renderer. What we
control instead: ~100 draw calls and ~20k triangles per frame, a single shadow map, and an adaptive
quality governor that watches the median frame time and steps High → Medium → Low (pixel ratio,
MSAA, bloom, tilt-shift, shadow resolution) if it falls under 45 fps for three seconds.

Per-scene numbers (iPhone 13 viewport): 55–115 draw calls, 7.6k–19.4k triangles, 43–66 ms per
frame in *software* GL on the CI machine (real GPUs are an order of magnitude faster).

## 6. Fresh-eyes playtest (subagent)

A separate agent, with no access to the solutions, played 1-1, 1-2, 1-3, 2-1, 2-2, 3-1, 4-1 and
5-3 through `tests/e2e/playtest.cjs` (a command-replay harness that reports every caption, bark,
toast and hint a player would see), read the whole script, and reviewed every scene. It solved
every puzzle it tried — several on its first plan — and found the eclipse "strong". What it found,
and what we did:

| Finding | Severity | Fix |
|---|---|---|
| Prologue needs a *drag* to raise the sun; tapping did nothing | P1 | A tap now raises the sun too; drags work in either direction |
| The goal stone was easy to miss when lit or half-hidden behind a hedge | P1 | Darker moon stone, brighter crescent, and a floating crescent marker above it |
| Ambrose refused a sunny tile saying he was cold, when really Dot needed his shade | P1 | Correct reason for every refusal; selecting him explains why he can't move |
| Nothing showed where Ambrose could go | P1 | His reachable tiles glow gold (Dot's stay violet) |
| After selecting Ambrose, a sun drag kept him selected and the next tap went to him | P1 | Sun drags deselect him; tapping a tile only Dot can reach moves Dot |
| Camera stayed zoomed in after Gloria's lean scene; board bled off-screen | P1 | Camera returns home after every in-puzzle scene |
| Hints said "hedge" in chapters with hay bales / walls / standing stones; "snow" for ice | P2 | Hints name each chapter's real props |
| 3-2's tier-2 hint and tier-3 "show me" disagreed about the first step | P2 | Tier 2 now matches the solver's order |
| Gloria said "Come here, smudge" while leaning *away* from Dot | P2 | "Go on up, smudge. I'll make you some shade." |
| Two speech bubbles overlapped | P2 | One bubble at a time |
| Parasol shade at dawn lands four tiles away and straddles two tiles | known | Physically right and the overlay is authoritative; kept |

## 7. Live verification (production URL)

Against **https://sun-who-kept-a-shadow.vercel.app** after the final deploy (Vercel build of commit
`ee7feb4`, serving the same asset hash as the local build):

| Device (emulated) | Full playthrough via touch | Console | First playable frame, 4× CPU throttle |
|---|---|---|---|
| iPhone 13 | **19 / 19**, title → credits | clean | 0.79 s on 4G |
| Pixel 7 | **19 / 19**, title → credits | clean | 0.94 s on 4G · 1.87 s on Slow 4G |
