# A Hundred Skies: the Story Package

Adapted from the Story Package discipline in `tschomay/axiom-weaver` (fabula → syuzhet → plants and payoffs → what the
player has been told), the way earlier games in this repo adapted it. The baked text is
[`src/content/story.js`](../src/content/story.js); [`scripts/lint-story.mjs`](../scripts/lint-story.mjs) enforces the rules
below and runs in `npm run check`.

A bullet hell is read at a glance or not at all. So the story is **one short caption at a time** (≤ 92 characters, at the
top of the screen, never under the thumb), plus **one paper note per act**, read on a card *before* the act's first sky,
when nothing is moving. Bosses talk when they arrive, at each phase change and when they are tied off. Everything the
game wants you to *do* is taught by doing.

## Voice Card

| | |
|---|---|
| Protagonist | **Tatter**, a blue paper kite with a patched corner. Never speaks. Never gets a gendered pronoun ("it", or the name). |
| The other end | **Pim**, the child who flew Tatter, writes one note per act and ties it to a balloon. Plain, brave, a bit funny, a bit scared. Signs "— Pim". |
| Bosses | Each catcher has one comic register and wants the same thing: to keep the kite. Laundry is a nan; the Ferris wheel a carnie; Cumulo is needy; the Hailwife is gruff; Razorline is a rival who is not sorry. Short, spoken lines in quotes. |
| Tips | Plain, second person, one idea: "Only the first stretch of a kite string is sharp. Loop the plain part lower down." |
| Hard rules | No line over 92 characters (boss intros ≤ 100, notes ≤ 100). A boss names nothing but itself and the kite. No runtime text generation. |

## Fabula (what is true, in order)

1. Every year the village holds the **Festival of a Hundred Skies**: kite fights over the hill. A kite whose string is cut
   belongs to whoever catches it.
2. **Pim**'s kite **Tatter** reaches the final and loses to **Razorline**, the champion fighting kite from over the river.
   Tatter's string is cut.
3. The wind carries Tatter away from the hill, over the rooftops, the market, into the clouds, the hail, the storm, the
   night festival, back over the river where the fight was, up into the jet stream, the aurora, and finally the monsoon.
   Everything that flies tries to catch it. Tatter can't fight back with a string. It can only fly loops, and whatever it
   loops is tied off.
4. Pim doesn't give up. Every few days Pim sends a note up on a balloon, hoping the wind carries it to Tatter. Pim
   brings string to the hill every day. Before the jet stream, Pim ties a spare ribbon to the balloon.
5. Tatter beats Razorline over the river, by looping its line: cut by a kite with no string at all.
6. The Monsoon, every sky at once, asks Tatter to stop and rest. Tatter won't, "because someone is holding the other end".
7. The wind brings Tatter back over the hill. One new string rises from the grass. Pim isn't reeling Tatter in; Pim is
   just holding the other end. Tatter chooses to tie on.

## What the player is told, and when (syuzhet and the player-knowledge ledger)

| When | Source | Says (short) | The player now knows | Taught by doing |
|---|---|---|---|---|
| Sky 1, before | note 1 | "If you find a blue kite with a patched corner: that's Tatter. Tell it the hill is still here." | there is someone waiting, a hill | |
| Sky 1, prologue | captions | Festival; string cut; "a cut kite belongs to whoever catches it"; Tatter has other ideas. Tip: drag, fly a loop. | the premise and the verb | drag; loop a puff |
| Sky 7 | Washing Line | "Lovely kite. Wants a peg." | catchers want to *keep* the kite | first boss: loop its pegs off the line |
| Act 2 note | Pim | Grandma: cut kites go round the whole sky before they land | the length of the journey is the point | |
| Act 3 note | Pim | "I brought string. Just in case." | Pim is waiting, with string | |
| Act 4–6 notes | Pim | hail, thunder, festival lights | Pim is scared, and stays anyway | bounce, beams, fireworks |
| Act 7 note | Pim | "Razorline is back over the river. Razorline is the kite that cut you. It is not sorry." | who cut the string | strings: loop the plain part to cut them |
| Sky 70 | Razorline | "I cut you once over this river." / down: "Cut… by a kite with no string at all." | the rival is beaten by the verb itself | boss: cut its line, loop the kite |
| Act 8 note | Pim | "I tied a spare ribbon to this balloon. Wear it." | — | **from sky 71 the HUD shows a fifth ribbon** |
| Act 10 note | Pim | "The monsoon is the last thing. After it, the hill. I'm not holding you here. I'm just here." | the end is near; Pim won't force it | |
| Sky 100 | the Monsoon | "Be caught, and rest." … "Because someone is holding the other end." | Tatter's reason | four-phase boss of every act's patterns |
| Ending | captions | the hill; one long new string with nothing on the end; "Loop the end of Pim's string to tie on. Or keep flying." | it is Tatter's choice | the last loop of the game is the choice |
| Tied | Pim | "I'm not reeling you in. Fly where you like." "That's all a string is, really." | — | |

## Plants and payoffs

Declared as data (`PLANTS` in `story.js`) and checked by the lint: the word is at both ends, and the plant comes first in
play order.

| Plant | Where | Payoff | Where |
|---|---|---|---|
| **hill** | note 1 ("the hill is still here") | the festival hill below | ending, line 1 |
| **string** | note 3 ("I brought string. Just in case.") | one new string rises from the grass | ending, line 2 |
| **Razorline** | note 7 ("the kite that cut you") | Razorline arrives | sky 70 intro |
| **cut** | prologue ("Its string was cut") | "Cut… by a kite with no string at all." | sky 70, down |
| **spare ribbon** | note 8 | a fifth ribbon in the HUD from sky 71 (checked against the sim) | skies 71–100 |
| **monsoon** | note 10 ("the last thing") | the Monsoon | sky 100 intro |
| **not** (holding, reeling) | note 10 ("I'm not holding you here") | "I'm not reeling you in." | tied, line 1 |
| **hundred skies** | prologue (the Festival of a Hundred Skies) | "A cut kite sees a hundred skies before it lands. Tatter saw them. Then it chose." | tied, line 3 |

## Story ↔ board

- Every sky has a name on its card (80 names in `SKY_NAMES`, 20 boss titles); the card says "Sky N of 100" and the act.
- A boss has exactly one phase line per phase change it really has: the lint fights every boss in the sim with the skilled
  bot and counts the `phase` events.
- A boss line never names another boss (the lint checks every title).
- Pim's note for an act is shown on a card before that act's first sky, and repeated as a caption once play starts.
- Tips after a loss are chosen from what hurt the kite most (bullets, catchers' bodies, beams, kite strings).

## Lines with no text

Sound is optional, so every cue has a picture: loops flash and throw confetti, knots pop on the enemy, a phase change
clears the sky with a ring, a graze glints on the tail, a hit flashes the ribbon row.
