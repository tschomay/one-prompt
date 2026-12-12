# A Hundred Skies: the Story Package

Adapted from the Story Package discipline in `tschomay/axiom-weaver` (fabula → syuzhet → plants and payoffs → what the
player has been told), the way earlier games in this repo adapted it.

- The baked text is [`src/content/story.js`](../src/content/story.js).
- [`scripts/lint-story.mjs`](../scripts/lint-story.mjs) enforces the rules below and runs in `npm run check`.

(The first version of this game was a paper-kite story about Tatter. [ADR 0002](adr/0002-shooter-rework.md) replaced it
with this one, along with the mechanic.)

A bullet hell is read at a glance or not at all, so the story comes in small pieces:

- **One short caption at a time:** at most 92 characters, at the top of the screen, never under the thumb.
- **One pigeon note per act:** read on a card *before* the act's first sky, when nothing is moving.
- **Bosses talk** when they arrive, at each phase change and when they go down.

Everything the game wants you to *do* is taught by doing.

## Voice Card

| | |
|---|---|
| Protagonist | **Wren**, who built the *Kettle*, a one-seat brass airship, from a boiler, two screws and a lot of canvas. Wren never speaks and gets no pronoun: the name, or "the Kettle". |
| At home | **Pim**, Wren's friend and fellow mechanic, waits at the mooring mast on the festival hill. Pim sends one note per act by carrier pigeon, with spare parts. Pim is plain, practical, a bit funny and a bit scared, and signs "— Pim". |
| Bosses | The Monsoon Engine's machines. Each has one comic register and wants the same thing: to keep the little ship. The Signal Line is a fussy signaller; the Great Wheel a carnie; the Cloud Foundry is needy; the Ice Matron is gruff; Captain Razorline is a corsair who wants a teapot. Lines are short and spoken, in quotes. |
| Tips | Plain, second person, one idea each: "Stop moving for a moment and the boiler builds steam." |
| Hard rules | No line over 92 characters (boss intros and notes up to 100). A boss names nothing but itself and the ship. No text is generated at runtime. |

## Fabula (what is true, in order)

1. Wren and Pim build the *Kettle* together on the festival hill. It has a mooring mast of its own.
2. On its first flight, the **Monsoon Engine**'s storm catches the *Kettle* and blows it a hundred skies from home. The
   Engine is a weather machine the size of a town, and its clockwork fleet patrols every sky.
3. Wren flies home through rooftops, a bazaar, the cloud docks, the frost works, the thunderheads, a night carnival, a
   corsair fleet, the jet stream, the aurora array, and finally the Engine itself.
4. Pim doesn't give up. A carrier pigeon reaches Wren at the start of every act, with a note and spare parts. Pim teaches
   the steam burst by note (act 2) and waits at the mast.
5. Captain Razorline's corsairs hold the river. Pim warns about them, and the captain wants the *Kettle* for a teapot. The
   captain is sunk "by a teapot".
6. The Monsoon Engine asks the *Kettle* to stay in its storm. Wren won't, "because someone is waiting at the mast".
7. The *Kettle* comes home over the festival hill. Pim is under the one empty mast, waving a spanner. Wren holds still
   beside it until the boiler whistles, and ties up.

## What the player is told, and when (syuzhet and the player-knowledge ledger)

| When | Source | Says (short) | The player now knows | Taught by doing |
|---|---|---|---|---|
| Sky 1, before | note 1 | "The pigeon found you… The mast on the hill is still here. Come home." | someone is waiting; there is a mast | |
| Sky 1, prologue | captions | Wren built the Kettle; the Monsoon Engine's storm; a hundred skies from home. Tip: drag; the gun fires itself. | the premise and the verb | drag; shoot the first Spinners |
| Sky 2 | tip | "Hold still and watch the ring round the Kettle fill. Full ring: a burst of steam." | the second verb | the steam gauge ring fills while still |
| Sky 3 | tip | "Gold cogs: fly through them." | the build | the first level-up cards |
| Act 2 note | Pim | "When it whistles, bullets near you blow away." | the whistle | steam burst under pressure |
| Act 3 note | Pim | "Spare parts come with every pigeon." | an act starts with free fittings | the free cards before sky 21 |
| Act 7 note | Pim | "Their captain, Razorline, sank three ships this week." | who rules the river | grappling cables: sharp only near the ship |
| Sky 70 | Captain Razorline | "A brass kettle with screws. I'll have it for a teapot." / down: "Sunk… by a teapot." | the rival is beaten | |
| Act 10 note | Pim | "The Monsoon Engine is the last of it… I'll be here at the mast." | the end is near | |
| Sky 100 | the Monsoon Engine | "Let the storm keep you." … "Because someone is waiting at the mast." | Wren's reason | four-phase boss of every act's patterns |
| Ending | captions | the hill, one empty mast, Pim with a spanner. Tip: hold still beside the mast until the boiler whistles. | how to land | the last steam burst of the game ties up |
| Tied | Pim | "You're not late. I said I'd be here, and I'm here." | — | |

## Plants and payoffs

Declared as data (`PLANTS` in `story.js`). The lint checks that the word is at both ends and that the plant comes first in
play order.

| Plant | Where | Payoff | Where |
|---|---|---|---|
| **mast** | note 1 ("The mast on the hill is still here") | "one mooring mast left empty" | ending, line 1 |
| **whistle** | note 2 (the boiler whistles) | "hold still beside the mast until the boiler whistles" | ending, line 3 |
| **Razorline** | note 7 | Captain Razorline arrives | sky 70 intro |
| **kettle** | prologue ("Wren built the Kettle") | "A brass kettle with screws. I'll have it for a teapot." | sky 70 intro |
| **Monsoon Engine** | prologue ("the Monsoon Engine's storm") | the Monsoon Engine arrives | sky 100 intro |
| **mast** (waiting) | note 10 ("I'll be here at the mast") | "Because someone is waiting at the mast." | sky 100, last phase |
| **here** | note 10 | "I said I'd be here, and I'm here." | tied, line 1 |
| **hundred skies** | prologue ("a hundred skies away") | "One small airship. A hundred skies." | tied, line 3 |

## Story ↔ board

- Every sky has a name on its card: 80 names in `SKY_NAMES` plus 20 boss titles. The card says "Sky N of 100" and the act.
- A boss has exactly one phase line per phase change it really has. The lint fights every boss in the sim with the skilled
  bot, fitted out as a player would be, and counts the `phase` events.
- A boss line never names another boss (the lint checks every title).
- Pim's note for an act is shown on a card before that act's first sky, and repeated as a caption once play starts.
- Tips after a loss are chosen from what hurt the Kettle most:
  - bullets;
  - rams;
  - beams;
  - cables;
  - never using steam;
  - not picking up cogs.

## Cues with no sound

Sound is optional, so every cue has a picture:

| Cue | What you see |
|---|---|
| Steam charging | A ring at the burst radius fills like a gauge. |
| Steam burst | A white shockwave, and the cleared bullets turn to puffs of steam. |
| Cog pickup | A gold spark. |
| Level-up | The cards. |
| Kill | Brass and copper shrapnel. |
| Phase change | Clears the sky with puffs. |
| Hit | Shakes the screen and greys a plate in the HUD. |
