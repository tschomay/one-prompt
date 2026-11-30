# The sun moves in discrete hours; tile coverage is the truth

The sun travels a fixed arc in seven **stops** ("hours"), and a tile is in shade when **at least half
of it** is shaded: 16 rays (a 4×4 grid) from the tile toward the sun, tested against the level's
**casters** (boxes, cylinders and ellipsoids in tile units). Seeds and ice use the same rule on
their soil / top face. This logic lives in a pure module (`src/logic/`) that runs identically in the
browser, the BFS solver, the unit tests and the playthrough bot. The rendered shadow map is drawn
from invisible proxy meshes on their own layer that are *exactly* those caster shapes (decorative
meshes don't cast), so what the eye sees agrees with the rules, and the violet tile overlay states
the rule where a shadow edge is ambiguous.

## Amendment (during puzzle design)

The first version used a single ray from the tile centre. On paper it was clean; in the shade tool
it disagreed with the eye constantly — a shadow covering 45% of a tile but missing its centre read
as "shade" to a human and "sun" to the rules. Majority coverage matches perception. We also tuned
the sun's arc (tilt 8°, stops at 14/26/55/90/125/154/166°) by measuring how many tiles land in the
ambiguous 30–70% band for every caster shape; blocks now produce essentially none.
`npm run verify:puzzles` flags any tile on a solution path that sits in that band.

## Considered options

- **Continuous sun + pixel-accurate shadow sampling.** Prettier in theory; in practice an
  ambiguous half-shaded tile is a rules argument the player loses, and the puzzle state becomes
  infinite (no solver, no verified hints).
- **Per-tile shade only, no real shadows.** Perfectly legible, but it throws away the whole art
  direction. The overlay gives us the legibility anyway.

## Consequences

- Art for any shadow-casting object must be built *around* its caster primitive.
- Moving the sun between stops animates continuously for beauty, but rules are only evaluated
  at stops, and the sun cannot pass *through* a stop that would light Dot.
- The arc is mirror-symmetric, so mirroring a map and its start hour gives an identical puzzle
  (Chapter 4 uses this to sit in the afternoon).
