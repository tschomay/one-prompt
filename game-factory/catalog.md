# Catalog of games built (and what's now taken)

Every game built from the [brief](brief.md) gets a fingerprint here. A new game must be unique
against **all** of them. Read this before pitching; add your game's fingerprint when you finish.

## Uniqueness rules

For each axis below, a new game must be **different** from every game in the catalog.

| Axis | Must differ | Notes |
|---|---|---|
| **Genre** (v4) | prefer | Games #1–#2 are both *puzzle adventure* (brief genre A). Pick an untaken genre from the brief's menu unless the pitch argues why a taken one is better. |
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
- **Genre:** A, puzzle adventure.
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

## 2. Makeweight

- **Folder:** [`projects/makeweight/`](../projects/makeweight/) · **Play:**
  <https://makeweight-theta.vercel.app> (`makeweight.vercel.app` was taken) · built
  2026-12-01 from brief v2.
- **Logline:** In Poise, a porcelain town stacked up a sea cliff, every lift is a giant balance scale;
  Whit, a wren who weighs exactly one, can't move a scale on her own — and is the one who tips the
  biggest.
- **Genre:** A, puzzle adventure.
- **Core mechanic / verb:** move one weighted piece at a time onto a pan or terrace; every scale then
  settles — heavier pan sinks one terrace, lighter rises one, **equal comes level** (both pans at the
  middle terrace). Gentle rides only (a creature won't ride a difference > 1), team lifts for cargo,
  ladders only for small creatures. Twists: level as a place (Ch2), water as weight you can pour —
  jugs fill on spouts / empty on drains (Ch3), the feud — Uppers and Lowers won't share a pan (Ch4),
  everything plus the one-move finale (Ch5).
- **Input shape:** press-and-drag a piece onto a pan/terrace (or tap piece, tap place) with live
  "what the scale will do" preview; no global parameter, no camera control.
- **Puzzle structure:** counterweight logistics / sequencing on a side-on graph of terraces and
  three-position scales; 19 puzzles, shortest solutions 3–18 moves (1-1 tutorial 3; finales 13–15;
  5-2 18), 1k–15k reachable states, 40–90% dead-end states, a greedy agent fails every non-opener.
  Boards found by a solver-driven design search, not hand-placed (except 1-1 and the finale).
- **Protagonist & cast:** Whit (loud, scrappy, tiny cobalt-blue wren); Gran (retired makeweight,
  dry wit — secretly "Pinch"); Tare (silent cat, "a condition, not a passenger"); Hearsay & Rumour
  (gossip-gull double act); Bartolo (sulking harbour seal, Lower Keeper); Brioche (feeding-obsessed
  pig baker); Nanette (proud goat, Upper Keeper).
- **Story premise & theme:** two old friends who worked the Great Scale fell out when it stopped
  coming level, each blaming the other's weight; the missing weight was the little bird nobody
  counted. Theme: two sides meeting in the middle; the smallest thing tips it. Ending: a reunion the
  player balances by putting the lightest piece in the lighter pan — nobody sacrifices anything.
  Warm, witty; lump-in-throat at "I was also one".
- **Setting:** a vertical seaside cliff town — the Weighhouse (middle), the harbour (bottom), the
  Cistern Stairs, Upper Poise (clifftop), the Middle Square.
- **Art style & palette:** glazed porcelain figurines and azulejo-tiled terraces; one glaze shader
  (Lambert + matcap highlight + fresnel rim, clamped) carries the look on every tier; cobalt and
  white, terracotta roofs, brass scales, lemon accents, a warm sand niche behind each board; no
  post-processing, no float targets; Low has baked shadow decals.
- **Camera:** side-on cliff elevation, portrait, framed by board width; eases toward speakers.
- **Music & sound:** a 3/4 seaside café waltz per chapter — Karplus–Strong plucked mandolin and
  pizzicato bass, two-reed musette accordion, brushes; porcelain clinks, creaking beams, a LEVEL chime;
  the Keepers' theme plays whole only in the finale.
- **Signature elements now taken:** balance scales / counterweights / weighing as the mechanic;
  "equal weights meet in the middle"; water-as-weight jugs; a wren protagonist; a gossiping-gull duo;
  a seal, a goat, a pig baker, a cat; glazed porcelain + cobalt azulejo look; a sea-cliff town;
  café-waltz score; solver-searched puzzle boards (a method, reusable).

### Concepts pitched for game #2 but not built

From `projects/makeweight/docs/pitch.md`:

- **Bad Company** — you're a ferry on a lake of islands; passengers' relationships are the rules
  (river-crossing logistics). Rejected: twists are new passengers rather than twists of the verb;
  islands drift toward game #1's look; water is costly.
- **Two Windows** — two pen pals in two cities, one swipe moves both. Rejected: still grid
  walk-to-goal (game #1's structure); lots of prior art in synchronized movement.

---

<!-- Add the next game here, using the same headings. -->
