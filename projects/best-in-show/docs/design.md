# Design: *Best in Show*

Measured numbers come from `npm run verify` (`scripts/verify-chapters.mjs`) and
`scripts/find-solutions.mjs`. The rules live in `src/logic/rules.js`; the numbers in this file must
match the verifier's output. If they drift, the verifier wins and this file is updated.

## The loop (one sentence per verb)

- **Plant.** Tap a seed in the tray (it is selected), then tap an empty plot. Each day gives two
  plantings. A plot with a plant is inspected, not replanted.
- **End the day.** One big button, in thumb reach. Plants grow, clover pays a spare packet, and any
  exhibit the quilt now meets ticks on the show list. Exhibits stay ticked.
- **Undo** steps back one move (planting or day end) within the chapter. **Try again** restarts the
  chapter. Both are always on screen; neither costs anything.
- **Win.** Every exhibit ticked by the end of the chapter's show day. **Lose** only when the show
  day ends without a win; the show then closes and the chapter offers Undo or Try again.

## Plants and growth (`src/logic/rules.js`)

| Plant | Ripe at | Rule (on-screen text) | What it does for the design |
|---|---|---|---|
| Runner Bean | 3 | climbs; shades the plants beside it, which do not grow that day | a *negative* neighbour; the reason a marigold can stay shut |
| Marigold | 2 | once in bloom, plants beside it grow twice as fast | a *positive* neighbour, but only after its own timing |
| Marrow | 4 | takes its time: four days of growing | the slow exhibit, and the one that makes order matter |
| White Clover | 2 | once ripe, pays one spare packet every day; a spare plants any seed | the income loop; must start early |

Growth reads the board before the day's update, so every day is deterministic and order-free within
a day. A shaded plant does not grow that day, and the bean is never shaded (beans are the trap, not
the victim).

## Chapters (the four seasons)

Solutions are stored in `src/content/chapters.js` as `reference`, and replayed by the verifier. Codes:
`b` bean, `g` marigold, `r` marrow, `c` clover, `rN` plant at plot N (row-major), `E` end the day.

| # | Chapter | Board | Blocked | Start | Packets | Exhibits (ticks when) | Deadline | Reference | Plantings | Naive agent |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Sowing (Spring) | 3×3 | — | — | bean 1, marigold 1 | a ripe bean; a marigold in bloom | 6 | `b0 g2 E E E` (5 moves) | 2 | loses on day 7 (deadline 6) |
| 2 | Shade Week (Summer) | 4×3 | pond at 5 | — | bean 2, marigold 1, marrow 1 | a ripe marrow beside a marigold *in bloom*; two ripe beans | 8 | `b0 b1 E g3 r7 E E E` (8) | 4 | loses on day 9 |
| 3 | Seed Money (Autumn) | 4×4 | stones at 5, 10 | — | marrow 2, marigold 1, clover 1, bean 1 | three ripe marrows; a ripe clover | 9 | `r0 r1 E c2 g3 E b4 E r6 E r7 E r8 E r9 E` (16) | 9 | loses on day 10 |
| 4 | Best in Show (Show Day) | 4×4 | stones at 3, 12 | Agathe's marrow at 9, stage 2 | marigold 1, clover 1, bean 1 | Agathe's marrow ripe; two ripe clovers; Agathe's marrow beside a marigold *in bloom* | 9 | `c0 g5 E E c1 E` (6) | 3 | loses on day 10 |

Finales are short on purpose: the last chapter is a performance, and the difficulty lives in
Seed Money (16 moves, three packets short, must start clover on day one). The verifier reports a
naive agent loss in every chapter after the first.

**Measured difficulty targets (enforced by `npm run verify`):**
- Chapter 1 is the tutorial and may be easy; it still has one trap (a bean beside a marigold).
- Every chapter after the first: the naive reading-order agent must **lose** (the show closes).
- Every reference solution must have at least two plantings and must win by the deadline.
- No chapter's reference can be a single planting.

**Why a deadline.** Without one, any agent that keeps ending days eventually wins, and the ordering
never matters. The deadline turns a checklist into a schedule: the marrow takes four days, the
clover must start early enough to pay for the third marrow, and the marigold must be in bloom for
its neighbour to double. It is the only fail state, and it is always recoverable (Undo, Try again).

## Hints (three tiers, `src/content/story.js` § HINTS)

1. **Nudge.** Names the unshown exhibit in the player's words, as the show list reads it.
2. **Rule.** States the rule that blocks it, quoting the on-screen rule text.
3. **Next move.** Computed live. If the board is on the stored reference line, the hint is the
   reference's next move. Otherwise a breadth-first search from the current board finds the shortest
   win within a fixed budget. If there is no win (a dead end), the hint says so and points to Undo.

The solver is the same code the verifier runs, so a hint can never disagree with the rules.

## Input (one thumb, no timing)

- Every action is a tap. Taps resolve to the plot under the finger; the seed tray and buttons sit in
  the bottom third, in thumb reach.
- **Tap priority:** taps on a plot always resolve to that plot. A planted plot opens its card (what it
  is, when it ripens, what it shades or helps). Empty plots plant the selected seed.
- **Fat-finger tolerance:** a tap within ~0.4 plot widths of an empty plot counts for that plot.
- **Left/right mirroring:** the tray and the End day button swap sides in Settings. Nothing that
  needs a tap moves under the thumb after mirroring.
- No camera control is needed: the quilt is framed to the phone's width. Reduced motion stops the
  ease-in-camera on each exhibit.

## Art direction: patchwork felt, no post-processing

- The village is a quilt laid on a table: each plot a felt patch with a blanket-stitch border.
- Felt texture is a procedural fibre-noise map (a canvas texture), applied as roughness and bump.
  Plants are appliquéd felt: soft shapes with a stitched outline.
- Lighting: one warm key light (afternoon), one cool fill, one hemisphere light. Shadows on High and
  Medium, none on Low. Low is still the felt look: flat colour, stitched outline, no shadows.
- **No post-processing and no float render targets.** The High-tier flicker on game #1 came from
  HDR NaNs; this build has no HDR path to go wrong. Shaders sanitize their outputs anyway.
- Palette: oatmeal ground, sage plots, mustard stitching, plum shadows, rose and clay accents.
- Greyscale check: Tansy's plot is the highest-contrast object on the board (rose and clay against
  sage). Verified in phase 3.

## Music and sound (optional; every cue has a visual twin)

- Kalimba-like plucks (Karplus–Strong) and a soft marimba-style bell per season, one short motif for
  Tansy, a warm drone under the quilt. Bee hum for the Committee. Wind chimes on day end.
- Visual twins: planting a seed pops a sprout; a ripening plant bounces; a spare packet flies to the
  tray; each exhibit tick flashes its ribbon; the show closing dims the quilt.
- Mute in Settings, and the sound setting is remembered.

## Accessibility and settings

- Sound on/off. Captions always on (dialogue is never audio-only), caption size S/M/L.
- Reduced motion: no bounce, no camera ease, no screen shake; state changes still happen.
- Handedness: left or right (tray and End day button).
- Graphics quality: Low, Medium, High. Adaptive governor steps down after sustained frame drops and
  steps back up after sustained headroom. Load-time hitches are ignored.
- Hidden `?debug=1` overlay: tier, pixel ratio, renderer string, frame time.

## Budgets

- First playable frame under 5 s on 4G: the JS bundle is about 180 KB gzipped (three.js is the
  bulk), no assets are downloaded, and the title menu is interactive before the quilt is built.
- Total payload under 15 MB: verified by the e2e budget check.
- 60 fps target on a mid-range phone: the quilt has about 16 plots, one draw call per felt material
  (merged per material), no per-frame allocations in the render loop. Headless Chromium uses
  SwiftShader, so frame rates there are not a device claim; draw calls and triangles per frame are
  the device-independent budget.

## Uniqueness of the content

See `docs/pitch.md` § Uniqueness table. The mechanic (companion growth under scarcity with a show
deadline), the protagonist (Tansy, a vole newcomer), the premise (a newcomer's first show, neighbours
planting beside one another), the art (felt quilt) and the music (kalimba and bell with a bee-hum
chorus) are all different from games #1–#3.
