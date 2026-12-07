# Pitch: *Best in Show*

**Logline.** A patchwork village is getting ready for its autumn produce show, and the newest
resident, a vole with no garden of her own, has four seasons to get something — anything — ribboned.
You plant one seed at a time on a stitched quilt of ground. Companions help each other grow; shade
hurts; seed packets are scarce, and the one thing that pays for more seed is the one thing you can't
rush.

## Three concepts, two-plus genres

### 1. Best in Show — cozy sim (genre C) — **picked**
A patchwork village whose produce show is the goal arc. Each season is a 3×4 to 4×4 quilt of plots.
Each day you get two actions: plant a packet, or end the day. Plants grow by rules you can read in
one sentence each: beans shade their neighbours, marigolds help the plants beside them, marrows take
their time, clover pays out seed packets once ripe. Exhibits (the show's categories) tick when a day
ends and the plants on the quilt meet them.
- *Hard constraints:* one thumb (tap a seed, tap a plot, tap "End day"); no timing; sound optional
  (every chime has a ribbon/ring visual); felt art is pure code (fibre-noise texture, procedural
  plant geometry); no backend; saves locally.
- *Strengths:* the verb (companionship and shade), the look (felt quilt), and the theme (neighbours
  help each other grow, and the newcomer belongs once someone plants beside her) are one idea.
  Genuinely replayable: the packet budget makes every planting a trade-off. The ending is a move:
  the last marigold goes beside the old hen's marrow.
- *Risks:* growth sims can feel like checklists. Mitigation: scarce packets, shade traps, a clover
  income that must be started early, undo, and a solver-checked "must not be solved greedily" rule.

### 2. Sea Wall — tower defense, phased (genre E)
Lay out breakwaters on a tile harbour; storm waves arrive in phases (the tide comes in between
phases, not in real time). A harbourmaster hen must keep three piers standing.
- *Fits:* phased, one-thumb (tap a tile, tap a wall). Works with sound off.
- *Rejected:* the wave simulation is the whole game, so the story reads as a map with monsters.
  Tower defense is the most common mobile genre; the 3D is mostly grey concrete, and the emotional
  arc (a harbour that holds) is thin. Score on "striking with code art": weaker than C.

### 3. The Lamplighter's Walk — exploration / narrative diorama (genre G)
A small walkable paper-town after a power cut. Tap to walk a lamplighter from lamp to lamp; each
lamp you light reveals a neighbour's story.
- *Fits:* tap-to-move, one thumb, no timing.
- *Rejected:* "walk and light lamps" is a checklist with no real decisions (hard constraint on
  decisions for G: "a goal arc with real decisions, not a checklist"). The writing would have to carry
  the game with no scarcity, and tap-to-move paths hide the 3D world's best angles on phones.

## Critique against the constraints

| Constraint | 1. Best in Show | 2. Sea Wall | 3. Lamplighter |
|---|---|---|---|
| One-thumb, no multi-touch | Yes: tap-only | Yes | Yes |
| No required timing | Yes (phased) | Yes (phased) | Yes |
| Sound off playable | Yes | Yes | Yes |
| Striking code-only art | Felt quilt, strong | Grey concrete, weaker | Paper diorama, overlaps G prior art |
| Real decisions (scarcity / trade-offs) | Packets + 2 actions/day + shade | Walls cost gold | Weak |
| Replayable 30–45 min | Yes (4 seasons, many planting orders) | Medium | Low |
| Not in catalog | Cozy sim: untaken | Tower defense: untaken | Exploration: untaken |

**Picked: 1. Best in Show (genre C).** It is the only pitch where the scarcity, the look and the
theme are one idea, and it takes a genre the catalog has never used.

## Uniqueness table (against `game-factory/catalog.md`)

| Axis | Sun (#1) | Makeweight (#2) | Halfway Hotel (#3) | **Best in Show (#4)** |
|---|---|---|---|---|
| Genre | A puzzle adventure | A puzzle adventure | D mystery | **C cozy sim** |
| Core verb | move the sun (global time) | move weighted pieces onto scales | place guests in rooms | **plant seeds; companions and shade change growth** |
| Input shape | drag the sun / scrub dial; tap to walk | press-and-drag pieces | tap room, tap portrait | **tap a seed in the tray, tap a plot; tap "End day"** |
| Puzzle structure | grid walk-to-goal, global parameter | logistics on scales | constraint deduction | **multi-day growth planning under scarce packets** |
| Protagonist & cast | Dot (shadow scrap) | Whit (wren) | Ermine (stoat porter) | **Tansy (vole, the newcomer)** |
| Premise & theme | a lost shadow finds home; eclipse ending | reunion; the lightest tips it | last night; belonging, being counted | **a newcomer's first show; neighbours help each other grow** |
| Ending | the player goes dark | the player balances the lightest piece | the player signs the guestbook | **the player's marigold goes beside the old hen's marrow** |
| Setting | sundial garden + hilltop | porcelain cliff town | snowed-in alpine hotel | **a village green stitched as a patchwork quilt** |
| Art | toon diorama, tilt-shift, bloom | glazed porcelain, azulejo | linocut ink, cross-hatching | **felt appliqué quilt, fibre-noise texture, stitched edges, no post** |
| Palette | golden light vs violet shade | cobalt and white | midnight indigo, oxblood | **sage, mustard, plum, rose on oatmeal** |
| Camera | fixed 52° island view | side-on cliff elevation | fixed cut-away elevation | **quilt-top overhead, gentle 58° tilt, eases to exhibits** |
| Music & sound | FM bells + pads | café waltz (mandolin, musette) | jazz trio (electric piano) | **kalimba and marimba-like plucks, bee hum, wind chimes** |
| Signature elements | light/shadow, sunflowers, tortoise | scales, wren, goat/pig/seal | hotel, stoat, guestbook | **companion planting, seed packets, quilt, vole, show exhibits** |

**Must-differ axes passed:** genre, core verb, input shape (no drag-scrub; tray + tap), puzzle
structure, protagonist, premise, ending, setting, art, camera, music. **Tech stack** (Three.js + Vite +
Vercel) is shared by design.

**Shared mechanic vocabulary, noted:** adjacency matters (Halfway Hotel's "next door" predicate). Here
adjacency is a growth rule, not a deduction, and the rule set is different: beans shade, marigolds
boost, marrows are slow, clover pays. This is a deliberate, disclosed overlap.

## Difficulty promise (measured, not vibes)

- Ch1 is the tutorial: one bean, one marigold, one lesson (shade). Easy by design.
- Ch2–Ch4: the marigold trap (a marigold beside a bean never blooms), packet scarcity (you cannot
  plant everything), and income timing (clover must be planted early or the packets never come). A
  naive "plant the thing you want, next to the thing you want" policy fails. See `docs/design.md`.
