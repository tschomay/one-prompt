# Catalog of games built (and what's now taken)

Every game built from the [brief](brief.md) gets a fingerprint here. A new game must be unique
against **all** of them. Read this before pitching; add your game's fingerprint when you finish.

## Uniqueness rules

For each axis below, a new game must be **different** from every game in the catalog.

| Axis | Must differ | Notes |
|---|---|---|
| **Genre** (v4) | prefer | Games #1–#2 are *puzzle adventure* (A); #3 is *mystery* (D); #4 is *tower defense* (E); #5 is *cozy sim* (C); #6 is *one-thumb arcade* (H). Pick an untaken genre from the brief's menu unless the pitch argues why a taken one is better. |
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

## 3. The Last Night at the Halfway Hotel

- **Folder:** [`projects/halfway-hotel/`](../projects/halfway-hotel/) · **Play:**
  <https://halfway-hotel.vercel.app> · built 2026-12-06 from brief v4 · shipped with the
  **Playtest** badge.
- **Logline:** The Halfway Hotel closes for good in the morning. Snowed in, with the funicular stuck,
  a stoat night porter has one ledger and six small crimes to solve. The last crime is the guestbook,
  and solving it is a gift.
- **Genre:** D, mystery / detective.
- **Core mechanic / verb:** deduction as placement. Tap a room in a 3×3 cut-away hotel and pick the
  guest who was in it (one per room; some rooms are empty). Every ledger entry is a spatial predicate
  (floor, next door, same column, above, window/fireplace/stove/cold, dark/lit) and ticks ✓/✗/● live.
  The culprit is whoever is in the crime room. Twists: empty rooms are clues (case 2); **a liar**, whose
  own statement is false (case 3); **a power cut** with dark rooms (case 4); then both combined (case 6).
- **Input shape:** tap a glint or room to investigate; tap a room, then a face on a radial portrait ring.
  No dragging, no camera control.
- **Puzzle structure:** six constraint-satisfaction cases (3–6 suspects, up to 40,320 arrangements).
  Each has exactly one solution, certified by an exhaustive solver. Minimum clues to fix the culprit
  run from 5 to 10, and a greedy naive agent fails 47% → 100%. Cases were generated by a design lab
  and then hand-tuned.
- **Protagonist & cast:** Ermine (stoat night porter, earnest, jokes by understatement), Mrs Hopwood
  (hare proprietor, brusque and secretly soft), Lady Vesper (fox novelist, "darling"), Dr Quill (crow
  collector of other people's things), Mr Brock (apologetic badger from the bank), Brunhilde (St
  Bernard, loud, cocoa, SOUP), Tobias (marmot, sleeps, counts).
- **Story premise & theme:** the last night of a family hotel. Hopwood has quietly arranged to give the
  hotel to Ermine, who "never signed the guestbook" because porters are "furniture with keys". Theme:
  belonging, and being counted. Ending: the final deduction catches Hopwood herself, and the player
  signs the guestbook.
- **Setting:** a three-storey alpine hotel seen as a cut-away doll's house at night: the Lodge, Lobby,
  Kitchen, Library, Music Room, Blue Room, Observatory, Summit Suite, Linen Attic. Funicular, pines and
  falling snow outside.
- **Art style & palette:** linocut / ink print: one shader with vertex colours, moonlight plus nine
  room lamps, screen-space cross-hatching that grows in the dark, paper grain and inverted-hull outlines.
  Midnight indigo, snow, amber lamplight, oxblood and forest-green interiors. No post-processing.
- **Camera:** fixed cut-away elevation (overview), easing into a single room to examine it.
- **Music & sound:** a procedural late-night jazz trio (walking bass, FM electric piano, brushes, muted
  horn theme) with per-character voice babble and soft ledger chimes.

### Concepts pitched for game #3 but not built

From `projects/halfway-hotel/docs/pitch.md`:

- **Compost Kings** (B, roguelite deckbuilder): a worm colony under an allotment, where runs are
  seasons. Rejected because the 3D is weak (the attention lives in 2D cards), deckbuilders are
  everywhere, and the garden drifts toward game #1.
- **Lantern Ferry** (F, physics toy): flick paper lanterns across a night river festival. Rejected
  because aiming nears "precise timing", and water and lanterns collide with games #1 and #2.

---

## 4. Mothproof

- **Folder:** [`projects/mothproof/`](../projects/mothproof/) · **Play:** <https://mothproof.vercel.app> · built 2026-12-07 from brief v4 (Sonnet 5.5, medium effort) · shipped with the **Playtest** badge.
- **Logline:** A mouse mender guards a patchwork quilt from very polite moths over twelve nights. The last one isn't won by fighting: you give the Duchess the sweaters you threw out in night one.
- **Genre:** E, phased tower defense.
- **Core mechanic / verb:** build defenders that are also walls. Ground enemies path-find around anything built, so placement is routing; adjacent defenders gain +15% "seams". Plan, press *Night falls*, watch. Twists: buttons as pure routing (N2), spools/economy (N3), flyers ignore roads and Lavender (N4), armour and Shears (N7), cocoons that split + dusty moths that switch off clusters + Thimble (N9–10), everything plus the Duchess (N11–12).
- **Input shape:** tap a tool in a bottom tray, tap a patch to build; tap a defender to upgrade/sell; the night runs itself (1×–8×).
- **Puzzle structure:** maze-building wave defense with synergy; 12 nights × 3–4 waves; each night's `hpMult` tuned by a hill-climbing planner over the real deterministic sim.
- **Protagonist & cast:** Tuppence (mouse mender, earnest, over-prepared); Gus (spider thread dealer, three words max); Dunstan (an overly polite moth); the Duchess Cinereal (ancient, cold luna moth); Aunt Marl (a rulebook and a label).
- **Story premise & theme:** perfect isn't safe; a quilt is for using. Rule One's hidden second half: "…unless somebody is cold." Ending: generosity, performed by tapping the discarded sweaters.
- **Setting:** a sewing room: spare room, wool cellar, attic, cedar chest, the Good Quilt's room.
- **Art style & palette:** felt and patchwork on a tabletop; fibre texture + rim shader, stitched tiles, googly-eyed enemies; teal/tomato/mustard/cream, per-chapter palettes.
- **Camera:** fixed 60° top-down fit to the board between HUD and tray, easing in for the finale.
- **Music & sound:** kalimba + felt piano + treadle-click shuffle; per-character voice blips.
- **Signature elements now taken:** sewing/quilting; moths and grubs; defenders-as-walls routing; seams; felt/stitch look; "give away the thing you protect" ending.

### Concepts pitched for game #4 but not built
- **Tidepool Café** (C, cozy sim) — rejected: scarcity hard to certify, weak 3D payoff, drifts to Makeweight's harbour.
- **Lantern Hill** (G, walkable diorama) — rejected: light theme collides with game #1, checklist risk.
## 5. Best in Show

- **Folder:** [`projects/best-in-show/`](../projects/best-in-show/) · **Play:**
  <https://best-in-show-weld.vercel.app> (`best-in-show.vercel.app` was taken) · built 2026-12-07
  from brief v4 · shipped with the **Playtest** badge.
- **Logline:** A patchwork village is getting ready for its produce show. Plant companions on a felt
  quilt, mind the shade, and get a newcomer a ribbon in four seasons.
- **Genre:** C, cozy sim (companion planting under scarcity, with a show deadline).
- **Core mechanic / verb:** plant seeds on a small quilt. Companions help each other grow (a ripe
  marigold doubles its neighbours), runner beans shade the plots beside them, marrows are slow,
  clover pays spare packets once ripe. Two actions a day; the show closes on its day.
- **Input shape:** tap a seed in the tray, tap a plot; tap *End day*. No drag, no camera control.
- **Puzzle structure:** multi-day growth planning under scarce packets with a deadline; four
  chapters, each with a stored reference solution (4–16 moves). A naive reading-order agent loses
  every chapter after the first.
- **Protagonist & cast:** Tansy (vole, the newcomer with a stony corner); Agathe (hen, Show Secretary,
  forty-one years running); Cuthbert (badger, honest seed merchant); Wendle (hedgehog, retired judge,
  keeps the shed); the Committee (a chorus of bees).
- **Story premise & theme:** a newcomer's first show. Neighbours help each other grow, and the ending
  is a move: Tansy's marigold goes beside the old hen's marrow, and the ribbon is shared.
- **Setting:** a village green stitched as a patchwork quilt; four seasons from Sowing to Show Day.
- **Art style & palette:** felt appliqué quilt with a procedural fibre-noise bump; cream binding and
  stitches; sage, rose, mustard and blue-grey plots on a moss table. No post-processing, no float
  targets. Low is flat Lambert with the same silhouettes.
- **Camera:** fixed quilt-top view, tilted 58°, framed to the phone's width and raised above the tray.
- **Music & sound:** a kalimba-like bell motif per season over a warm drone, a bee-hum Committee,
  wind chimes on day end. Every sound has a visual twin.
- **Signature elements now taken:** companion planting and shade as the mechanic; seed packets and
  clover income; a patchwork quilt; felt appliqué; a vole protagonist; a hen, a badger and a
  hedgehog; a bee chorus; a produce show with exhibits.

### Concepts pitched for game #4 but not built

From `projects/best-in-show/docs/pitch.md`:

- **Sea Wall** (E, phased tower defense): breakwaters on a tile harbour, storm waves between phases.
  Rejected: the simulation is the whole game; grey concrete reads weaker than the quilt; the
  emotional arc is thin.
- **The Lamplighter's Walk** (G, exploration diorama): a paper town after a power cut, tap to walk
  the lamplighter from lamp to lamp. Rejected: walk-and-light is a checklist with no real decisions.

---

## 6. Fathom

- **Folder:** [`projects/fathom/`](../projects/fathom/) · **Play:** <https://fathom-rho-nine.vercel.app>
  (`fathom.vercel.app` was taken) · built 2026-12-08 from brief v4, adapted for action · shipped with
  the **Playtest** badge. The first **real-time** game, and the first built from a user's genre request
  ("action, not puzzle; nothing to read or think about") with a pick-list of four ideas before building.
- **Logline:** Plink, a glowfish the size of a thumb, dives twelve depths to relight the Hearth. Drag
  anywhere to swim; your light fires on its own; hold still and Plink gathers a calming pulse.
- **Genre:** H, one-thumb arcade (a survivor-like), with an assist mode that slows the *sea*, not the player.
- **Core mechanic / verb:** *swim, and stop.* Dodge a swarm; stillness (≥ 0.22 s) charges a *Soothe* pulse
  that shoves and calms everything near. Collect motes for three-card upgrade picks (nine upgrades, one
  build per dive). The finale is the verb turned around: hold still beside a cold ember to light it.
- **Input shape:** hold + drag anywhere is a floating stick; lifting or holding still charges the pulse. No
  taps on targets while playing; one 56 px pause button on the dominant-hand corner.
- **Structure:** real-time arena survival, twelve depths of 60–110 s, two bosses (Mama Bloom, the Choir),
  a finale; a persistent build; difficulty set by bots (five policies) and a coordinate-descent tuner, not a
  solver.
- **Protagonist & cast:** Plink (glowfish; no gendered pronoun); Dennis (a barnacle stuck to Plink's side,
  the narrator, anxious and dry); the Bloom (jellyfish, and their bad-dream queen, Mama Bloom); the Choir;
  the Hush (the sleeper curled round the Hearth).
- **Story premise & theme:** the sea's lights went out because something cold was trying to sleep.
  Courage is sometimes standing still. Ending: you hold still and light the Hearth; the dark was only cold.
  One caption at a time, ~90 characters at most.
- **Setting:** the open deep sea from the sunlit surface to the trench; twelve depths in six palettes.
- **Art style & palette:** bioluminescent glow on blue-black. Your own light pool is both the HP and the
  lamp (low Glow shrinks it). Additive billboards for halos, bolts and motes; instanced creatures; a flat
  decal layer; an inverted-hull outline on Plink. No post-processing, no float targets.
- **Camera:** tilted top-down at 64°, follows Plink, framed to the phone's width, never rotates (the first
  moving camera in the catalog).
- **Music & sound:** glassy detuned synth pads that sink with depth, a sonar-ping arpeggio motif, bubble-pop
  SFX, a sub heartbeat tied to danger; it thins to a drone when you hold still. Every cue has a visual twin;
  audio is off until the player turns it on.
- **Signature elements now taken:** a survivor-like swarm shooter; auto-fire; a glowing protagonist whose
  light is its HP; stillness as a power; deep-sea creatures (glowfish, jellyfish, barnacle); a narrator who
  is physically attached to the hero; a final act that is *doing nothing on purpose*; slowing the world
  rather than the hero as assist.

### Concepts pitched for game #6 but not built

From `projects/fathom/docs/pitch.md` (shown to the user as a pick-list before building):

- **Needle Drop** (H, sumo shove): drag back from a wind-up robot, release to dash and shove rivals off a
  spinning record. Not picked: aim-and-release is a precision gesture and rounds are short. Its best idea
  (the record *is* the music) is worth stealing.
- **Ghost Town Tumble** (H, roll and grow): a tumbleweed rolls toward the finger and eats what is smaller.
  Not picked: closer to a toy than an action game; no escalating verb.
- **Hurry, Sloth** (H, grapple swing): tap to throw a vine, tap again to let go. Not picked: pure timing;
  assist would have to do the swinging.

---

## 7. *Leather Hard*

- **Folder:** [`projects/leather-hard/`](../projects/leather-hard/) · **Play:**
  <https://leather-hard.vercel.app> · built 2026-12-08 from brief v4 · shipped with the **Playtest** badge.
- **Logline:** On firing day at a pottery studio, everything on the drying rack is about to be set forever.
  Wedge, a soft unfinished figure, has until the kiln door shuts to decide its shape.
- **Genre:** H, one-thumb arcade, with the Damp cloth assist. Shared with *Fathom* (#6), which was built in parallel and merged first; see the comparison below.
- **Core mechanic / verb:** re-wet what has set. Thrown slip softens dry clay for a few seconds, so Wedge can
  squish it. Soft slumps squish on a tap, dry bisque only while wet, and wooden ribs never. Twists: the kiln's heat
  cycle on hot shelves, glaze that keeps Wedge sliding, wheels that push it, and bosses that stay dry until splashed.
- **Input shape:** tap the ground to walk, tap an enemy to squish it, quick swipe to dodge-roll, pull back and
  release to sling slip with an aim line. A drag on Wedge only in the ending.
- **Puzzle structure:** real-time, with no solver-certified puzzles. Sixteen rooms on four shelves: clear rooms
  (the exit opens when the must-enemies are dead), run rooms (the route snakes past hazards), three boss rooms
  (Dame Dish, Vera Vase, Inspector Ash) and the kiln finale against the Kiln Warden. Difficulty is set by bot
  targets: the naive bot loses, the good bot wins.
- **Protagonist & cast:** Wedge (greenware, with stubs for arms); Cone Six (a pyrometric cone, the kiln's clock);
  Dame Dish (a bisque charger); Vera Vase; Inspector Ash; the Ribs (wooden sweepers); the Slumps; the Kiln Warden.
- **Story premise & theme:** stay soft enough to choose your own shape before the firing; the maker left you
  unfinished on purpose. Ending: the player finger-sculpts Wedge's last shape as the door closes, with no fail state.
- **Setting:** Burrow's Pottery on firing day: a wedging table, a drying rack, a glaze room, a kiln mouth.
- **Art style & palette:** claymation. Matte, fingerprinted clay with a procedural whorl bump, seams at the joins,
  stop-motion poses on twos, no post-processing, no float targets. Tenmoku-brown studio, raw-wood benches, a pale
  greenware hero, celadon glaze, kiln-orange hot shelves.
- **Camera:** a follow camera at 46° that lags behind Wedge and eases between rooms.
- **Music & sound:** a 7/8 wedging groove (2+2+3), tuned tonks from tapped pottery, a low wheel-motor drone, and one
  pentatonic scale per shelf. Every sound has a visual twin; the game is fully playable with sound off.
- **Signature elements now taken:** wet-and-dry clay as the mechanic; slip as the verb; pottery vocabulary
  (greenware, bisque, slip, firing) as the world's language; a firing countdown as a character; telegraphs built on
  anticipation; a player-performed ending by finger-sculpting; the 7/8 wedging groove.

### Against *Fathom* (#6, built in parallel, same genre)

Shared: the genre (H, one-thumb arcade), real-time play, bosses, bot-measured difficulty, and a camera that follows the hero. Different on every other must-differ axis. The verb: re-wet clay with slip and squish, versus swim and stop with an auto-firing light. The input: tap to walk, tap to squish, swipe to dodge, pull to sling, versus a floating drag stick with no taps on targets. The structure: authored rooms with exits, versus an endless arena with an upgrade draft. The cast and story: clay figures in a pottery studio, versus a glowfish with a barnacle narrator stuck to its side in the deep sea. The art: matte clay on warm browns, versus bioluminescence on blue-black. The music: a 7/8 wedging groove, versus sonar pings over pads. Both use the assist to give the player room, by different means: longer per-enemy telegraphs and more lumps here, a slower enemy world there. The cameras differ in angle (46° here, 64° there) and in framing.

### Concepts pitched for game #7 but not built

From `projects/leather-hard/docs/pitch.md`:

- **Snap-Back** (H): a squash-and-stretch plasticine acrobat performs in a playroom. Rejected: its pull-to-launch
  repeats the throw input of the chosen concept, and its playroom sits in the same cosy comedy register as
  Makeweight and Mothproof.
- **Wheelspin** (F, physics toy): flick clay off a spinning potter's wheel. Rejected: the flick has to land in a
  moving window, which is a reflex requirement, and the aim is hard to read on a phone.

---

<!-- Add the next game here, using the same headings. -->

---

## 8. *A Hundred Skies*

- **Folder:** [`projects/hundred-skies/`](../projects/hundred-skies/) · **Play:** <https://hundred-skies.vercel.app> ·
  first built 2026-12-10 from brief v5 as a paper-kite loop game, then **reworked 2026-12-12** at the user's request
  ("make it a shooter like the jellyfish game … pick a different style"). Shipped with the **Playtest** badge.
  - It was built from the request "another bullet hell game, 10x as long as the last one".
  - So it is genre H, like *Fathom* and *Leather Hard*, by the user's choice.
  - It is about ten times *Fathom*'s length: 100 skies.
- **Logline:** Wren's one-seat brass airship, the *Kettle*, was blown a hundred skies from home by the Monsoon Engine's
  storm. Fly it back through the Engine's clockwork fleet.
- **Genre:** H, one-thumb arcade: a vertical bullet-hell shooter. The assist, *Kind Wind*, acts on the player's side
  (a nudge off bullets, thinner patterns, +2 plates), never on time.
- **Core mechanic / verb:** **shared with *Fathom* (#6) by the user's explicit waiver** ("It's ok that the mechanic is
  repeated").
  - Drag to fly; the gun aims and fires by itself.
  - Hold still to build a steam burst that clears nearby bullets. A burst cools the boiler: fly to stoke it again, and a
    ship parked for 4 s draws aimed fire, so parking is never a strategy.
  - Fly through dropped cogs to level up, then pick one of three fitting cards.
  - New here: the build lasts one *act*, not one run. Each act starts fresh, with a free fitting per act already flown.
    This keeps each sky's difficulty measurable as (sky, kit).
- **Input shape:** a relative 1:1 position drag from wherever the thumb lands, with the ship copying the finger. Holding
  still is the second verb. Pause is the only button in play; cards are tapped between moments of play.
- **Structure:**
  - 100 skies in 10 acts, generated from their ids.
  - A mid-boss on every *n*5 and a boss on every *n*0: 20 bosses.
  - Three stars per sky.
  - Difficulty is a per-sky bullet-pressure multiplier, searched against a human-model bot that flies whole act chains
    with its own picks, then verified on unseen seeds by five bots.
- **Protagonist & cast:**
  - **Wren**, a silent pilot-mechanic with no pronoun used.
  - **Pim**, Wren's friend at the mooring mast, present in ten pigeon notes and the ending.
  - The Monsoon Engine's machines: the Brass Cockerel, the Signal Line, the Great Wheel, the Cloud Foundry, the Ice
    Matron, the Thunder Twins, the Mortar Barge, Captain Razorline's corsairs, the Steam Serpent, the Aurora Organ, the
    Grey Squadron and the Monsoon Engine itself.
- **Story premise & theme:** the long way home, and someone waiting at the end of it. Ending: the *Kettle* moors at the
  festival-hill mast by holding still until the boiler whistles, which is the game's own verb used as a landing.
- **Setting:** steampunk skies over ten places:
  1. rooftops at dawn;
  2. a brass bazaar;
  3. cloud docks;
  4. frost works;
  5. thunderheads;
  6. a night carnival;
  7. a corsair fleet over a river;
  8. the jet stream;
  9. an aurora array;
  10. the Monsoon Engine.
- **Art style & palette:** brass, copper and canvas.
  - Vertex-coloured models under a three-step toon shader with a hard metal glint and a warm rim.
  - SDF bullets with an ink outline and a white core.
  - Brass bolts, gold cog loot, a steam-gauge ring and shockwave, steam puffs and shrapnel.
  - Ten painted grounds far below, with cloud billboards between.
- **Camera:** fixed overhead, looking straight down through cloud parallax at the world scrolling far below.
- **Music & sound:** a drone, synthesized kettle drums and a piston tick, and a wobbling steam-calliope lead, with one mode
  and tempo per act. Every cue has a visual twin, and no AudioContext is made with sound off.
- **Signature elements now taken:**
  - steampunk airships;
  - a weather machine as the final enemy;
  - pigeon notes from someone waiting at home;
  - fittings that reset each act and come back by pigeon;
  - a steam burst charged by holding still;
  - an ending where you moor by using the burst.
  - The paper-kite loop verb of the first version is **released**: it shipped for two days and the user rejected it.

### Against *Fathom* (#6) and *Leather Hard* (#7), same genre

- **Shared with *Fathom*:**
  - drag-to-move with auto-fire;
  - XP and level-up cards;
  - a burst charged by holding still.
  
  The user waived the core-verb rule for this game.
- **Different from *Fathom*:**
  - **Input:** a relative position drag, where *Fathom* uses a floating velocity stick.
  - **Structure:** 100 generated skies with searched difficulty and a build that resets each act, where *Fathom* has
    12 arena depths and one run-long build.
  - **Camera:** fixed overhead with no follow, where *Fathom* has a 64° follow camera.
  - **Assist:** on the player's side, where *Fathom* slows the enemy world.
  - **Art:** steampunk brass, where *Fathom* is bioluminescent.
  - **Story:** a journey home by airship, where *Fathom* has a dive.
- **Different from *Leather Hard*:** every must-differ axis.

### Concepts pitched for game #8 but not built

From `projects/hundred-skies/docs/pitch.md` (all bullet hells, because the user named the genre):

- **Stained Glass**: a moth-sized glazier fills panes by passing through shards of its own colour. Rejected: moths are taken,
  colour-matching echoes a famous polarity shooter, and the cathedral register is heavy for a five-hour run.
- **Overtime**: a night cleaner's floor polisher dodges living spreadsheets. Rejected: weak 3D spectacle, and the comedy
  register is close to *Mothproof* and *Leather Hard*.
