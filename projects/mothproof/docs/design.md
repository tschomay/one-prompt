# Design — rules, content and measured balance

## Fantasy and loop
You are **Tuppence**, a night mender mouse. A **night** is one board (6×8 patches of cloth) with 3–4 **waves**.
Each wave has two beats: **plan** (build, sell, upgrade, ask for a hint, undo) then **Night falls** (the wave plays
itself; 1×/2×/4×/8× dial; nothing to tap). Plan → watch → dawn income → plan again. No reflexes anywhere.

## The rules (one pure module: `src/logic/sim.js`, 10 ticks/second, no RNG)
- **Defenders are walls.** Ground enemies take the shortest road from their door to the Good Quilt through free
  patches. Anything you build blocks that patch, so building *is* routing. You can never wall the road shut
  (the build is refused: "they need a way in"). Flyers ignore roads and fly straight to the Quilt.
- **Seams.** Each orthogonally adjacent defender adds +15% power (max +45%). Buttons count. Clusters are strong
  but block the road and share one dusting.
- **Thread** is the currency. Income: wave reward + 2 × level per Spool at dawn. **Selling refunds 100%** (so a
  plan is never a trap; Gus: "that's not a refund, that's tidying").
- **Upgrades** to level 3 multiply power ×1.5/×2.1 (+10% rate, +0.15 range per level).
- **Lives:** a bite costs 1–6 quilt health ("holes"). 0 = the night fails: re-plan this wave (snapshot) or restart.
  Stars: ≤1 hole lost = 3★, ≤50% = 2★, else 1★.

| Tool | Cost | What it does | Introduced |
|---|---|---|---|
| Pincushion | 3 | 4 dmg × 1.4/s, range 1.75, hits ground and air | Night 1 |
| Button | 1 | blocks a patch (shapes the road), seam partner | Night 2 |
| Spool | 4 | +2 thread/level after each wave | Night 3 |
| Lavender | 5 | pulse every 1.6 s, 2 dmg (×2.5 vs flyers) to everything within 2.15 | Night 4 |
| Shears | 7 | 15 dmg × 0.55/s, range 3.4, ignores armour | Night 7 |
| Thimble | 5 | bell slows everything within 2.05 by 50% | Night 9 |

| Enemy | HP | Speed | Notes | First night |
|---|---|---|---|---|
| Grub | 27 | 0.75 | walks the road | 1 |
| Moth | 15 | 1.25 | flies straight | 4 |
| Carpet beetle | 84 | 0.5 | armour 2: pins deal 2, shears pierce | 7 |
| Cocoon | 66 | 0.55 | splits into 2 grubs on death | 9 |
| Dusty moth | 21 | 1.0 | on death switches off defenders within 1.7 for 4 s | 10 |
| Duchess Cinereal | 570 | 0.34 | slow flying boss; calls a moth every 5 s; "tuckered" (not killed) at 0 HP | 12 |

HP is multiplied by each night's tuned `hpMult` (invisible to the player; see below).

## The twist ladder (core verb: build walls that shoot)
1. **Ch1** build defenders beside the road; seams. 2. **Buttons**: pure routing. 3. **Spools**: spend now or earn later.
4. **Ch2** flyers ignore your maze → Lavender, and the maze matters less; two doors (N5) split your thread.
5. **Ch3** armour makes pins useless → Shears and long-range thinking. 6. **Ch4** cocoons punish late kills; dusty
moths punish tight clusters (the thing seams reward) → spread out. 7. **Ch5** everything at once, then the Duchess,
who isn't beaten with violence: the finale is the player's move (offer the sweaters).

## Difficulty target (measured, enforced in `tests/unit/sim.test.mjs`)
Each night's `hpMult` was bisected (`scripts/tune.mjs`) until a strong layout search (450 hill-climb iterations per
wave over the real sim) *just* wins, then backed off 30% so a thoughtful human can win. Enforced:
- the planner wins every night with ≥ 3 quilt health left (margin);
- random spending wins ≤ 40% of games from Night 3 on;
- "sensible" play (attackers hugging the road, no upgrades, no planning) wins ~50–60% in Chapters 1–2 and ≤ 20%
  from Night 6 (so each new tool is *needed*, not optional).

```
N 1 First Night          planner 10/10 | random 88% | sensible 100%      (tutorial)
N 2 The Long Way Round   planner 10/10 | random 16% | sensible 45%
N 3 Thread Economy       planner 10/10 | random  5% | sensible 55%
N 4 Wings                planner 10/10 | random 18% | sensible 63%
N 5 Two Doors            planner 10/10 | random 21% | sensible 55%
N 6 Draught              planner 10/10 | random  1% | sensible 13%
N 7 Hard Shells          planner 10/10 | random 10% | sensible  0%       (needs Shears)
N 8 Beams and Boxes      planner 10/10 | random  8% | sensible  0%
N 9 Cocoons              planner 10/10 | random  5% | sensible  5%
N10 Dust                 planner 10/10 | random 15% | sensible 18%
N11 Everyone Comes       planner 10/10 | random  3% | sensible  8%
N12 The Duchess          planner 12/12 | random  5% | sensible  1%
```
(Full table: `docs/media/balance.txt`; every night's certified plan: [`solutions.md`](solutions.md).)

## No softlocks
Sell refunds 100%; Undo (40 deep) in the plan phase; "Re-plan this wave" restores the exact pre-wave snapshot;
"Restart the night"; the road can never be walled shut; tier-3 hint plans from the *current* board (selling
whatever is in the way), so any state can reach a winning layout whenever one exists with the thread you have.

## Hints (3 tiers, per wave)
1. A written tip. 2. A second tip + ghost tiles where the planner would build. 3. A drawn plan (ghost defenders) and a
**Sew the plan** button; if even the best plan leaks, it says so and points at Undo/Restart.

## Meta and progression
The Good Quilt hub: 12 patches; each cleared night fills a patch with stars. New tools unlock with the story. The long
arc is the story (see `story.md`) and the Duchess finale; stars are the replay hook.

## Controls (one thumb)
Tap a tool in the bottom tray (armed), tap a patch to build; tap a defender for Upgrade / Sell; ?, Undo and **Night
falls** sit in the thumb zone; handedness mirrors the tray and HUD. Tap priority: a defender's body (a vertical
segment above its patch) beats the patch behind it; otherwise the patch under the finger. Info strip never covers
the board (camera reserves room for it).
