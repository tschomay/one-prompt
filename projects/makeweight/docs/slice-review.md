# Vertical slice review (Chapter 1, the Weighhouse)

Screenshots are iPhone 13 size (390×844), captured headless by the scripts in `tests/e2e/`
(`shot.cjs`, `tiers.cjs`, `solve-shot.cjs`, `dialog.cjs`, `lineup.cjs`). Rendering in CI is software
(SwiftShader): colours and layout are real, frame rates are not.

## First pass — honest critique

![before (left) and after (right), puzzle 1-2](media/slice-before-after.jpg)

The first build played end to end — title, chapter card, captioned prologue, drag-and-drop by touch,
scales settling, the solve — and it was not good enough:

1. **A contrast failure at the heart of the art direction.** White porcelain figures on white-and-cobalt
   tiles on a cream wall: Whit and Tare read as two blobs. The protagonist was the least visible thing on
   screen.
2. **The board was a third of the screen.** The camera framed the board by width and the houses on the
   wall were drawn at the board's own scale, so the town competed with the puzzle.
3. **The drop targets were invisible.** Highlights were flat glows lying on the terraces — from a side-on
   camera you see them edge-on, i.e. not at all. Same for the goal ring.
4. **The beam swung 30°** and read as a broken plank; the chains were thick yellow lines.
5. **Weight tags collided**: a figure's tag sat on top of its pan's total.
6. **1-1 taught the wrong thing.** The generated opener's trick (an empty pan you step out of rises and
   becomes a bridge) is clever, and exactly what a first puzzle shouldn't be.
7. Boards swapped with no transition; nothing happened at the goal when you solved it.
8. Brioche looked like a snowman, Bartolo lay on the shelf like a blob, Whit's tail read as a second beak.

## What raised the bar

- **A warm sand niche** behind every board (its own tone per chapter), so white figures pop; **Whit is
  now a cobalt-blue wren** with a white belly and a cocked tail — the one blue figure in every scene.
  Tare got bold stripes and a terracotta collar.
- **Tighter framing**: narrower columns, figures drawn 1.22× life size, houses only *outside* the board
  rectangle; chapter **landmarks** above each board (THE WEIGHHOUSE plaque and its brass weights, nets and
  buoys at the harbour, the cistern pipe, bunting in the Middle Square).
- **Upright "light pillars"** mark every legal drop target while you hold a figure (gold; red when
  refused), the hovered one brightest; the goal object has its own soft pillar and a bobbing name tag.
- **A drag preview** by your finger says what the scale *will* do ("swings — difference 1",
  "comes level", "too rough! difference 3") before you let go.
- Beam tilt is now a gentle ±12° indicator with a porcelain dial; thin chains; brass pans with a cobalt
  rim and a tiled floor.
- **Tags**: weights float above heads and spread apart when figures share a cell; pan totals sit on brass
  plates under the pans; empty pans' plates are faded.
- **1-1 is hand-built** as the tutorial the prologue promises: Whit steps into the down pan, Tare steps
  into the up pan, Whit rides up (3 moves). Every other puzzle is from the design search.
- **Juice**: porcelain-tile confetti and a goal-object reaction on every solve (the gate swings open, the
  post chute's flap flips, the ledger's pages lift, boats bob, doors open), a "LEVEL" stamp and chime
  when a scale comes level, a crack sticker and shake when a ride is too rough, squash-and-stretch hops,
  springy pans, a porcelain fade between boards.
- **The cast** (below): Whit's tail cocks up like a wren's, Brioche has a real pig face, Bartolo sits up
  like a seal.

![the cast](media/cast.jpg)

### Every tier is the same art direction

![High, Medium and Low on puzzle 1-4](media/slice-tiers-1-4.jpg)

The look lives in the glaze material (ADR 0001), so Low keeps it. High and Medium cast real shadows from
a shadow map (2048 / 1024); **Low draws baked shadow decals** — parallelograms thrown down and to the
right exactly as the key light would — plus the soft contact strips every tier has. No tier uses a float
render target, MSAA on a float target, or post-processing that could carry a NaN (lessons § Rendering).

### Drag, solve, dialogue, flow

![drag preview and solve](media/slice-drag-solve.jpg)
![dialogue camera](media/slice-dialogue.jpg)
![title, chapter card, prologue](media/slice-flow.jpg)

## Performance at this point

Draw calls per frame including the shadow pass, High tier: 130 (1-1) to 228 (5-2, five pieces and four
onlookers), down from 176–344 after merging each figurine's static parts, letting only large masses cast
shadows and batching decals. Triangles 29k–56k.

## Still not perfect (tracked for the full build and polish)

- The title screen's attract board is a puzzle board; a wider establishing shot of the cliff would sell
  the town better.
- Generated boards are irregular; some single-cell ledges look arbitrary. Pruning removed the unreachable
  ones; the rest are load-bearing.
- Mid-chapter puzzles are hard right away (1-2 is 8 moves with 57% dead-end states). The fresh-eyes
  playtest will tell us whether the ramp is too steep.
