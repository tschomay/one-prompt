# Pitch: three concepts, one game

Game #2 of the [game factory](../../../game-factory/README.md), built from
[`brief.md`](../../../game-factory/brief.md) (v2). Before pitching I read
[`catalog.md`](../../../game-factory/catalog.md) and [`lessons.md`](../../../game-factory/lessons.md);
every concept below is tested against both.

## The tests every concept has to pass

| # | Constraint | Why it bites |
|---|---|---|
| C1 | Portrait, one thumb: taps and one-finger drags only | No joystick, no pinch, no two-finger camera |
| C2 | No timing or reflex | The puzzle sits still while you think |
| C3 | Playable with sound off | Every cue has a visual twin; all dialogue captioned |
| C4 | All art generated in code, beautiful at **every** quality tier | The look can't depend on post effects (lesson: Low tier) |
| C5 | One original core mechanic, introduced → twisted → combined → paid off | At least three honest twists of the *same* verb |
| C6 | 30–45 min, 4–6 chapters, real emotional arc, early plants paying off late | The story has to come out of the mechanic |
| C7 | 60 fps mid-range phone, < 15 MB, no GPU artifacts | Cheap geometry, sanitized HDR, short post chain |
| **C8** | **Genuinely hard puzzles** (lesson: game #1 was too easy) | Finite state space with *irreversible-feeling* order, dead ends, red herrings; a greedy agent must fail |
| **C9** | **Story and board are the same place** | Every board has a diegetic reason to cross it and a named goal *object* |
| **C10** | **Taps go where the player meant** | No tall thing may hide a tappable thing at the game's camera angle |
| **C11** | **Unique against the catalog** on every must-differ axis | See the uniqueness table |

---

## Concept A — *Makeweight*

**Hook.** In Poise, a town of blue-and-white glazed porcelain stacked up a sea cliff, nobody climbs:
every lift is a **giant balance scale**. Step into a pan and the heavier side sinks. **Whit** is a
porcelain wren who weighs exactly one grain — the lightest thing in town, and the town's
apprentice *makeweight* (the tiny weight you add to make a scale come out exactly). She can't move
a single scale on her own. Everybody else can. That's the whole game.

**Core mechanic: weight decides where things rest.** Each scale has two pans. Put creatures and
cargo in them; the heavier pan sinks to the terrace below, the lighter one rises to the terrace
above — and **when the pans weigh exactly the same, the scale comes to rest level**, docking both
pans at the middle terrace. Porcelain cracks on a rough ride, so a scale will only swing with a
passenger aboard if the difference is gentle (at most one weight). Cargo needs someone at least as
heavy as it to lift it.

- *Introduced* (Ch1, the Weighhouse): heavier sinks; to go **up**, someone else has to go **down**.
  Gentle rides only. Whit can ride down on her own — she can never ride up on her own.
- *Twisted* (Ch2, the Harbour): **level is a place.** Exact balance brings both pans to the middle,
  where you can step from pan to pan — the only way onto some terraces, and a trap if there's no
  middle to step off onto.
- *Twisted again* (Ch3, the Cistern Stairs): **weight you can pour.** Jugs fill under spouts and
  empty at drains; water only goes downhill, so the order you pour in matters.
- *Twisted socially* (Ch4, Upper Poise): **the feud is a rule.** Uppers and Lowers refuse to share a
  pan. You've brought a Lower to the top of the town.
- *Paid off* (Ch5, the Great Scale): everything combined, then the move the game has been setting
  up since the first screen — the two old keepers, one in each pan of the Great Scale, a difference
  of exactly one between them, and one bird who weighs exactly one.

**Art direction.** Glazed porcelain and painted cobalt: white glaze with hand-painted blue
brushwork (generated as canvas textures: azulejo-style tile walls, flourishes on every figurine),
terracotta roofs and flowerpots, brass scales, lemon trees, a deep blue sea far below. The look
lives **in the material**: one glaze shader (wrap diffuse + a crisp "studio window" highlight +
fresnel glaze rim), so Low quality keeps the whole look without post effects. Side-on cliff
elevation, not a floating island: the cliff continues off every edge of the frame.

**Cast.** Whit (a tiny, loud, scrappy wren with grand plans), Nanette (a proud goat, the Upper
keeper of the Great Scale), Bartolo (a sulking harbour seal, the Lower keeper), Hearsay & Rumour
(two gulls who are a gossip double act), Tare (a cat who sits in scale pans and is "not a passenger,
a condition"), Brioche (a pig baker who thinks weight is love), and Gran (the retired makeweight).

**Tone.** Warm, quick, funny; a comedy about pride with a lump in the throat at the end. A story
about how two sides meet in the middle — and how the smallest thing is what tips it.

**Why we cross each board.** Whit is on an errand that crosses the whole town: down to the harbour
to fetch Bartolo, up the cliff to fetch Nanette, and back to the middle to set the Great Scale
level for the first time in years. Each board is a stretch of cliff with a local problem standing
between Whit and the next stretch — a crate that has to reach a boat, a seal who won't leave his
boat, a gate at the top of the cistern stairs. **Goal objects** are named things on the board:
the stair gate, the mail chute, Bartolo's boat, the cistern sluice, the bakery hatch, the bell rope,
the Great Scale's pans.

**Critique against the constraints.**
- C1 ✅ one verb: **press a creature or crate and drag it** onto a pan or terrace (or tap it, then
  tap where). No camera control needed: the whole cliff section fits a portrait screen.
- C2 ✅ the world only moves when you drop something.
- C3 ✅ every weight is printed on the figure; every pan shows its total; every scale has a dial.
- C4 ✅ glazed ceramic is exactly what a matcap-style shader does beautifully and cheaply — a
  look that survives Low with no post at all.
- C5 ✅ four twists that are all "where does weight put things?" (rest / level / pour / who'll share).
- C6 ✅✅ the story is the mechanic: the keepers' quarrel is a weighing error; the ending is a weighing.
- C7 ✅ static cliff geometry merged per material, a few animated scales, one shadow map on High.
- C8 ✅✅ counterweight puzzles are classically hard (the medieval *tower-escape* puzzle with a
  gentle-descent limit is notoriously tricky with just four weights). Order matters, wrong loads
  strand people mid-air, and greedy "put the heavy thing in" plans fail. Small integer weights keep
  the state space finite for BFS.
- C9 ✅ every board is a real place on one continuous cliff with a named goal object.
- C10 ✅ side-on elevation: nothing stands in front of anything; drop targets are whole terraces and
  pans resolved by screen region, not by mesh.
- **Risk:** arithmetic fatigue. Mitigation: weights 1–9 only, totals shown on every pan, a dial on
  every scale, and a **preview** while dragging (the beam ghost-tilts to where it *would* go, and
  shows a crack warning if the ride would be rough).
- **Risk:** "level with no middle terrace" strands riders mid-air. That is a legitimate dead end —
  the hint system detects it and points to Undo; Ch2 teaches it deliberately.

## Concept B — *Bad Company*

**Hook.** You are a small ferry on a lake of islands. Everyone needs to get to a wedding, and
everyone has a reason they can't be left alone with someone else — the fox and the hens, the two
aunts who haven't spoken since 1987, the baker and the dog who eats cakes.

**Core mechanic.** River-crossing logistics: who rides together, who's left behind, with
relationships as the rules.

**Critique.**
- C1 ✅ tap passengers to board, drag the boat between docks. C2 ✅. C3 ✅.
- C4 ⚠️ a lake of islands means water everywhere (the expensive kind of beautiful, as game #1's
  *Tidewright* critique found) and drifts toward "islands" — taken.
- C5 ⚠️ the twists are new passengers with new rules — mechanics *next to* the verb, not twists of it.
- C8 ✅ river-crossing puzzles are genuinely hard.
- C9 ✅ the wedding is a great reason to cross.
- Originality ⚠️ the oldest puzzle form there is; the 3D adds little to what is a logic grid.

## Concept C — *Two Windows*

**Hook.** Two pen pals in two cities, stacked top and bottom of the portrait screen. One swipe moves
both of them the same way. Walls on one board de-sync them; the puzzle is to arrive at each other's
letterbox on the same move.

**Critique.**
- C1 ✅ four-way swipes. C2 ✅. C3 ✅.
- C5 ✅ sync, mirror, one-way, swap make clean twists.
- **C11 ❌** it is still a *grid walk-to-goal* — the structure game #1 already took — and synchronized
  dual-character movement has a lot of prior art.
- C6 ⚠️ long-distance love is lovely but the story is mostly told *at* the player between boards.

---

## Uniqueness table (against every game in `catalog.md`)

Game #1 is *The Sun Who Kept a Shadow*. ✅ = clearly different, ⚠️ = close, ❌ = collides.

| Axis (must differ?) | #1 *The Sun Who Kept a Shadow* | A *Makeweight* | B *Bad Company* | C *Two Windows* |
|---|---|---|---|---|
| Core mechanic / verb (yes) | move one global light source; shade = walkable | ✅ place weights in pans of many local scales; heavier sinks, equal levels | ✅ load/unload a ferry under pairwise rules | ✅ one swipe moves two avatars |
| Input shape (yes) | horizontal drag scrubs a global parameter + tap tile to walk | ✅ press-and-drag a piece onto a pan/terrace (or tap-tap); no global scrub, no tile walking | ✅ tap passengers + drag the boat | ⚠️ four-way swipe (different), but still "move the avatar" |
| Puzzle structure (yes) | grid walk-to-goal through a region set by a global parameter | ✅ counterweight logistics: sequencing loads, exact balance | ✅ river-crossing logistics | ❌ grid walk-to-goal (synchronized) |
| Protagonist & cast (yes) | anxious shadow; pompous sundial; diva sunflower; slow tortoise; moon | ✅ loud, brave wren; proud goat & sulking seal (bickering odd couple); gossip-gull double act; a cat; a feeding-obsessed baker pig | ✅ a ferry + feuding passengers | ✅ two pen pals |
| Story premise & theme (yes) | lost piece learns what it belongs to; ending = sacrifice (the sun goes dark) | ✅ reconciliation: two sides meet in the middle; the smallest thing tips it; ending = a reunion the player balances, nobody gives anything up | ✅ a wedding of enemies | ⚠️ "finding each other" sits close to "belonging" |
| Setting (yes) | pastoral countryside, garden → hilltop | ✅ vertical seaside cliff town, harbour → cisterns → clifftop | ⚠️ lake of islands | ✅ two cities |
| Art style & palette (yes) | toon-lit floating dioramas, tilt-shift; golden light / violet shade | ✅ glazed porcelain with painted cobalt; blue-and-white + terracotta + lemon + brass; no tilt-shift, no islands | ⚠️ watercolour lake; islands | ✅ papercut |
| Camera (prefer) | fixed 52° three-quarter, long lens, one island | ✅ side-on cliff elevation, portrait, the cliff continues past every edge; vertical travel between boards | ⚠️ high top-down | ✅ split screen |
| Music & sound (yes) | FM bells + pads, filter opens with the sun | ✅ seaside café waltz in 3/4: plucked strings (Karplus–Strong), reed "accordion", pizzicato bass, brushed percussion; ceramic clinks; the keepers' theme is split between two instruments until the finale | ✅ brass band | ✅ music box |

Concept C collides on puzzle structure and is out. Concept B is unique but its mechanic doesn't
twist and its look drifts toward islands.

## Decision: Concept A, *Makeweight*

1. **The mechanic, the look and the story are one idea.** Weight is the verb; balance scales are
   the architecture; a weighing error is the backstory; a weighing is the ending.
2. **It makes hard puzzles honestly.** Counterweight puzzles with a gentle-ride limit are a classic
   brain-twister with a finite state space, so we can *measure* difficulty with a solver (shortest
   solution, reachable states, dead ends, greedy-agent failure) instead of guessing — lesson #1.
3. **The protagonist is the mechanic's punchline.** Whit weighs one. For four chapters she can't
   move anything alone; in the last puzzle, one is exactly what's missing.
4. **The ending is a move the player makes**, but not the "do the forbidden thing" move of game #1:
   it's the move the whole game has been quietly teaching — the finest possible adjustment.
5. **Low quality is a designed look:** glazed porcelain is a material, not a post effect.
6. **One thumb, no camera:** drag a figure onto a pan. Everything is visible from the side.
