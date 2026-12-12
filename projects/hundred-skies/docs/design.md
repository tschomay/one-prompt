# A Hundred Skies: design

The numbers live in [`src/logic/config.js`](../src/logic/config.js) and the skies in
[`src/logic/stages.js`](../src/logic/stages.js). The per-sky difficulty knob is in
[`src/logic/tune.js`](../src/logic/tune.js); it is *searched*, not hand-set. Why the game is a shooter, and was a kite
game first, is in [ADR 0002](adr/0002-shooter-rework.md).

## The loop (what you do, second to second)

1. **Drag.** The *Kettle* copies your thumb's motion 1:1 from wherever it lands, at up to 640 units/s. Lift your thumb
   and it stays put.
2. **The gun fires itself.**
   - It shoots every 0.15 s at the nearest machine, leading its target. Machines far below the ship count as further
     away, so the gun prefers what is ahead.
   - Bolts fly at 720 units/s.
   - Only the 3.6-unit glowing core at the ship's middle can be hit.
3. **Hold still for steam.** After 0.22 s without steering, the boiler charges (once it is stoked: see the check below). A ring at the burst radius fills like a
   gauge.
   - After 1.8 s it whistles: every bullet within 84 units becomes a puff of steam, and machines in range take 8 damage.
   - Moving drains the gauge 1.6 times as fast as it fills.
4. **Cogs.** Wrecks drop gold cogs (a boss drops twelve).
   - Cogs sink slowly, fly to the ship from within 58 units, and rust away after 14 s.
   - 10 + 5 × level cogs give a level.
5. **Fittings.** A level stops the sky and shows three different cards, weighted toward guns early. "Surprise me" takes
   the skilled bot's pick. A tap in the first 0.35 s after the cards appear is ignored, so a stray tap from the drag
   cannot pick.

   | Fitting | Ranks | Each rank |
   |---|---|---|
   | Twin Barrels | 4 | +1 barrel in the volley (0.13 rad apart) |
   | Gear Train | 5 | fire interval × 0.87 |
   | Heavy Shot | 3 | +50% bolt damage |
   | Drill Bolts | 3 | bolts pass through one more machine |
   | Orbiting Cogs | 4 | +1 cog circling at 28 units; it bites machines (2× damage, 0.4 s cooldown) and pops bullets |
   | Big Boiler | 4 | charge −0.22 s (to 0.8 s at least), radius +14, burst damage +35% |
   | Lodestone | 3 | cogs come from 34 units further |
   | Hull Plate | 3 | +1 plate, and repairs one |
6. **Clearing a sky.** A sky clears when its waves are done and every machine that must be destroyed is gone (wrecked, or
   flown off). Settlers fly off after their time is up, so a sky always ends.
7. **Stars:**
   - one for clearing the sky;
   - one for losing at most one plate;
   - one for shooting down 75% of the fleet.

A hit costs a plate. The Kettle has 4 plates, plus Hull Plate fittings and assist plates. A hit gives 2 s of grace and
blows away every bullet within 95 units. A freshly thrown bullet is harmless for its first 0.2 s, so nothing can be fired
point-blank.

## The build lasts an act

Each act starts with an empty kit and **one free fitting per act already flown**: act 1 has none and act 10 has nine.
They come as cards before the first wave ("Pim packed a spare part").

- The kit carries from sky to sky inside the act.
- The save keeps the kit you brought into each sky, so a retry, or a replay from the map, starts from that kit.
- Clearing an act's boss ends the act's kit.

This is what makes a hundred skies tunable: a sky's state is (sky, kit), and the bots fly the same chains a player does.

## Controls, one-handed

- A relative drag anywhere on the canvas, including over the HUD chips.
- Pause is the only button in play: 56 px, in the top corner on the dominant side (Settings → Hand). The game pauses on
  tab hide or blur, and gives a 1.2 s breath on resume and after a card pick.
- Drag speed is 1×, 1¼× (the default) or 1½×.
- Every menu button is at least 56 px tall and sits in the lower half. Fitting cards are at least 64 px tall, stacked
  above a "Surprise me" button.

## The hundred skies

Ten acts of ten skies. The slots in each act are:

| Slot | What it is |
|---|---|
| 1, 2 | Introduce the act's two new kinds, each alone |
| 3 | Pairs them |
| 4 | Adds the last act's kinds |
| 5 | Mid-boss |
| 6 | Twists the pair |
| 7 | Mixes in every earlier act |
| 8 | A gauntlet |
| 9 | Everything |
| 10 | The act boss |

The skies are generated deterministically from the sky id:

- **Waves:** 18–22 per sky, at least 4 s apart.
- **Base pressure:** rises across an act and by 4.5% per act.
- **Machine toughness:** HP = knots × 6 × (1 + 0.38 · act) × (1 + 0.09 · (slot − 1)). Bosses get ×2.6 on top, and
  mid-bosses ×2.0.

| Act | New kinds | Mid-boss (n5) | Boss (n0) |
|---|---|---|---|
| 1 Rooftops at Dawn | Spinner (rings), Kettle-Imp (aimed bursts) | The Brass Cockerel | The Signal Line |
| 2 The Brass Bazaar | Rotor (fans), Blimplet (pops into a ring) | The Furnace Balloon | The Great Wheel |
| 3 The Cloud Docks | Smog (rain curtains), Moth (falling, curving) | The Sounding Balloon | The Cloud Foundry |
| 4 The Frost Works | Frost Boiler (**bouncing** hail), Spike (drops at the ship) | The Frost Governor | The Ice Matron |
| 5 Thunderheads | Coil (**beams** with a dashed warning), Lens (spirals) | The Tesla Ball | The Thunder Twins |
| 6 The Night Carnival | Pinwheel Engine (spinning sparks), Rocket (**splits** into a ring) | The Grand Pinwheel | The Mortar Barge |
| 7 The Corsair Fleet | Corsair Skiff, Crate Lifter (**grappling cables**, sharp near their owner) | The Sky Train | Captain Razorline |
| 8 The Jet Stream | Horn, Jet Dart (**wind** pushes the ship) | The Albatross | The Steam Serpent |
| 9 The Aurora Array | Lantern (**homing** motes), Organ (sweeping light) | The Comet Furnace | The Aurora Organ |
| 10 The Monsoon Engine | Storm Boiler, corsairs return | The Grey Squadron | The Monsoon Engine (four phases, every act's patterns) |

Bosses have 1–3 phase changes. Each change turns every bullet to steam and gives the ship a breath. Sky 101 is the
ending: the mooring mast rises on the festival hill, and a steam burst within 70 units of it ties the Kettle up.

## Difficulty is a number

[`src/logic/bots.js`](../src/logic/bots.js) has policies that play the real sim:

| Bot | What it is |
|---|---|
| **skilled** | Decides every 3 frames. It predicts every bullet's real path and every beam's endpoints, and scores "go to a point and hold" over 16 directions × 3 distances against 15 sample times. It sits about 240 units below its target, preferring bosses, detours for nearby cogs, and holds still to vent when six or more bullets are inside the burst radius. It picks fittings by a fixed priority (the same list as "Surprise me"), taking Hull Plate when hurt. |
| **human** | The same planner, made sloppy. It decides every 5–8 frames with an 80 ms reaction delay, keeps a 10-unit margin, has 25% steering noise, misses 4% of threats and blunders 0.4% of the time. It never vents on purpose, and picks half its cards at random. |
| **still** | Never moves; the guns and steam still work. |
| **wander** | Random targets, held for 0.5–1.5 s. |
| **kind** | The human bot with Kind Wind on. |

**The target curve.** The human bot's first-try win rate should fall from about 97% (act 1's intro skies) to about 45%
(the Monsoon Engine). The formula is 0.93 − 0.045 × act, with +0.04 on intro skies, −0.04 on the "everything" sky,
−0.04 on mid-bosses and −0.08 on bosses ([`scripts/targets.mjs`](../scripts/targets.mjs)).

**The search.** [`scripts/tune-stages.mjs`](../scripts/tune-stages.mjs) tunes each act as **chains**:

- 16 seeds per act. Each seed starts the act with its free fittings and flies sky after sky with the human bot.
- A seed retries a lost sky from the same kit, as a player would. If it can't clear the sky in 6 tries, the skilled bot
  finishes it, so the chain goes on.
- At each sky, the search bisects one knob `g` on a log scale in [0.15, 6] until the human bot's first-try win rate is
  within ±5 points of the target.
- Up to `g` = 2 the knob scales bullet pressure only: counts × (0.3 + 0.7p), speeds × (0.72 + 0.28p), fire rates ×
  (0.5 + 0.5p).
- Past 2 it also makes the fleet tougher (HP × (g/2)^1.2). With a strong kit, a calm sky's machines are wrecked before
  they can fire, so pressure alone stops mattering. HP alone did not work either: settlers fly off on a timer, so more
  HP mostly meant more escapes.

**The check.** [`scripts/verify-balance.mjs`](../scripts/verify-balance.mjs) flies the same kind of chains on seeds the
tuner never saw: skilled ×6, human ×16, kind ×8. The still and wander bots fly each sky with the kit the skilled bot's
chain brought there, which is the strongest kit and so the strictest test. It fails on any of:

- the skilled bot below 75 % on any sky, or below 90 % on average;
- the human bot below 25 % on any sky, an act's human mean more than 12 points off its target, or act 1 not at least 15
  points easier than act 10;
- Kind Wind below 50 % on any sky, or less than 15 points above the human mean;
- the still or wander bot above 25 % on any sky from sky 3 on (one exception, by hand: sky 12, where random flight with
  the strongest kit clears the Blimplet's intro about two times in three; the target there is 93 %).

Two rules came out of this check rather than out of the design:
- **A burst cools the boiler.** After a whistle, the Kettle has to fly 60 units to stoke it again. Without that, a parked
  ship with a Big Boiler vented every 0.8 s, which made a permanent shield. A faint arc shows the stoking.
- **A parked Kettle gives itself away.** After 4 s of total stillness, every gunner on screen sends an aimed shot every
  0.9 s, with a caption the first time. In active play it never fires: the human bot's win rate is 80.2 % with the rule on
  or off (two acts, 6 chains each). A ship parked at the bottom with a strong kit had been winning nine skies, because most
  patterns don't reach the bottom edge.

Boss HP is fitted per boss (`BOSS_FIT` in `stages.js`) before the search, so that the skilled bot's fight, with the kit a
chain brings, lasts about 150 s (90 s for a mid-boss). Without it, late bosses ran 5–7 minutes, and the Aurora Organ timed
out at 400 s even with its bullets turned down.

**Measured on the shipped tune** (`node scripts/verify-balance.mjs`, unseen seeds, 1,749 s on 4 threads):

| | Result |
|---|---|
| Skilled bot | 100 % on every sky |
| Human bot, act means vs targets | 89/92 · 86/88 · 77/83 · 68/79 · 64/74 · 78/70 · 72/65 · 54/61 · 60/56 · 63/52 (all within 12 points) |
| Human bot, hardest single skies | 38 % (skies 38, 42 and the Monsoon Engine), on 16 seeds |
| Still / wander bots | 0 % on every sky from 3 on, except wander on sky 12 (above) |
| Kind Wind | human mean 71 % → 97 %; lowest sky 50 % (sky 86) |

## Length

One sloppy-bot attempt at each of the 100 skies is **221 minutes** of play. An average sky takes 2 min 13 s, and a boss
fight takes 1½–5 min. With the measured first-try win rates (mean 71 %) and the shorter length of a lost try, a full run is
about **4–6 hours**, which is roughly ten times *Fathom*'s 30–45 minutes.

## Determinism and what is tested

`src/logic/` is pure: a 60 Hz fixed step, a seeded RNG, no DOM, and bullets in typed arrays (at most 2,400). Skies are
generated from their id, and fittings are picked deterministically from the sim's RNG.

The unit tests cover:

- generation of all 100 skies;
- determinism with fittings;
- bullet arming;
- the core versus the envelope;
- auto-fire, kills and cogs;
- level-up cards pausing the sky;
- what fittings change;
- free fittings and kits carrying on;
- steam charge, drain and burst;
- grappling cables;
- Kind Wind;
- every kind and boss for 20 s without NaN;
- the skilled bot clearing a boss, and stars;
- the still bot failing;
- the mooring ending.

The story lint fights every boss to count its phases. The e2e suite drives the real page with real touches and taps (see
`docs/testing.md`).
