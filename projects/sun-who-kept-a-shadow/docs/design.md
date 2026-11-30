# Design: *The Sun Who Kept a Shadow*

The one-line version: **you are the sun; drag one finger to turn the sky; a small round shadow
named Dot can only walk where you've made shade.** Five chapters, nineteen puzzles, about forty
minutes. See [pitch](pitch.md) for why this concept won, [story](story.md) for the narrative
package, and [puzzles](puzzles.md) for every puzzle with its verified solution.

## Pillars

1. **The mechanic is the art direction.** Light is the verb, so lighting is the look: warm sun,
   cool violet shade, real shadow maps, a sky that runs dawn → noon → dusk → eclipse with your
   thumb.
2. **The mechanic is the story.** You are both the danger and the protector. Every shadow in the
   game is one you made for Dot — which is the last thing Dot says to you.
3. **One thumb, no clock.** Tap or drag, anywhere. Nothing moves unless you move it.
4. **Never stuck, never punished.** Blocking instead of failing, Undo/Restart always, hints that
   adapt to where you actually are.

## Controls

| Gesture | Does |
|---|---|
| Drag horizontally, **anywhere** | Moves the sun along its arc (left = morning, right = evening). |
| Drag **on the dial** (bottom) | Scrubs the sun directly to that hour. |
| Tap a violet tile | Dot walks there through connected shade. |
| Tap Ambrose, then a sunny tile | Ambrose walks there through sunlight. |
| Tap Gloria (finale, once) | She leans. |
| Tap anywhere during dialogue | Next line (first tap completes a line that's still typing). |

All buttons (menu, hint, undo, restart) live in the bottom thumb zone; **Settings → Handedness**
mirrors the cluster for left thumbs. No pinch, no rotate, no multi-touch, no timing.

## The core rule, and why it's discrete

The sun moves continuously under your finger (shadows sweep smoothly — that's the pleasure), but
the rules are evaluated at seven hours. A tile is shade when at least half of it is shaded. The
shadow map is rendered from invisible proxies that are *exactly* the logical caster shapes, and
the violet overlay states the rule outright (ADR 0002). The sun physically refuses to enter an
hour that would light Dot: it rubber-bands short, flushes red, the sky shakes, Dot flinches and
squeaks a caption, and the dial puts a red × on that hour.

## Art direction

- **Palette:** golden-hour warm light, violet shade (a multiply tint, so shade gets *richer*, not
  paler), cream UI, deep-ink panels. Each chapter recolours the same grammar: garden mint, patch
  gold, hollow powder-blue, orchard amber, hill heather.
- **Dioramas:** each puzzle is a floating island with soil strata and hanging rocks, read from a
  long-lens camera at 52°, with tilt-shift blur at the top and bottom of frame so it reads as a
  miniature.
- **Post:** HDR scene → half-res blur (tilt-shift) → quarter-res bloom (the sun, sparkles) → one
  composite pass (ACES, split-tone grade toward violet darks / warm highlights, vignette, grain,
  iris transitions that close on Dot).
- **Everything is code:** hedges, hay, rocks, walls, standing stones, parasols, trees, seeds,
  sunflowers with faces, ice, the sundial's Roman dial (canvas), the stars inside Dot (a 3-layer
  parallax cell shader), the sky (gradient, sea of clouds, stars, sun, moon, corona).

## Characters (animation is personality)

| Who | Look | Motion |
|---|---|---|
| Dot | Glossy violet-black drop, lavender rim light, stars twinkling inside, huge eyes, no shadow (a soft violet pool instead). | Breathes, blinks, hops tile to tile with squash/stretch, watches the sun while you drag, shivers *before* the sun reaches a forbidden hour, waves with a little arm that only exists while waving. |
| Horace | Stone sundial with a handlebar moustache and carved brows. | Bobs and tilts when speaking; moustache and brows bounce. |
| Gloria | Very tall sunflower with lashes. | Her head **always tracks the sun** (and every sprout's does too); turns to face you when she speaks; swoons; huffs by turning away and snapping back; leans, once. |
| Ambrose | Giant mossy tortoise. | Slow blink, half-closed lids, slow walk; wakes up a little when selected. |

## Audio (lovely, never required)

Procedural WebAudio: an FM-bell and pad score per chapter whose filter opens as the sun climbs;
Dot's four-bar theme recurs (title, chapters, eclipse, credits). Every SFX — hour ticks pitched
by hour, block "bonk-eep", hop pips, sprout arpeggio, ice crackle and drips, solve chimes,
character voice blips — has a visual twin: the dial tick, the red ×, the barks (speech bubbles),
the sprout pop, the melt, the solved banner. **All dialogue is captioned**, with speaker names and
a bobbing marker over the speaker.

## Accessibility

- Captions always on; size S/M/L/XL.
- Reduced motion: no camera sway, instant text, fades instead of iris wipes, calmer effects,
  credits become a scrollable page. Respects the OS preference on first launch.
- Handedness mirroring for the button cluster.
- 44–56 px touch targets; tiles are ≥ 50 px on a 390 px-wide phone.
- No colour-only information: shade tiles have a rim as well as a tint; blocked hours get an ×.

## Hints (gentle, three tiers)

1. A nudge (authored): what to look at.
2. The insight (authored): what to do, roughly.
3. **Show me** (computed): the solver's next step from *your* state — a ghost sun on the dial or a
   pulsing tile. If your state is a dead end, it says so and points to Undo (ADR 0003).

The hint button starts breathing after two minutes without progress. It never nags.

## Performance budget

| Budget | Target | How |
|---|---|---|
| First playable frame | < 5 s on 4G | ~200 KB gzipped JS, no assets to download, procedural everything. |
| Frame rate | 60 fps mid-range | One shadow-casting light, one shadow map, toon materials, ~100 draw calls, short post chain. |
| Adaptive quality | automatic | Governor watches median frame time over 3 s and drops High → Medium → Low (pixel ratio, MSAA, bloom/tilt-shift, shadow resolution). Manual override in Settings. |
| Payload | < 15 MB | ~0.8 MB total. |

## Decisions I made on your behalf

The brief said: *when a choice is mine to make, pick the more delightful option and note it.*

1. **The sun rises on the left and sets on the right** — "backwards" for a north-facing view,
   but it makes dragging right read as time passing, like every slider a thumb knows.
2. **The goal is a "moon stone"** (a stone with a crescent inlay) rather than a door or flag — a
   quiet visual plant for the ending, visible in every single puzzle.
3. **Blocking, not failing.** The sun refuses instead of Dot dying. Fear without punishment.
4. **Hints are allowed to solve it for you** (tier 3), because no one should quit a story they
   care about over a puzzle.
5. **Seeds are walkable soil until they sprout**, so growing shade can also wall you in — the
   twist that makes Chapter 2 about *timing*, not just "shine on everything".
6. **The moon has exactly one line.** It's better that way.
7. **Gloria's lean is a one-time action, only in the finale,** so her character arc pays off as a
   mechanic rather than a cutscene.
8. **The title screen is the first level, alive** — the sun drifts and the shadows breathe behind
   the menu.
9. **The ending's last image is a full stop.** Dot's name is a punctuation mark; the game ends on
   one.
10. **No collectibles, no stars, no timers.** Every second of the forty minutes is the story or
    the puzzle.
11. **System fonts only** (Iowan Old Style / Palatino / Georgia for display, Avenir/Roboto for UI),
    so nothing downloaded is part of the look.
