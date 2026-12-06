# Design: *Makeweight*

**In Poise, a porcelain town on a sea cliff, every lift is a balance scale. Whit, a wren who weighs
exactly one, can't move a single scale on her own — and she's the one who tips the biggest one.**
Five chapters, nineteen puzzles, about forty minutes. See [pitch](pitch.md) for why this concept won,
[story](story.md) for the narrative package, [puzzles](puzzles.md) for every board with its measured
difficulty and solution.

## Pillars

1. **Weight is the verb, the architecture and the plot.** You move weights; the town is built of scales;
   the Keepers' feud is a weighing error; the ending is a weighing.
2. **Hard puzzles, kind game.** Puzzles are searched for and measured (ADR 0002): long solutions, many dead
   ends, red herrings a greedy plan walks into. Kindness lives in Undo, Restart, a drag preview that says
   what a scale *will* do, and hints whose last tier is the solver's next move from where you are.
3. **The story and the board are the same place.** Every puzzle is a stretch of one cliff with a named goal
   object that looks like what the dialogue calls it; the linter enforces it (ADR 0003).
4. **One thumb, nothing hidden.** Side-on view: nothing stands in front of anything. Drag a figure; or tap
   it, then tap where. No camera control, no timing.

## Controls

| Gesture | Does |
|---|---|
| Press a figure or crate and drag it | Picks it up. Every place it can go glows gold (red if the scale would refuse). A preview by your finger says what will happen: "swings — difference 1", "comes level", "too rough! difference 3". |
| Let go over a glowing place | It hops there; then every scale settles. |
| Tap a figure, then tap a place | Same, without dragging. A tap on a legal place always wins, even if someone is standing there (game-factory lesson § Input). |
| 💡 / ↶ / ↻ / ☰ | Hints (three tiers) · Undo · Restart · Pause menu — in the bottom thumb zone; mirrored for left hands. |
| Tap during dialogue | Next line (first tap finishes a line that's still typing). |

## The rules (exactly)

See [puzzles.md § The rules](puzzles.md#the-rules-exactly). In one breath: heavier pan sinks one terrace,
lighter rises one, equal comes **level**; a scale won't swing a creature through a difference of more
than one; cargo needs a team lift; ladders are for small folk; jugs fill on spouts and empty on drains;
Uppers and Lowers won't share a pan.

**Making what the eye sees agree with the rules** (game #1's lesson): every piece's weight floats above
it; every pan carries a brass plate with its total; every scale has a dial whose needle leans the way the
beam does; refused moves say exactly why ("Too rough! The pans would differ by 3…", "Brioche won't share a
pan with Bartolo…", "Bartolo doesn't do ladders"). There is no ambiguous band: rules are integers.

## Art direction: glazed porcelain and cobalt

- **One glaze shader** (ADR 0001): Lambert diffuse for real shadows + an additive "studio window" highlight
  from a painted matcap + a fresnel glaze rim + a gentle in-material grade, clamped. Unglazed bisque for
  terracotta and stone; a brass matcap for metal. Every texture is painted on a canvas at runtime: six
  azulejo tile motifs, limestone strata, roof tiles, figurine brushwork, the sky.
- **Palette:** porcelain white and cobalt, terracotta roofs, brass scales, lemon yellow, a warm sand niche
  behind every board so white figures pop. Whit is the one cobalt-blue figure in every scene.
- **Composition:** a side-on elevation of one continuous cliff. Houses with shuttered windows cover the
  cliff *outside* the board; each chapter has a landmark above its board (the Weighhouse plaque and brass
  weights, buoys over the harbour, the cistern pipe, the clifftop and sky over Upper Poise, bunting over the
  Middle Square). The harbour has a stylised sea; Upper Poise shows the sky.
- **Tiers:** High (DPR ≤ 2.5, 2048 shadow map), Medium (DPR ≤ 2, 1024), Low (DPR 1.5, no shadow map, baked
  shadow decals thrown the same way as the key light). No float render targets anywhere; the vignette is
  CSS. An adaptive governor steps down under ~45 fps (ignoring the first seconds after a board builds) and
  back up after sustained headroom; flagship GPUs (Apple, Adreno 7xx/8xx, recent Mali/Immortalis,
  Xclipse) start on High. `?debug=1` shows tier, DPR, GPU string, frame time, draw calls.

## Characters (animation is personality)

| Who | Weight | Look | Motion |
|---|---|---|---|
| **Whit** | 1 | Cobalt-blue wren, white belly, cocked tail; Gran's brass band from 1-3 on | Hops with squash-and-stretch; puffs up when boasting; follows your finger when dragged |
| **Gran** | 1 | Pale blue-grey wren, spectacles, a chip on one wing | Watches from her sill |
| **Tare** | 3 | Loaf-shaped cat with bold cobalt stripes and a terracotta collar; eyes permanently half shut | Breathes; does not care |
| **Hearsay & Rumour** | 2 + 2 | White gulls with yellow beaks; a red scarf / a cobalt cap | Bob in turn as they finish each other's sentences |
| **Bartolo** | 7 | Sitting harbour seal, blue-grey spots, sailor's cap, whiskers | Heavy, slow hops; the pans sag when he steps in |
| **Brioche** | 5 | Upright pig in a chef's hat, painted flowers, pink cheeks | Warm bustle |
| **Nanette** | 8 | Tall goat painted with cobalt curls, brass horns, a lemon scarf | Proud head-carriage |

Every figure blinks, breathes, and turns three-quarters toward the camera; speakers bob, and the camera eases
toward whoever is talking. Lowers' weight tags carry a blue dot, Uppers' a lemon dot (the feud, made legible).

## Audio (lovely, never required)

A procedural seaside café waltz in 3/4 for each chapter: Karplus–Strong plucked mandolin melody with
tremolo, pizzicato bass on the downbeat, a two-reed "musette" accordion on beats two and three, brushed
noise. The finale plays the Keepers' theme with both halves together. SFX are porcelain clinks (modal
partials), creaking beams, thuds scaled by weight, a two-note chime for LEVEL, a crack for refused rides,
water fill/pour, character voice blips under captions. **Every sound has a visual twin:** LEVEL stamp,
crack sticker and shake, refusal toasts, the solved banner and confetti, captions for every line.

## Accessibility

Captions always on (S/M/L/XL); reduced motion (instant text, no camera sway, no confetti, short wipes,
static credits; respects the OS setting on first launch); handedness mirroring; 56 px thumb-zone buttons;
tap-to-select as an alternative to dragging; no colour-only information (weights are numbers, refusals are
words, Upper/Lower dots are paired with the refusal text).

## Hints (gentle, three tiers)

1. A nudge (authored per puzzle): what to notice.
2. The insight (authored): what to do, roughly.
3. **Show me the next move** (computed): a BFS from *your* state; the piece to move gets a pulsing ring and
   its destination glows. If your state is a dead end, it says so and points to Undo (ADR 0003).

The hint button starts breathing after two minutes without a move. It never nags.

## Decisions I made on your behalf

1. **Side-on, not three-quarter.** A cliff town reads best as an elevation, and nothing can hide behind
   anything — the tap-target lesson solved by construction.
2. **Integer weights 1–8, printed on every piece.** The puzzles are about order and balance, not
   estimation; the numbers are also the mystery's clues (8, 7, and a pinch).
3. **Three positions per scale, not two.** "Equal comes level" is the deepest twist and the ending.
4. **Team lifts** instead of "the strongest lifts": more intuitive, more cooperative, and it made the
   harbour puzzles possible (ADR 0002).
5. **Ladders are for small folk.** It gives the light pieces a way back up that the heavy Keepers don't
   have — which is what makes lifting them a puzzle.
6. **The puzzles were searched for, not hand-placed** (except the tutorial 1-1 and the finale 5-3), and
   verified to defeat a greedy player.
7. **The last puzzle is one move:** put the lightest piece in the lighter pan. It's a performance, not a test.
8. **Gran is alive.** The reveal is about being overlooked, not lost; nobody has to die for it to land.
9. **No stars, no timers, no move limits.** The move counter is information, not a score.
10. **System fonts only**; everything else is code.
