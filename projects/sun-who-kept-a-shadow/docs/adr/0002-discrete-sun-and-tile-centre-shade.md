# The sun moves in discrete hours; tile-centre raycasts are the truth

The sun travels a fixed arc in a small number of **stops** (usually 7 "hours"), and a tile is in shade
when a ray from its centre toward the sun hits one of a level's **casters** (boxes, cylinders and
ellipsoids in tile units). This logic lives in a pure module (`src/logic/`) that runs identically in
the browser, the BFS solver, the unit tests and the playthrough bot. The rendered shadow map is
drawn from invisible proxy meshes that are *exactly* those caster shapes (decorative meshes don't
cast), so what the eye sees agrees with what the rules say, and a tile overlay states the truth at
tile centres where a shadow edge is ambiguous.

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
