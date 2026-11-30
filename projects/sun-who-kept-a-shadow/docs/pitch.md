# Pitch: three concepts, one game

The brief, compressed into the tests every concept has to pass:

| # | Constraint | Why it bites |
|---|---|---|
| C1 | Portrait, one thumb: taps and one-finger drags only | Kills joysticks, pinch, two-finger rotate, and most camera control |
| C2 | No timing or reflex | The puzzle state must sit still while you think |
| C3 | Fully playable with sound off | No audio-only puzzles, every cue needs a visual twin |
| C4 | All art generated in code | The art direction has to be something a code-only pipeline does *beautifully*, not passably |
| C5 | One original core mechanic, introduced → twisted → combined → paid off | The mechanic needs at least three honest twists that are still the same idea |
| C6 | 30–45 min, 4–6 chapters, a real emotional arc | The story has to come *out of* the mechanic, or it will feel pasted on |
| C7 | 60 fps on a mid-range phone, < 15 MB | Cheap geometry, few lights, a short post stack |

---

## Concept A — *The Sun Who Kept a Shadow*

**Hook.** You are the sun. Drag one finger and the sky turns, and every shadow in the
world swings around like a clock hand. Somewhere in a garden, a small round shadow named
**Dot** has come loose from whatever cast it. Dot can only walk where there is shade. If
your light touches it, it's gone. You are the most dangerous thing in its world, and the
only one who can make it a path.

**Core mechanic: move the sun to shape the shade.** The sun travels a fixed arc across the
sky in discrete "hours". Drag anywhere to move it. Shadows recompute; Dot can walk
(tap a tile) through any connected shade. The sun physically cannot move to an hour that
would light Dot, so the sun's own path through the sky is part of the puzzle.

- *Introduced* (Ch1, the Sundial Garden): shadows fall away from the sun; low sun = long
  shadows; noon = almost none; park Dot somewhere safe before swinging the sky.
- *Twisted* (Ch2, the Sunflower Patch): **light makes shade.** Seeds sprout into tall
  sunflowers when lit — you must deliberately shine where Dot can't stand to grow cover.
- *Twisted again* (Ch3, the Frost Hollow): **light unmakes shade.** Ice melts when lit,
  clearing paths and destroying the cover they cast.
- *Inverted* (Ch4, the Long Afternoon): **light is someone else's path.** Ambrose the
  tortoise only walks in sunlight — a slow, walking parasol for a creature who needs the
  opposite.
- *Paid off* (Ch5, the Dark Noon): everything combined, then the one move the whole game
  has trained you to fear — the sun steps behind the moon, the eclipse turns the whole world
  into shade, and Dot goes home.

**Art direction.** Hand-made diorama islands at golden hour: toon-ramped materials,
**warm light / cool violet shade** (the shade *is* the playfield, so it gets the prettiest
colour), real-time shadow maps, bloom on the sun, a tilt-shift blur that makes each island
read as a miniature, a sky gradient that runs dawn → noon → dusk → eclipse with the sun.
Every one of those is a shader, not a texture — exactly what a code-only pipeline is good at.

**Cast.** Dot (anxious, earnest, a little shadow with stars inside it), Horace (a pompous
sundial who can no longer tell the time because *someone* keeps moving the sun), Gloria (a
sunflower who is extremely in love with you and extremely jealous of Dot), Ambrose (an
ancient tortoise who speaks so slowly his sentences span chapters), and the Moon (one line).

**Tone.** Warm, witty, bittersweet. A fable about the friend who protects you also being the
one you have to leave.

**Critique against the constraints.**
- C1 ✅ one horizontal drag (anywhere on screen, plus a thumb-zone dial) and taps. The
  sun lives at the top of the screen but never has to be *reached*.
- C2 ✅ the world is completely still unless you act. Discrete hours mean a finite state
  space.
- C3 ✅ the puzzle is entirely visual; audio only decorates.
- C4 ✅✅ the strongest fit of the three: the mechanic *is* lighting, and stylized lighting
  is the most beautiful thing three.js can do from pure code.
- C5 ✅ four twists that are all still "where does light fall?" (grow / melt / walk-in-light
  / eclipse), and they combine cleanly.
- C6 ✅ the story falls out of the mechanic: you are both the threat and the protector; the
  ending asks you to dim yourself for someone else.
- C7 ✅ one directional light, one shadow map, simple geometry.
- **Risk:** the logical "is this tile shaded?" must agree with what the eye sees on screen.
  Mitigation: logic is tile-centre raycasts against simple caster shapes, the rendered
  shadows come from *exactly* those shapes, and a tile overlay states the truth
  (ADR 0002).
- **Risk:** the state space can sprawl. Mitigation: discrete sun stops, small grids, and a
  BFS solver that verifies every puzzle and powers the last-resort hint.

---

## Concept B — *Tidewright*

**Hook.** You are the moon, and your one power is the tide. A hermit crab named Pell has
outgrown her shell and has to cross a drowned seaside town to find a new one before the
gulls do. Drag up and down to raise and lower the sea.

**Core mechanic.** Water level as a single global slider. Floating crates, rowboats and
lily pads rise with it; walls submerge; jetties become islands. Pell walks only on dry
ground; boats carry her across water.

**Art direction.** Watercolour seaside — soft caustics, foam lines where water meets stone,
wet-dark sand above the tideline.

**Cast.** Pell, a lighthouse that gossips, a bored seal, a council of barnacles.

**Critique.**
- C1 ✅ one vertical drag. C2 ✅. C3 ✅.
- C4 ⚠️ convincing water from code is doable but it's the expensive kind of beautiful
  (refraction, foam, caustics) and fights C7 on a mid-range phone.
- C5 ❌ the weak point. A single scalar level gives few genuinely different states; most
  puzzles collapse into "find the right height, then the other right height". Twists
  (floating objects that keep their height when beached, sluice gates) are mechanics *next
  to* the tide, not twists *of* it.
- C6 ⚠️ house-hunting is charming but the story doesn't grow out of the mechanic.
- Water-level puzzles also have a lot of prior art; it would be hard to feel original.

---

## Concept C — *Crease*

**Hook.** A cartographer's apprentice lives inside a paper atlas. Swipe across a crease
and the map folds, bringing two distant places face to face. The apprentice walks across
the fold.

**Core mechanic.** Fold the world along pre-scored creases; anything printed on the
overlapping halves meets.

**Art direction.** Papercraft — layered card, ink lines, soft paper grain.

**Cast.** The apprentice, an inkblot that spreads when nervous, a compass rose with no
sense of direction.

**Critique.**
- C1 ⚠️ a one-finger swipe has to pick *which* crease and *which way*; on a 6-inch screen
  that's fiddly and error-prone, and the folded state is hard to read without rotating
  the camera (which we can't offer comfortably one-handed).
- C2 ✅. C3 ✅.
- C4 ⚠️ animated folding geometry with correct layering is a lot of engine for a
  material (paper) that mostly reads flat.
- C5 ✅ folding is a deep mechanic, but…
- …originality ⚠️: fold-the-world puzzles have strong precedent, and the closer we got to
  good, the closer we'd get to someone else's game.
- C6 ⚠️ "map-maker" stories tend to be about places, not people.

---

## Decision: Concept A

*The Sun Who Kept a Shadow* is the only concept where **the mechanic, the art direction
and the story are the same idea**:

1. The mechanic is lighting, and lighting is the thing a code-only pipeline does best.
2. The emotional premise — you are both the danger and the protector — is felt in the
   hands on the first drag, long before any dialogue says it.
3. The twists (light makes shade, light unmakes shade, light is someone else's road,
   light goes out) are all the same verb, so they combine instead of piling up.
4. The ending is a *move*, not a cutscene: the last thing you do is the thing the whole game
   taught you never to do near Dot — and it's the right thing.
5. It is the friendliest to one thumb: one drag, one tap, no camera.

Concept B was the safest to build and the shallowest to play. Concept C was the deepest
puzzle space but the worst on a phone in one hand.
