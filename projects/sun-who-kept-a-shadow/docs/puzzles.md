# Puzzles

Every puzzle was designed on paper (ASCII maps + the shade tool), then **verified by a breadth-first
solver** before it was built. This file is generated from `src/content/levels.js` by
`node scripts/puzzle-doc.mjs`, so the solutions below are the solver's own shortest solutions in
player actions (one sun drag, one walk, one tap = one action). `npm run verify:puzzles` re-checks
all of it, including that each chapter's mechanic is *load-bearing* (the puzzle becomes unsolvable
without it) and that no tile on the solution path sits near the 50% shade threshold.

## The rules, exactly

- The sun has seven positions ("hours"): dawn, early morning, late morning, noon, early afternoon,
  late afternoon, dusk. Dragging moves it continuously; the rules are evaluated at each hour.
- A tile is **shade** when at least half of it is shaded (16 rays per tile toward the sun).
  Shade tiles are tinted violet with a glowing rim; that overlay *is* the rule.
- Dot walks (4-way) through connected shade. Tap a tile to walk there.
- **The sun cannot move to an hour that would light Dot.** It stops short with a wobble, Dot
  flinches, and the dial marks that hour with a red ×.
- Seeds sprout when lit (most of the soil in sunlight); ice and snow melt when their top is lit.
  These happen at every hour the sun passes through, and they are permanent (Undo reverses them).
- Ambrose walks only through sunlit tiles, and never in a way that would uncover Dot.
- No softlocks: Undo and Restart are always available, and the third hint tier asks the solver for
  the next step *from your current state* — or tells you it's a dead end and to Undo.

## Map legend

| Char | Meaning |
|---|---|
| `.` | lawn (walkable) |
| `D` | Dot's start · `G` the moon stone (goal) |
| `2` `3` `4` | hedge / hay / rock / wall / standing stone, 1, 1.5 or 2 tiles tall (per chapter) |
| `#` | hedge, 1 tall |
| `U` | parasol (walkable underneath; its shade is a floating disc) |
| `T` | tree |
| `~` | water |
| `s` | seed patch (walkable soil until it sprouts) |
| `I` `i` | ice block (1 tall) · snowdrift (0.4 tall) |
| `A` | Ambrose |
| `g` | Gloria (very tall sunflower) |


---

## Chapter 1 — The Sundial Garden

**Introduce the core mechanic.** Drag the sun; shadows fall away from it, long when it is low and short at noon. Tap shade to walk. The sun can never pass an hour that would light Dot.

### 1-1 · First Light

**Teaches:** Moving the sun moves the shade, and pieces of shade can join into a path.

```
......
U.G...
2.....
2.....
2.....
2D....
......
```

Starts at **dawn**. Shortest solution: **2 actions** (31 reachable states).

1. Drag the sun to **early morning**.
2. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | Shadows slide when the sun moves. Drag slowly and watch the violet tiles change. |
| 2 · insight | Nudge the sun one step to the right. The hedge shadows will join up to the moon stone. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 1-2 · The Long Way Round

**Teaches:** The sun can never shine where Dot stands — so park Dot somewhere that stays shady before a big swing.

```
......
...2..
.G.2..
.2U2..
.2....
.2.D..
.22...
```

Starts at **dawn**. Shortest solution: **3 actions** (66 reachable states).

1. Walk **Dot** to tile (2,3).
2. Drag the sun to **late afternoon**.
3. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | You can't drag the sun across Dot. Is there a spot that stays shady all day long? |
| 2 · insight | The parasol between the two hedges is shady all day. Walk Dot under it, then swing the sun all the way to the afternoon. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 1-3 · High Noon

**Teaches:** Near noon, shadows hide right under things. A parasol's shade slides along as the sun moves.

```
.......
.......
.....2.
.GUUU.D
.....2.
.......
.......
```

Starts at **dawn**. Shortest solution: **6 actions** (23 reachable states).

1. Drag the sun to **early morning**.
2. Walk **Dot** to tile (5,3).
3. Drag the sun to **late morning**.
4. Walk **Dot** to tile (3,3).
5. Drag the sun to **early afternoon**.
6. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | At noon, almost nothing casts a shadow — except things with a roof. |
| 2 · insight | Hop from parasol shade to parasol shade, moving the sun a little each time. The middle parasol is shady for longest. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 1-4 · The Garden Gate

**Teaches:** Combine it: shelter for the swing, then the long evening shadows.

```
......
.33D..
G.33..
..U...
..2...
..2U2T
..2.2.
....2.
```

Starts at **dawn**. Shortest solution: **6 actions** (67 reachable states).

1. Drag the sun to **early morning**.
2. Walk **Dot** to tile (3,5).
3. Drag the sun to **dusk**.
4. Walk **Dot** to tile (1,6).
5. Drag the sun to **late afternoon**.
6. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | The moon stone is far to the left. Which time of day makes shadows stretch left? |
| 2 · insight | Shelter Dot under the parasol between the hedges, push the sun right to evening, then walk along the long shadows — easing the sun back a step at the end. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

---

## Chapter 2 — The Sunflower Patch

**Twist: light makes shade.** Seed patches sprout into sunflowers when sunlight finds them. A sunflower casts shade from its head — some distance away — but it is also a wall where the soil used to be.

### 2-1 · Sprout

**Teaches:** Light can make shade: a sunlit seed sprouts into a sunflower, and sunflowers cast shadows.

```
.......
2.s...G
2......
2D.....
.......
```

Starts at **dawn**. Shortest solution: **3 actions** (41 reachable states).

1. Drag the sun to **late morning**.
2. Drag the sun to **dawn**.
3. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | That seed is hiding in the hay bale's shadow. What would happen if the sun found it? |
| 2 · insight | Raise the sun until the seed sprouts, then bring it back to dawn: the new sunflower's long shadow reaches the moon stone. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 2-2 · Not Yet, Darling

**Teaches:** A sprout is also a wall. Walk past a seed before you grow it.

```
.......
~~~~~~~
2DUs..G
~~~~~~~
.......
```

Starts at **dawn**. Shortest solution: **3 actions** (14 reachable states).

1. Walk **Dot** to tile (4,2).
2. Drag the sun to **early morning**.
3. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | Seeds are just soil until they sprout. Then they're a very large flower standing in your way. |
| 2 · insight | Walk Dot past the seed first, right to the end of the shade. Only then move the sun. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 2-3 · In Her Shadow

**Teaches:** The taller the flower, the farther its head throws shade. Gloria's reaches a long way.

```
......
2.....
2.....
2.s...
2.gD.G
2.....
....2s
```

Starts at **dawn**. Shortest solution: **6 actions** (63 reachable states).

1. Walk **Dot** to tile (1,3).
2. Drag the sun to **late morning**.
3. Drag the sun to **dawn**.
4. Walk **Dot** to tile (4,3).
5. Drag the sun to **early morning**.
6. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | Sunflowers' heads cast shade some distance away. Gloria is very tall. |
| 2 · insight | Let the seed sprout while Dot hides by the hay, cross on the dawn shadows, then raise the sun a step: Gloria's head shades the moon stone. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 2-4 · The Patch Gate

**Teaches:** Two seeds, two stepping stones: grow them while Dot hides, then climb their shadows.

```
..2..G
..2...
.g....
.2.s..
2s....
..2.D.
..2...
```

Starts at **dawn**. Shortest solution: **8 actions** (64 reachable states).

1. Walk **Dot** to tile (3,5).
2. Drag the sun to **late morning**.
3. Drag the sun to **dawn**.
4. Walk **Dot** to tile (4,3).
5. Drag the sun to **early morning**.
6. Walk **Dot** to tile (4,1).
7. Drag the sun to **dawn**.
8. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | Hide Dot low down by the hay bales before you let the sun find the seeds. |
| 2 · insight | Grow both seeds while Dot shelters by the hay, then alternate between dawn and early morning to climb up the right side. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

---

## Chapter 3 — The Frost Hollow

**Twist: light unmakes shade.** Ice melts when the sun can see its top. Melting clears paths and destroys the shade the ice was casting; tall rocks decide *when* each block melts.

### 3-1 · Thaw

**Teaches:** Sunlight melts ice — melting can clear a path.

```
.......
~~~~~~~
4D..i.G
~~~~~~~
.......
```

Starts at **dawn**. Shortest solution: **3 actions** (14 reachable states).

1. Drag the sun to **early morning**.
2. Drag the sun to **dawn**.
3. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | The snowdrift blocks the way. The tall rock keeps it in shade, for now. |
| 2 · insight | Lift the sun a step so the drift melts (Dot is safe by the rock), then bring it back to dawn and walk through. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 3-2 · Cold Comfort

**Teaches:** Ice melts the moment the sun can see its top. Tall rocks hide it; time of day decides when.

```
......
4.....
4.2.2.
......
4..ID.
..4i..
4GI...
```

Starts at **dawn**. Shortest solution: **5 actions** (48 reachable states).

1. Drag the sun to **early morning**.
2. Walk **Dot** to tile (1,4).
3. Drag the sun to **late morning**.
4. Drag the sun to **dawn**.
5. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | The ice in the bottom row is in your way. When does the sun first see the top of it? |
| 2 · insight | Nudge the sun up a step, tuck Dot in beside the rocks on the left, lift the sun until the ice melts, then come back to dawn and walk down. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 3-3 · Lunch

**Teaches:** Different ice melts at different times — the farther from a tall rock, the sooner.

```
......
...2.G
..4...
..442I
4..I.D
......
.4i...
```

Starts at **dawn**. Shortest solution: **6 actions** (36 reachable states).

1. Walk **Dot** to tile (4,4).
2. Drag the sun to **early morning**.
3. Walk **Dot** to tile (1,4).
4. Drag the sun to **late morning**.
5. Drag the sun to **dawn**.
6. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | Before the sun climbs, Dot needs somewhere that stays shady. |
| 2 · insight | Walk Dot into the shelter on the left before you raise the sun; once the ice melts, return to dawn. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 3-4 · The Hollow Stair

**Teaches:** Melt first, then cross noon under a roof.

```
......
G..4.I
.4..i.
.2U4I.
.2.T..
...2D.
...2..
......
```

Starts at **dawn**. Shortest solution: **7 actions** (124 reachable states).

1. Drag the sun to **late morning**.
2. Drag the sun to **dawn**.
3. Walk **Dot** to tile (2,3).
4. Drag the sun to **early afternoon**.
5. Walk **Dot** to tile (2,5).
6. Drag the sun to **dusk**.
7. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | Some ice has to go before Dot can reach the parasol. |
| 2 · insight | Raise the sun to melt the ice, drop it back to dawn and walk Dot to the parasol; then swing to the afternoon in two steps. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

---

## Chapter 4 — The Long Afternoon

**Inversion: light is someone else's road.** Ambrose walks only on sunlit tiles, and his shell casts shade wherever he stands. Tap him, then tap a sunny tile.

### 4-1 · Warm Legs

**Teaches:** Ambrose walks only in sunlight — and his shell casts shade wherever he goes.

```
DA..2.
....22
G....2
......
```

Starts at **late afternoon**. Shortest solution: **6 actions** (350 reachable states).

1. Drag the sun to **dusk**.
2. Walk **Dot** to tile (2,1).
3. Drag the sun to **late afternoon**.
4. Tap **Ambrose**, then tile (1,2).
5. Drag the sun to **dusk**.
6. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | Tap Ambrose to choose him, then tap a sunny tile. Where would his shadow help most? |
| 2 · insight | Get Dot into the wall's shade at dusk, then walk Ambrose down beside the moon stone. At dusk his shadow covers it. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 4-2 · A Walking Parasol

**Teaches:** Ambrose is a parasol that walks. Move him, then move Dot into the shade he brings.

```
.A....
......
...G..
.....2
.....2
D2....
.2....
```

Starts at **late afternoon**. Shortest solution: **6 actions** (708 reachable states).

1. Tap **Ambrose**, then tile (2,4).
2. Drag the sun to **dusk**.
3. Walk **Dot** to tile (3,3).
4. Drag the sun to **late afternoon**.
5. Tap **Ambrose**, then tile (4,2).
6. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | This late in the day, Ambrose's shadow falls to his left. Who needs it, and where? |
| 2 · insight | Send Ambrose down first; use his dusk shadow to bring Dot up; then walk him over beside the moon stone. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 4-3 · How Friends Work

**Teaches:** Take turns: one friend walks in the light, the other in the shade, both going the same way.

```
.2A.U.
.2....
.D.2..
...2G.
......
......
..~~..
```

Starts at **late afternoon**. Shortest solution: **9 actions** (1517 reachable states).

1. Tap **Ambrose**, then tile (3,1).
2. Walk **Dot** to tile (2,0).
3. Tap **Ambrose**, then tile (5,0).
4. Drag the sun to **dusk**.
5. Walk **Dot** to tile (4,0).
6. Drag the sun to **noon**.
7. Tap **Ambrose**, then tile (3,0).
8. Drag the sun to **dawn**.
9. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | Dot will need the parasol at noon — and Ambrose on the right side of it afterwards. |
| 2 · insight | Shuffle Ambrose and Dot along the top row, hide Dot under the parasol for noon, then have Ambrose stand beside it while you swing the sun all the way back to dawn. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 4-4 · The Long Afternoon

**Teaches:** Plan Ambrose's walk around Dot's: he goes first, and last.

```
D.U...
..2...
..2.~~
A....G
....2.
....2.
......
```

Starts at **late afternoon**. Shortest solution: **9 actions** (1495 reachable states).

1. Tap **Ambrose**, then tile (3,0).
2. Drag the sun to **dusk**.
3. Walk **Dot** to tile (2,0).
4. Drag the sun to **noon**.
5. Tap **Ambrose**, then tile (1,0).
6. Drag the sun to **dawn**.
7. Walk **Dot** to tile (3,1).
8. Tap **Ambrose**, then tile (2,3).
9. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | The parasol at the top is where Dot waits out noon. |
| 2 · insight | Ambrose goes up beside the parasol first, then over to the left at noon, and finally down to shade the way to the moon stone. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

---

## Chapter 5 — The Dark Noon

**Pay-off: everything, then go dark.** Every mechanic at once. In the finale the moon waits at noon; Gloria can lean once; the last move is dragging the sun into the moon.

### 5-1 · Faster, Ambrose

**Teaches:** Take turns: park Dot first, then send your friend to stand exactly where the shade needs to be.

```
A.....
......
2Ds2..
...2..
.....G
```

Starts at **early morning**. Shortest solution: **7 actions** (495 reachable states).

1. Drag the sun to **dawn**.
2. Tap **Ambrose**, then tile (1,1).
3. Walk **Dot** to tile (4,2).
4. Drag the sun to **late morning**.
5. Tap **Ambrose**, then tile (4,4).
6. Drag the sun to **dawn**.
7. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | Ambrose can't walk in shade, and Dot can't walk in sun. Take turns. |
| 2 · insight | At dawn, move Ambrose up out of the way and walk Dot over to the right. Then raise the sun so Ambrose can walk down beside the moon stone, and return to dawn. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 5-2 · The Pale One

**Teaches:** Melt the way open while your friend keeps you covered — then swap places.

```
.AD...
.2.s..
......
4.I2..
..G2..
```

Starts at **early morning**. Shortest solution: **8 actions** (726 reachable states).

1. Drag the sun to **dawn**.
2. Walk **Dot** to tile (2,1).
3. Tap **Ambrose**, then tile (0,2).
4. Walk **Dot** to tile (1,3).
5. Drag the sun to **late morning**.
6. Tap **Ambrose**, then tile (1,4).
7. Drag the sun to **dawn**.
8. Walk **Dot** to the **moon stone**.

| Hint | Text |
|---|---|
| 1 · nudge | The ice is in the way, and only the late-morning sun can reach its top. Who will keep Dot shaded while it melts? |
| 2 · insight | Walk Dot down beside the standing stone, park Ambrose next to Dot so his shell covers it, melt the ice, then walk Ambrose down to shade the moon stone. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

### 5-3 · The Dark Noon

**Teaches:** Everything at once — then the one move the game taught you never to make: go to noon, and go dark.

```
....2.
..g.G2
4Dis..
.2....
......
```

Starts at **dawn**. Shortest solution: **7 actions** (42 reachable states).

1. Drag the sun to **late morning**.
2. Drag the sun to **dawn**.
3. Tap **Gloria**: she leans toward the summit.
4. Walk **Dot** to tile (4,2).
5. Drag the sun to **early morning**.
6. Walk **Dot** to the **moon stone**.
7. Drag the sun to **noon** — into the moon (eclipse).

| Hint | Text |
|---|---|
| 1 · nudge | The moon waits at noon. Dot must be on the summit stone — in shade — when the sun goes to meet her. |
| 2 · insight | Let the sun melt the ice and wake the seed, come back to dawn, ask Gloria to lean (Dot must be next to her, diagonals count), then climb to the summit and drag the sun into the moon. |
| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |

---

## Difficulty curve

| Puzzle | Name | Actions | States |
|---|---|---|---|
| 1-1 | First Light | 2 | 31 |
| 1-2 | The Long Way Round | 3 | 66 |
| 1-3 | High Noon | 6 | 23 |
| 1-4 | The Garden Gate | 6 | 67 |
| 2-1 | Sprout | 3 | 41 |
| 2-2 | Not Yet, Darling | 3 | 14 |
| 2-3 | In Her Shadow | 6 | 63 |
| 2-4 | The Patch Gate | 8 | 64 |
| 3-1 | Thaw | 3 | 14 |
| 3-2 | Cold Comfort | 5 | 48 |
| 3-3 | Lunch | 6 | 36 |
| 3-4 | The Hollow Stair | 7 | 124 |
| 4-1 | Warm Legs | 6 | 350 |
| 4-2 | A Walking Parasol | 6 | 708 |
| 4-3 | How Friends Work | 9 | 1517 |
| 4-4 | The Long Afternoon | 9 | 1495 |
| 5-1 | Faster, Ambrose | 7 | 495 |
| 5-2 | The Pale One | 8 | 726 |
| 5-3 | The Dark Noon | 7 | 42 |
