# Catalog of games built (and what's now taken)

Every game built from the [brief](brief.md) gets a fingerprint here. A new game must be unique
against **all** of them. Read this before pitching; add your game's fingerprint when you finish.

## Uniqueness rules

For each axis below, a new game must be **different** from every game in the catalog.

| Axis | Must differ | Notes |
|---|---|---|
| **Core mechanic / verb** | yes | Not a reskin: "move a global light source" and "move a global water level" are the same shape (one slider controls the world). Change *what the player manipulates* and *how that changes the board*. |
| **Input shape** | yes | The primary gesture pattern (e.g. "horizontal drag scrubs a global parameter + tap a tile to walk"). One-thumb is fixed; within that, find a different interaction. |
| **Puzzle structure** | yes | Grid walk-to-goal, sliding, routing, sequencing, sorting, construction, stealth-ish line of sight (no timing!), logic deduction… pick a different family or a clearly different twist on it. |
| **Protagonist & cast** | yes | Different species/kind of protagonist and different supporting archetypes (not another pompous object, diva plant, slow elder animal). |
| **Story premise & theme** | yes | Different central question and emotional arc; different kind of ending (not another sacrifice-of-self finale). |
| **Setting** | yes | Different world and biome family. |
| **Art style & palette** | yes | Different rendering idea (not toon-lit floating dioramas with tilt-shift), different dominant palette. |
| **Camera / presentation** | prefer | Different camera relationship to the board (angle, motion, framing) where it serves the game. |
| **Music & sound palette** | yes | Different instruments/synthesis approach and musical character; same care and quality. |
| **Tech stack** | no | Three.js + Vite, procedural everything, Vercel static deploy are fine to repeat. Code must be written fresh per game. |
| **Process & quality bar** | no | Same brief, same development cycle, same polish bar. These are the point. |

If a concept is close on any "must differ" axis, change it or drop it, and say so in
`docs/pitch.md`'s uniqueness table.

---

## 1. The Sun Who Kept a Shadow

- **Folder:** [`projects/sun-who-kept-a-shadow/`](../projects/sun-who-kept-a-shadow/) · **Play:**
  <https://sun-who-kept-a-shadow.vercel.app> · built 2026-11-30 from the original prompt.
- **Logline:** You are the sun. Drag one finger to turn the sky; a small round shadow named Dot
  can only walk where you've made shade.
- **Core mechanic / verb:** move the sun across discrete hours of a fixed arc; shadows from
  casters define walkable tiles. Twists: light grows cover (sunflower seeds sprout when lit),
  light removes cover (ice melts), light is someone else's road (a tortoise who only walks in
  sun, and is itself a moving parasol), eclipse (all shade). The sun is blocked from hours that
  would light the protagonist.
- **Input shape:** horizontal one-finger drag anywhere / dial at the bottom scrubs a single
  global parameter (time of day); tap a tile to walk the protagonist via pathfinding; tap a
  helper then a tile to move it.
- **Puzzle structure:** square-grid, walk-to-goal-tile through a connected region whose shape is
  set by a global parameter; 19 puzzles, 2–9 action solutions (too easy — see lessons).
- **Protagonist & cast:** Dot (an anxious scrap of the moon's shadow with stars inside); Horace
  (pompous sundial); Gloria (diva sunflower, jealous of Dot); Ambrose (ancient slow tortoise); the
  Moon (one line). The player is the sun and never speaks.
- **Story premise & theme:** a lost piece of shadow learns what it belongs to; you are both its
  danger and its protector; ending = an eclipse where you go dark so it can go home. Theme: love
  as making room / letting go. Bittersweet, witty.
- **Setting:** pastoral countryside over one day: sundial garden, sunflower patch, frost hollow,
  orchard, hilltop.
- **Art style & palette:** toon-lit floating diorama islands with soil strata, golden-hour warm
  light vs cool violet shade, real-time shadow map, bloom on the sun, tilt-shift miniature blur,
  procedural sky dawn→noon→dusk→eclipse, split-tone grade.
- **Camera:** fixed long-lens 52° three-quarter view of a single island per puzzle; eases toward
  speakers in dialogue.
- **Music & sound:** FM bells + pads per chapter, filter opens as the sun climbs, Dot's four-bar
  leitmotif, pitched hour ticks, voice blips.
- **Signature elements now taken:** light/shadow/time-of-day as the mechanic; a shadow or
  darkness protagonist; sun/moon/eclipse imagery; sundials; sunflowers; tortoises; moon-stone
  goal; floating diorama islands; tilt-shift miniature look; violet-shade/golden-light palette.

### Concepts pitched for game #1 but not built

From `projects/sun-who-kept-a-shadow/docs/pitch.md`. They're not taken, but each was rejected for
a reason — reuse only if you fix the critique.

- **Tidewright** — you are the moon and control the tide; a hermit crab crosses a drowned town.
  Rejected: one global scalar (same shape as game #1's mechanic) gives shallow puzzles; costly
  water rendering. *Now also too close to game #1's input shape.*
- **Crease** — fold a paper atlas along creases so distant places meet. Rejected: choosing which
  crease and direction with one thumb is fiddly; strong prior art in fold-the-world puzzles.

---

<!-- Add the next game here, using the same headings. -->
