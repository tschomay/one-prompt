# A Hundred Skies: design

The numbers live in [`src/logic/config.js`](../src/logic/config.js); the skies in
[`src/logic/stages.js`](../src/logic/stages.js); the per-sky pressure in [`src/logic/tune.js`](../src/logic/tune.js), which
is *searched*, not hand-set.

## The loop (what you do, second to second)

1. **Drag.** Tatter copies your thumb's motion 1:1 from wherever it lands (up to 640 units/s). Lift and it stays put.
2. **Fly near things.** Only the 3.6-unit gold knot at the kite's centre can be hit. Bullets passing within 20 units are
   **grazes**, and each adds 6 units of tail (up to +180, decaying 9/s).
3. **Close a loop.** The tail is the path you just flew (460 units, +12 per boss ribbon). When it crosses itself around at
   least 1,400 square units (a circle of radius ≈ 21), the loop **ties off**:
   - every bullet inside becomes confetti and counts as **caught**;
   - every catcher with a weak point inside takes **knots** (1, or 2 or 3 if the loop caught 14 or 28 bullets);
   - a kite **string** enclosed anywhere along its length is cut, and its kite falls (only the first 120 units of a string are sharp).
4. **Clear the sky.** When every catcher is tied off or gone *and* you have caught enough ("catch N to clear", 30% of the
   star quota; a catcher tied off counts as 5), the sky clears. If the waves run out first, the sky sends an encore.
5. **Stars.** One for clearing, one for losing at most one ribbon, one for catching the quota.

Being hit costs a ribbon (4, and 5 from Act 8, when Pim's note brings a spare), gives 2 s of grace and blows away
bullets within 95 units. Freshly thrown bullets are harmless for 0.2 s, so nothing can be fired point-blank.

## Controls, one-handed

- Relative drag anywhere on the canvas, including over the HUD chips. Pause is the only button in play: 56 px, top corner on the
  dominant side (Settings → Hand). The game pauses on tab hide or blur and gives a 1.2 s breath on resume.
- Drag speed 1×, 1¼× (default) or 1½×: how far the kite moves per pixel of thumb.
- Every menu button is ≥ 56 px tall and sits in the lower half; Settings scrolls with Done pinned at the bottom.

## The hundred skies

Ten acts of ten skies. Slots 1–2 introduce the act's two new kinds alone, 3 pairs them, 4 adds the last act's kinds, 5 is a
mid-boss, 6 twists the pair, 7 mixes in every earlier act, 8 is a gauntlet, 9 is everything, and 10 is the act boss. Waves:
12–17 per sky, generated deterministically from the sky id. Base pressure rises from 0.78 to 1.26 across an act and by 4.5%
per act, and is then scaled by the searched per-sky multiplier.

| Act | Sky | New kinds (what they teach) | Mid-boss (n5) | Boss (n0) |
|---|---|---|---|---|
| 1 Rooftops at Dawn | 1–10 | pinwheel (rings), puff (aimed bursts) | Old Weathervane | The Washing Line |
| 2 The Market Awnings | 11–20 | umbrella (fans), balloon (pops into a ring) | The Hot-Air Balloon | The Ferris Wheel |
| 3 Cumulus | 21–30 | cloudlet (rain curtains), leaf (falling, curving) | The Weather Balloon | Cumulo |
| 4 The Hail Belt | 31–40 | hailcloud (**bouncing** hail), icicle (drops at the kite) | The Six-Sided Snowflake | The Hailwife |
| 5 Thunderheads | 41–50 | rod (**beams** with a dashed warning), storm eye (spirals) | Ball Lightning | The Thunderhead Twins |
| 6 The Night Festival | 51–60 | catwheel (spinning sparks), rocket (**splits** into a ring) | The Catherine Wheel | The Grand Finale |
| 7 The Kite War | 61–70 | rival kite, box kite (**sharp strings**: loop the plain part to cut) | The Hundred-Leg Kite | Razorline |
| 8 The Jet Stream | 71–80 | windsock, contrail (**wind** pushes the kite) | The Glider | The Long Wind |
| 9 Aurora | 81–90 | wisp (**homing** motes), curtain (sweeping light) | The Falling Star | The Aurora |
| 10 The Monsoon | 91–100 | storm cell, rival kites return | The Grey Kites | The Monsoon (four phases, every act's patterns) |

Bosses have 1–3 phase changes. Each change turns every bullet to confetti and gives the kite a breath. Weak points move:
the Hundred-Leg Kite and the Long Wind are loops around their heads *or* their marked segments; Razorline and the Grey Kites
take knots when their strings are cut. Sky 101 is the ending: Pim's string rises from the hill, and looping its end ties on.

## Difficulty is a number

[`src/logic/bots.js`](../src/logic/bots.js) has policies that play the real sim:

| Bot | What it is |
|---|---|
| **skilled** | Decides every 3 frames. Predicts every bullet's real path (turn, acceleration, gravity, homing) and every beam's endpoints; scores "go to a point and hold" over 16 directions × 3 distances against 15 sample times; orbits the nearest weak point to tie loops; targets strings first. |
| **human** | The same planner, made sloppy: decides every 5–8 frames, with an 80 ms reaction delay (it plans from where the kite will be when the decision lands), a 10-unit safety margin, 25% steering noise, a 4% chance per decision of ignoring a threat, and a 0.4% chance of a blunder. |
| **still** | Never moves. |
| **wander** | Random targets in the lower half, held for 0.5–1.5 s. |
| **kind** | The human bot with Kind Wind on. |

**The target curve.** The human bot's first-try win rate should fall from about 97% (Act 1 intro skies) to about 45%
(the Monsoon): 0.93 − 0.045 × act, +0.04 on intro skies, −0.04 on the "everything" sky, −0.04 on mid-bosses, −0.08 on
bosses ([`scripts/targets.mjs`](../scripts/targets.mjs)).

**The search.** [`scripts/tune-stages.mjs`](../scripts/tune-stages.mjs) searches each sky's pressure multiplier in
[0.15, 2.0] by bisection on a log scale (≤ 7 evaluations × 8 seeds) until the human bot lands within ±7 points of the target.
Pressure maps to bullet counts (0.3 + 0.7p), speeds (0.72 + 0.28p) and fire rates (0.5 + 0.5p). Where the floor or the
ceiling was not enough, the content was changed instead (see below).

**The check.** [`scripts/verify-balance.mjs`](../scripts/verify-balance.mjs) plays every sky on seeds the tuner never saw
(skilled ×6, human ×16, still ×4, wander ×4, kind ×8) and fails on any of:

| Target | Measured on the shipped build |
|---|---|
| skilled ≥ 75% on every sky, mean ≥ 90% | 100% on every sky (6 seeds each) |
| human ≥ 25% on every sky (winnable by a sloppy thumb) | lowest 31% (skies 80, 91, 93, 99); 16 seeds each |
| human act means within ±12 points of the target means; act 1 ≥ act 10 + 15 points | act means 90, 91, 83, 81, 84, 63, 73, 66, 65, 55% against targets 92, 88, 83, 79, 74, 70, 65, 61, 56, 52%; act 5 is the easiest relative to its target (+10) |
| still and wander ≤ 25% on every sky from sky 3 | 0% on every sky for both |
| human + Kind Wind ≥ 50% on every sky; mean ≥ human mean + 15 | lowest 75%; mean 75% → 100% |

Sky 29 and sky 30 (Cumulo) were set by hand after the last full run: the tuner's 8 seeds were lucky on 29, which measured
19% on fresh seeds; both now measure 63% and 69% against targets of 80% and 76%.

**What the measurements changed.** The first full check found that skies with only fly-through enemies, or with catchers that
drift off after 22 s, could be cleared by dodging alone (the still bot won seven of them). That is why a sky now needs a catch
to clear. Other changes made from the numbers:
- the Long Wind was unwinnable for the human bot at any pressure: it moved too fast to orbit, so it was slowed by 40% and its HP cut;
- the Washing Line's HP and rain were cut;
- catwheels were slowed and thinned;
- rockets got a 0.8 s warning before launch;
- Act 8 onward gained a fifth ribbon;
- icicles got clouds to catch in their intro sky.

**Assist.** *Kind Wind*: density 62%, +2 ribbons, knot radius ×0.8, and a nudge that steers the kite away from bullets about
to hit. The world keeps its speed. **Help tiers (no softlocks):** a tip after every loss, chosen from what hurt most; after
two losses on a sky, a one-tap offer to turn on Kind Wind; after four, *Pim's tailwind* (+2 ribbons and +60 tail for that
sky). "Try again" never moves when the offers appear.

## Length

Measured, not guessed: one human-bot attempt at each of the hundred skies takes 158 minutes of play. Add sky
cards, results, Pim's notes and the boss lines (≈ 15 s a sky, 25 min), and retries at the measured loss rate (≈ 1/0.7
attempts a sky on average). That gives **≈ 3 h for a clean run and 5–7 h with retries and stars**. *Fathom* is 30–45 min,
so this is roughly ten times as long.

## Determinism and what is tested

`src/logic/` is pure: a 60 Hz fixed step, seeded RNG, no DOM, bullets in typed arrays (≤ 2,400). Skies are generated from
their id. Unit tests cover:
- generation of all 100 skies;
- determinism;
- loops (catching, minimum area, knots);
- grazes and hits;
- bullet arming;
- string cutting;
- Kind Wind;
- the Act 8 ribbon;
- every kind and boss for 20 s without NaN;
- the skilled bot clearing a boss;
- the still bot failing.

The story lint fights every boss to count its phases. The e2e suite drives the real page with real touches (see
`docs/testing.md`).
