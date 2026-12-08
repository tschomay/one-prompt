# Fathom: design

Plink, a glowfish the size of a thumb, dives twelve depths to relight the Hearth. **Drag anywhere to swim; your
light fires on its own; lift your thumb and Plink gathers a calming *soothe*.** The player thinks about one thing:
where to be.

## The loop (what you do, second to second)

| You | Plink / the game |
|---|---|
| Hold + drag anywhere | Swims that way (a floating stick; the first touch is the origin). Release = glide to a stop. |
| (nothing) | Fires a fan of glow bolts at the nearest enemy, automatically. |
| Hold still / lift the thumb ≥ 0.22 s | A ring fills (2.0 s). When full: **soothe**, a pulse that shoves and calms everything near, cracks glass, deletes enemy glow-balls. Swimming drains the ring; getting hit empties it. |
| Collect motes (they drift to you) | XP. A full bar pauses the game and offers **three icon cards** (or *Surprise me*). The build lasts the whole dive. |
| Survive the timer / beat the boss / light three embers | The current carries Plink one depth down. |

There is no fail state: *Plink dims* restarts the depth from its saved build, with a tip, and after repeated deaths an
offer of Calm Seas and then a free head start.

## Controls, one-handed

- Drag anywhere on the screen. No buttons while playing except **Pause**, which sits at the top corner on the
  dominant side (Settings → Hand mirrors it) and is 56 px. The game auto-pauses if the tab loses focus.
- Upgrade cards and every menu button sit in the lower two thirds, stacked, thumb-sized (≥ 56 px).
- No multi-touch, no gestures beyond one finger.

## Enemies (each introduced alone, twisted, then combined)

| Enemy | First seen | Behaviour | Answer |
|---|---|---|---|
| **Drifter** | D1 | homes in slowly, wobbling | swim in circles; bolts |
| **Darter** | D2 | approaches, **flashes white and freezes (0.95 s)**, then dashes in the line it locked | step sideways |
| **Spitter** | D3 | keeps its distance, fires one slow glow-ball every ~2.7 s | curve around it; soothe deletes the ball |
| **Mama Bloom** (boss) | D4 | drifts at you, spawns two drifters every 4.6 s; under half health also rings out 8 glow-balls | keep moving, clear babies, fire |
| **Glasshell** | D5 | glass shell: bolts clink off (it cracks after 5), sparks and soothe break it at once | soothe, sparks, or keep firing |
| **Fry** | D6 | tiny, fast swarms in waves and rings | fan, pierce, sparks |
| **Bloomer** + **Undertow** | D7 | big, splits in three when it dies; a sideways current pushes Plink and the swarm | don't get pinned against the wall |
| **The Choir** (boss) | D8 | three singers orbit the room firing fans of glow (five when hurt) | weave; break all three |
| **Urchin** | D9 | never moves; solid | don't touch |
| everything | D10–11 | the full roster, surges, currents | |
| **The Hearth** (finale) | D12 | three cold embers. **Stand beside one and hold still** to light it. Dark bands *sweep* the room (2 s telegraph) | the verb you learned in D3 |

## Upgrades (9; picked three at a time)

Fan (+1 bolt, ×4), Quickfire (fire rate, ×5), Bright Bolt (damage, ×3), Pierce (×3), Sparks (orbiting, ×4), Swift Fins
(×4), Magnet (×3), Glow (+1 max and heal, ×3), Soothe (faster, wider, calms longer, ×4; unlocks at depth 3).
*Surprise me* uses the same priority list the skilled bot uses (offence first, Soothe early, Glow when hurt).

## Difficulty is a number

Real-time action cannot be solved, but it can be *played*: [`src/logic/bots.js`](../src/logic/bots.js) has five
policies that play the real sim, and [`scripts/verify-balance.mjs`](../scripts/verify-balance.mjs) enforces the
targets below. The per-depth enemy HP (`hpMult`) and boss pressure knobs were *searched*
([`scripts/tune-depths.mjs`](../scripts/tune-depths.mjs)), a coordinate descent that moves each depth's knob until the
sloppy bot's first-try clear rate lands on a target curve (1, 1, .95, .85, .80, .75, .75, .65, .65, .60, .60, .55). Player
damage grows ~58× across the dive (2.5 → 145 nominal DPS), so HP had to grow ~10× with it.

| Bot | What it is | Target (first try, Assist off) | Measured (32 dives) |
|---|---|---|---|
| **kiter** | skilled: perfect information, potential-field dodging, soothes on purpose, picks like *Surprise me* | every depth ≥ 85%; ≥ 90% of dives finish | 88–100%; 31/32 finish |
| **human** | sloppy: decides every 0.25–0.4 s, ±25° of noise, 13% blunders toward the nearest enemy, half-random picks | depths 1–2 ≥ 90%; others ≥ 40%; finale ≥ 30%; mean over 3–12 in 55–85%; ≥ 4 depths under 85%; ≥ 60% finish | 100/100 then 50–91% (mean 71%); 22/32 finish |
| **still** | never moves | ≤ 25% from depth 3 on | 0% |
| **chase** | swims at the nearest enemy | ≤ 25% from depth 3 on | 0% |
| **wander** | random walk, sometimes pauses | ≤ 35% from depth 3 on | 0–8% |
| **human + Relaxed** | | ≥ 70% every depth | 77–100% (64 seeds; use ≥ 48 seeds for assist rows, 32 is within noise of the line) |
| **human + Chill** | | ≥ 85% every depth (finale ≥ 70%) | 88–100% |

Depths 1–2 are the tutorial: standing still survives them (the sim says so), by design.

**Assist.** *Relaxed* runs the enemy world at 74% time (spawn clock, speed, telegraphs, glow-ball flight), gives +2 Glow,
a 20% faster soothe and a bigger mote magnet; *Chill* runs it at 58%, +4 Glow, soothe ×0.65. **Plink always swims at full
speed.** Nothing is removed from the game.

**Help tiers (no softlocks).** (1) Every death shows a one-line tip chosen from what hurt Plink most. (2) After two deaths
on a depth: an offer to turn on Calm Seas (Relaxed) with one tap. (3) After four: *Take the boost* — one more bolt, two
more Glow, quicker soothe, for this depth only.

## Length

Twelve depths of 60–110 s (bosses ~60 s, finale ~2 min), plus ~25 upgrade picks and captions: **~20 min for a clean run, 30–45
with retries and the picks you actually read**.

## Determinism and what is tested

`src/logic/` is pure: 30 Hz fixed step, seeded RNG, no DOM. The renderer interpolates. Unit tests
(`tests/unit/`) cover determinism, depth data, stillness/pulse rules, glass shells, level-up pause, assist (enemy time, not
Plink), contact and i-frames, swept bolts (no tunnelling), the Hearth and the bosses. The e2e suite drives the real page with
the same bot, turned into touch drags (see `docs/testing.md`).
