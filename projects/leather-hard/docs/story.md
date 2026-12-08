# Story Package: *Leather Hard*

Adapted from `tschomay/axiom-weaver`'s discipline for a game. The author writes the **fabula** (what is true,
in order), the **syuzhet** (what the player sees, and when), and the **plants and payoffs** (every setup that
pays off later). The linter (`npm run lint:story`) enforces the rules in § "Lint". Lines are pre-written and
baked into `src/logic/story.js`. There are no runtime AI calls.

Two memories, as in axiom-weaver's model: the **World** (what is true) and the **told-ledger** (what the player
has been told). The world can say things the player doesn't know yet. That gap is the hidden account.

## Fabula (what is true)

- **Burrow's Pottery** is a small studio run by **Hettie Burrow**, whose thumbprints are on everything.
- Hettie was called away in the spring. She left a stack of greenware on the **drying rack**, including
  **Wedge**, a pinch-pot figure she made in one sitting and never finished. The arms are missing because she
  was called to lunch and never came back to them. **Hidden fact H1:** she left Wedge unfinished *on purpose*.
  Her note, in the kiln log, says: *"Leave Wedge soft. It should decide."*
- **The Standard** is a habit, not a person: every piece on the rack is fired in its proper shape, round and
  even and glazed. The **Ribs** (wooden shaping tools hung on the rack) enforce it, because that is what the
  rack is for. **Vera Vase** and **Dame Dish** are the Standard's proud faces; **Inspector Ash** grades pieces
  for the **reclaim bin** (unfinished ware goes back into the clay).
- **Cone Six** is a pyrometric cone, the kiln's clock. It bends at 1222 °C. Cone Six is honest, nervous, and
  dreads its own bend: it does not want the firing to end. **Hidden fact H2:** Cone Six is afraid of being
  set. It bends anyway, at the end, and says so.
- **The Kiln Warden** keeps the kiln. It does not choose shapes; it fires what it's given.
- Firing day: the kiln is loaded, and the door closes at the bend. Anything not finished is reclaimed. Anything
  fired is set forever.

## Syuzhet (what the player sees, in order)

Each shelf is a stage of three rooms and a boss. Dialogue plays between rooms (the sim is paused and the camera
eases toward the speaker). Each beat is bound to a trigger: `room-enter`, `room-clear`, `boss-defeated`,
`sculpt-start`, `door-close`.

### Shelf 1 — The Wedging Table
1. *Opening (room 1):* Wedge wakes on the wedging table. Cone Six explains the board, the slip, and the door.
   **PLANT P1:** "I bend when the kiln is hot enough. Then the door shuts, and then it's too late to change
   anything." **PLANT P2:** "Wet clay can change. Dry clay can't." (slip buckets are on this shelf: `b`)
2. *Room 2:* the Ribs are on the rack. Wedge learns to dodge. Dame Dish says, *"Proper pieces are round."*
   **PLANT P3:** the Standard's rule, spoken by Dish.
3. *Room 3:* a bisque charger. Wedge learns to throw slip. **Dish's boss room** follows.
   Dish: *"Round is a virtue, dear. So is being glazed."*

### Shelf 2 — The Drying Rack
4. *Room 4:* Slumps and Ribs. Vera Vase appears above the rack.
   Vera: *"You are not in the Standard."* **PAYOFF of P3** (the Standard's rule, given a face).
5. *Room 5:* the rack has bisque bowls and slip buckets. Cone Six: *"I didn't tell you I bend when I'm warm.
   I'm warm now."*
6. *Room 6:* a run through the ribs. Vase's boss room. Vase: *"Proper pieces are finished."*

### Shelf 3 — The Glaze Room
7. *Room 7:* glaze pools slide Wedge. Ash's clipboard: *"Unfinished: reclaim."* **PAYOFF of P2**: the
   reclaim bin is where dry things go.
8. *Room 8:* hot shelves on a timer. Cone Six reveals **H2**: "I'm not ready to be set. I've been pretending I
   am." (*Hidden fact H2 now told.*)
9. *Room 9:* Ash's inspection. Ash's boss room follows. She leaves puddles and waves; she stands still in her
   own glaze to inspect, and that is the window.

### Shelf 4 — The Kiln Mouth (finale)
10. *Room 10:* wheels turn the floor. Hot shelves warm on the way to the kiln. **PAYOFF of P1:** the hot shelf
    is the one Cone Six warned about.
11. *Room 11:* the last run, and the Kiln Warden's fire jets. **Reveal H1:** in the kiln log, Hettie's note.
    *"Leave Wedge soft. It should decide."* **PAYOFF of P2 and P3** (the Standard only decides what it's given).
12. *Kiln mouth (sculpt):* the door is open. Cone Six bends for the last time and says it is all right.
    The player sculpts Wedge's final shape (25 s; no fail state). The door closes. **PAYOFF of P1:** the door
    shuts exactly when Cone Six bends, as warned.
13. *Credits.* Last line: *"Some things are only finished when you say so."*

## Plants and payoffs (checked by the linter)

| Plant | Where planted | Payoff | Shelf |
|---|---|---|---|
| **P1** door shuts at the bend | room 1 | room 10 (hot shelf), room 12 (door closes) | 1 → 4 |
| **P2** wet can change, dry can't | room 1 | room 7 (reclaim bin), room 11 (the note) | 1 → 4 |
| **P3** the Standard's rule | room 2 (Dish) | room 4 (Vase), room 11 (the Standard only decides what it's given) | 1 → 4 |
| **H1** Hettie left Wedge unfinished on purpose | hidden | room 11 (the note) | told at 4 |
| **H2** Cone Six is afraid of being set | hidden | room 8 (told), room 12 (bends anyway, says it's all right) | told at 3 |

## Lint rules (`scripts/lint-story.mjs`)

1. **plant_after_payoff**: a payoff must come after its plant.
2. **plant_not_declared**: every payoff names a declared plant.
3. **dropped_setup**: every plant has at least one payoff.
4. **hidden_fact_leaked**: a hidden fact may not appear in a beat before its `reveal` beat.
5. **story_board**: a beat that mentions a prop (`slip-bucket`, `hot-shelf`, `reclaim-bin`, `rib-tool`,
   `drying-rack`, `kiln-door`, `glaze-pool`, `wedging-table`) must play in a room whose map contains that
   prop. Every named object exists on screen and is what the player touches (game #1 § Story ↔ board).
6. **room_coverage**: every room has at least one beat or is marked `silent`.
