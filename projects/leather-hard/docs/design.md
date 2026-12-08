# Design: *Leather Hard* (genre H, one-thumb arcade, claymation)

The rules below are the **single source of truth**. `src/logic/` implements them, and the balance script
(`npm run balance`) and the unit tests enforce them. If a number here changes, change it in the logic
module too and rerun the balance script.

## Player

Wedge is greenware: soft, unfinished clay. Wedge can take three hits (*lumps*). Assist mode (**Damp cloth**)
gives five lumps and longer windows (see § Assist). At zero lumps Wedge **cracks**: the room restarts from
its last checkpoint with full lumps. Nothing else is lost. There is no game over.

| Quantity | Value | Notes |
|---|---|---|
| Radius | 0.32 tiles | circle collision against walls |
| Walk speed | 3.2 tiles/s | along a grid path |
| Lumps | 3 (assist 5) | |
| Hit i-frames | 1.0 s (assist 1.2 s) | after a hit, Wedge is knocked 1.2 tiles over 0.25 s |
| Dodge | 2.6 tiles in 0.28 s | i-frames 0.40 s (assist 0.60 s); cooldown 0.7 s (assist 0.5 s) |
| Squish | range 1.45 tiles (+0.3 vs bosses), cooldown 0.35 s | only on squishable targets (see Enemies) |
| Slip charges | max 3 | regenerate +1 every 5.0 s (assist 3.5 s); a slip bucket refills to max |
| Slip throw | 1.8–4.5 tiles, power from pull distance | flight 8.5 tiles/s; stops at walls; splashes on landing |
| Slip splash | radius 1.0 tile (+0.4 vs bosses); wets dry targets for 3.0 s (assist 4.0 s) | |

## Controls (one thumb, one finger at a time)

| Gesture | Meaning | Classification |
|---|---|---|
| **Tap** on ground | walk there along the grid path | pointer up within 18 px and 350 ms |
| **Tap** on an enemy | walk over and squish it (if squishable) | enemy within 0.9 tiles of the tap point |
| **Quick swipe** | dodge-roll in the swipe direction | ≥ 36 px and ≤ 300 ms (assist ≤ 450 ms) |
| **Pull back and release** | sling slip *opposite* the pull; power = pull length | ≥ 40 px and > 300 ms; aim line shown while held |
| **Tap** on a slip bucket | refill charges (walks there) | bucket tile |
| **Drag on Wedge** (ending only) | sculpt: pull out the form | sculpt phase only |

**Tap priority** (a lesson from game #1 § Input): resolve the tap to a ground point first. If an enemy is
within 0.9 tiles of that point, the tap targets the enemy. Otherwise, if the point is walkable, walk there.
If not, snap to the nearest walkable tile within 0.4 tiles. Only then fall back to nothing. The character
is never selected by its silhouette. The e2e suite's tap-precision check maps every floor tile of all 16 rooms back to itself under a tap.

**Handedness.** Left-hand mode mirrors the HUD clusters (the hint and pause buttons swap sides). The
gestures themselves are symmetric.

## Enemies

Every enemy telegraphs its next move. The telegraph lasts at least 1.0 s (assist 1.5 s), which is the
reflex-free rule, and it has a visual twin and an audio twin.

| Kind | Clay state | Behaviour | Telegraph | Squish | Hits |
|---|---|---|---|---|---|
| **Slump** | soft greenware | wanders; lunges at Wedge within 2.6 tiles | squats and bulges for 1.0 s (assist 1.5 s) | always | 1 lump |
| **Bisque** | dry, fired once | rolls a patrol loop; charges within 3.0 tiles | rattles and hops for 1.0 s (assist 1.5 s) | only while wet | 1 lump |
| **Rib** | wood | patrols a segment; sweeps a bar every 3.6 s | bends back and shows dust for 1.1 s (assist 1.65 s) | never (wood) | 1 lump |
| **Hot shelf** (tile) | kiln heat | cycles: 2.5 s cool, 1.0 s warming, 1.5 s hot, 1.0 s cooling | glows and ticks while warming | n/a | 1 lump if standing on it while hot |
| **Glaze pool** (tile) | glaze | slippery: steering control 1.2 against 12 on the floor, so Wedge keeps its momentum | shine | n/a | none (you just slide) |
| **Wheel** (tile) | turning | pushes Wedge at 1.6 tiles/s; direction turns 90° every 3.0 s | arrows and a turning disc | n/a | none |

### Bosses

Bosses are dry. They become squishable only while *wet* (a slip splash, or an assist auto-wet window).
Each squish takes one of their hit points. In normal mode a squish uses up the wet, so each hit needs a new
splash. In assist mode a wet boss stays wet for its whole window, so one splash can land several hits.

| Boss | HP (assist) | Pattern | Weak point | Assist |
|---|---|---|---|---|
| **Dame Dish** (Shelf 1) | 3 (3) | circles for 4.0 s; winds up 1.2 s (assist 1.5 s) with an aim line; charges 0.9 s at 4.8 tiles/s; dizzy for 1.6 s after a wall | while wet | auto-wet for 3.0 s every 7 s, the first window at the start of the fight |
| **Vera Vase** (Shelf 2) | 4 (4) | leans 1.5 s (assist 1.8 s) and aims at Wedge; volleys three shards in an 18° fan at 6.5 tiles/s; wobbles 2.0 s; relocates to a rim tile every second volley | while wet | auto-wet for 3.0 s every 7 s, the first window at the start of the fight |
| **Inspector Ash** (Shelf 3) | 6 (6) | walks up to 2.0 s to a spot within 3.5 tiles and leaves glaze puddles (slippery for Wedge); then winds up 1.2 s (assist 1.8 s) and sends a glaze line across the room (one row or column, 1.1 tiles wide, active 0.5 s); then inspects for 1.8 s | while she inspects, and while wet | auto-wet for 3.0 s every 7 s, the first window at the start of the fight |
| **The Kiln Warden** (finale) | no HP | a fire-jet guardian that blasts tiles in a telegraphed order; the ending is the sculpt | n/a | warnings 1.5 s (base 1.0 s) |

## Rooms and stages

Four shelves. Shelves 1–3 each have three rooms and a boss room (1-B Dame Dish, 2-B Vera Vase, 3-B Inspector Ash). Shelf 4 has three rooms, then the finale kiln mouth (4-K, the Kiln Warden): sixteen rooms in all.
A room is an ASCII grid (see `src/logic/rooms.js`). A room has a clear condition:
- `clear`: all of its enemies marked `must` are dead, and then the exit opens;
- `run`: the exit is open from the start, and the enemies are hazards. Run rooms snake: the route is 20–30 tiles
  (about 8–11 s), and the ribs, hot shelves, glaze and wheels sit in its corridors;
- `kiln`: the exit is open from the start, the Warden's jets blast the route, and a K tile wins the room;
- `boss`: the boss is dead, and then the exit opens.

Checkpoints are clay tags (`c` tiles). The room's start is always a checkpoint.

Grid legend: `.` floor · `#` shelf (solid) · `S` start · `X` exit · `c` checkpoint · `b` slip bucket ·
`h` hot shelf · `g` glaze pool · `w` wheel · `K` kiln mouth (finale). Spawns: `o` slump · `d` bisque ·
`r` rib (its facing is in the room's `ribs` list) · `D` Dame Dish · `V` Vera Vase · `A` Inspector Ash ·
`W` Kiln Warden.

## Length

The brief asks for 30–45 minutes of content, and this build does not reach it. The good bot clears all sixteen rooms in about 110 game-seconds in total (the `goodTime` column of `npm run balance`: its average time to clear, with no dialogue). A first human playthrough is estimated at 15–20 minutes, with dialogue, retries and the finale. Nobody has timed one yet, and the arcade card says 15–20 for that reason. Length is the known gap against the brief; the first playtest should judge it.

## Difficulty targets (measured by `npm run balance`)

The brief asks for a measurable target. Bots in `src/logic/bots.js` play every room through the same
`sim.step()` the game uses, with a seeded RNG. Run `node scripts/balance.mjs 64` for 64 seeds per room.

| Bot | What it does | Target |
|---|---|---|
| **Naive** | walks toward the nearest soft or dry thing; squishes whatever is in reach; never dodges, never throws | **loses ≥ 60%** of rooms on shelves 2–4, and **≥ 80%** of boss rooms |
| **Good** | reads telegraphs; dodges sweeps and shots; throws slip at dry targets from a cell with a clear line; squishes while wet; avoids hot tiles | **wins ≥ 90%** of rooms |
| **Good, 0.6 s reaction** | the same policy, seeing the world 0.6 s late, normal mode | **wins ≥ 85%** of rooms |
| **Good, 0.6 s reaction, assist** | the same policy, 0.6 s late, with the Damp cloth on | **wins ≥ 85%** of rooms (the reflex-free rule: assist removes the reflex requirement) |
| **Assist naive** | the naive bot with the Damp cloth on | **wins ≥ 95%** of rooms |

Measured at 64 seeds per room (`node scripts/balance.mjs 64`, re-run on the build that ships): naive loses 77.8%
of shelves 2–4 (non-boss rooms) and 95.8% of boss rooms; good wins 99.7%; good at 0.6 s wins 91.3% in normal
mode and 100% with assist; assist naive wins 98.7%. Two honest notes. The naive bot wins two of the three run
rooms (2-3 and 4-3) and loses 3-3, and it loses all six clear rooms on shelves 2–4. And in normal mode the Vera
Vase is the room a 0.6 s reaction bot finds hardest (about 5%); with assist it wins 100%.

Every room has a stored reference solution, which is the good bot's move list. The solution must replay to
a win from the room's start. The verifier checks it.

## Assist: Damp cloth

Keep the clay damp, and it is forgiving. Assist mode gives five lumps; i-frames 1.2 s; dodge i-frames 0.6 s and
cooldown 0.5 s; slip charges regenerate every 3.5 s; wet windows last 4.0 s; telegraphs are longer (slump and
bisque 1.5 s, rib 1.65 s, Dish 1.5 s, Vase 1.8 s, Ash 1.8 s, Warden 1.5 s); slip auto-aims at the nearest dry
target within 60°. Bosses are auto-wet for 3.0 s every 7 s, the first window opening at the start of the fight,
and a wet boss stays wet for its whole window. Assist can be switched on or off at any time. It does not change
the rooms, only the numbers above.

## Hints (3 tiers, no softlocks)

Tap the **?** button. Tier 1 names the threat in plain words ("the Rib bends before it sweeps"). Tier 2 draws
the route and the throw line, as dots. Tier 3 names the next move the good bot would make, computed live from the
current state. Every room can be reset at any time with the **Restart room** button (pause menu), so there is
no softlock.

## Ending (finger-sculpt)

After the Kiln Warden, the kiln door stands open. Wedge is set on the last hot shelf. Cone Six bends in a
countdown of 25 s. During it, the player drags on Wedge to sculpt. Each drag pulls out a form at the touch
point: arms first, then a mouth, then a second thumbprint. When the countdown ends, the door closes on
whatever Wedge has become. **There is no fail state:** the ending plays either way, with fewer forms if the
player is slow.

## Art direction (claymation)

See [`adr/0002-claymation-look.md`](adr/0002-claymation-look.md). Summary: fingerprinted matte clay with a
procedural bump, seams at joins, stop-motion poses animated on twos (12 steps per second), no post-processing,
no float targets, and a shader that clamps every output.

Palette: studio walls tenmoku brown `#3a2c25`; benches raw wood `#6b4f3a`; Wedge greenware `#f1e4cc` with a
blush `#e7b49a` (the highest-luminance object in every scene); bisque bone `#e6dccb`; slumps grey-green
`#a9b59a`; ribs pale wood `#c9a06a`; celadon glaze `#6fb3a2`; hot shelves `#ff7a3d`; kiln mouth `#1b1310`
with an ember `#ff9a4a`.

## Music and sound

See [`adr/0004-audio-and-sound-twins.md`](adr/0004-audio-and-sound-twins.md). A 7/8 wedging groove (2+2+3),
tuned tonks from tapped pottery, a low wheel-motor drone, and a per-shelf pentatonic scale. Every sound has a
visual twin, and the game is fully playable with sound off.

## Settings, progress and captions

- **Settings** (saved on the device): Damp cloth, Sound, Left hand, Reduce motion, Captions, Graphics.
  - *Reduce motion* stops the idle sway and the pulses. The telegraph signals keep their shapes, so no warning is lost.
  - *Captions* sets the caption size: standard, large (1.2×) or largest (1.45×).
  - *Graphics* is **Auto** (the default), **Soft** or **Sharp**. It changes the pixel ratio and nothing else.
- **Progress** is saved when each room starts: the room, and the story beats already shown. **Continue** on the
  title resumes it. **New run** starts over and clears it, and finishing the credits clears it too.
- **Sound off** makes no audio context at all. Every cue still has its visual twin.

## Quality budgets

- **One look on every device.** There are no shadow-map tiers. Every figure has a soft blob shadow, and the clay
  looks the same at every graphics setting (ADR 0002, as amended).
- **Graphics** changes the pixel ratio only: Soft is 1, Sharp is the device's ratio up to 3, Auto is up to 2.
- **Governor** (Auto only, `src/render/governor.js`, unit-tested). When the averaged frame time stays slower than
  50 fps for 2 s, the pixel ratio steps down by 0.25, but not below 1. When it stays faster than 58 fps for 4 s, it
  steps back up. The first 2 s after each room builds are ignored.
- **First playable frame** under 5 s. Measured unthrottled in the e2e suite: 408–477 ms across the runs. The 4G-throttled
  run is not done yet.
- **Payload** ~0.6 MB: 620 KB of JavaScript (165 KB gzipped), 7 KB of CSS, 6 KB of HTML.
- **Frame rate** target: 60 fps on a mid-range phone. Not measured on hardware. The suite reports software-GL frame
  rates only (28–37 fps here), so it does not judge them.
