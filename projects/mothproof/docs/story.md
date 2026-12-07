# Story Package (adapted from Axiom Weaver)

Axiom Weaver separates **Fabula** (what happened, in order), **Syuzhet** (how it is told: scene order, what is shown
or withheld), **Performance** (the sentences) and a **Story Package** with scene cards, required beats, plants and
payoffs. Here the "engine" is the build: every line is pre-written in `src/content/story.js`; nothing runs at
runtime. The linter (`scripts/lint-story.mjs`) enforces `plant_not_declared`, `plant_after_payoff`, `dropped_setup`
and `hidden_fact_leaked`, plus *story↔board* checks (a night may not name a tool or enemy the board doesn't have yet).

## Fabula (chronological truth)
1. Aunt Marl keeps the house and a rulebook. **Rule One** is stitched on the Good Quilt's label: *"The Good Quilt is
   not to be sat on, slept under, or sneezed near."* The back of the label (hidden) continues: *"…unless somebody is
   cold. The old sweaters are for the lodgers. Leave the window open. —M."*
2. Every winter Marl leaves a heap of old sweaters out for the lodgers: the moths, led by the Duchess Cinereal. They
   never touch the Quilt while there's wool to eat.
3. Marl dies. Tuppence inherits the house and, reading only the front of Rule One, "perfects" everything: she bins the
   sweaters (moth bait), seals the window, and guards the Quilt every night.
4. With no sweaters, the moths — hungry, and the Duchess very old and cold — turn to the only wool left.
5. Over twelve nights Tuppence stops them with pins, buttons, lavender and shears. The Duchess is the last to arrive.
6. A stitch on the label's back finally gives; Tuppence reads Marl's real rule, fetches the sweaters from where she
   threw them, and gives them away. She sits on the Quilt.

## Syuzhet (how we tell it)
- Night 1 opens on the front of Rule One and the sweaters being thrown out (plants). Gus supplies the thread and a
  recurring "no refunds". Dunstan, a moth, heckles politely from the first wave ("just a nibble").
- Nights 2–10 are mechanics with jokes; each night's intro teaches the new tool/enemy in character.
- Night 11: a stitch on the label's back comes loose (plant for the reveal). Night 12: the Duchess arrives.
- Ending: the Duchess "tuckered" (not killed). The label reveals the second half of Rule One (hidden fact released).
  The player taps the **sweaters** — the pile that has sat at the table's edge since Night 1 — to give them away.
- Tone: Tuppence is earnest and over-prepared; Gus is a spider of three words; Dunstan is far too polite to be a pest;
  the Duchess is grand, tired and cold.

## Plants and payoffs (linted)
| id | plant | payoff |
|---|---|---|
| sit | N1 "sat on" (Rule One) | ending "sitting on" |
| sweaters | N1 the sweaters are thrown out; the pile sits on the table all game | ending: offered to the lodgers |
| no-refund | N2 Gus: "No refunds." (selling refunds 100% as a mechanic) | ending Gus: "Refund." |
| nibble | N1 Dunstan: "only a nibble" | ending: "Just a little nibble… oh. this is the good one." |
| loose-stitch | N11 a stitch has come loose on the label's back | ending: "stitch has finally come loose" |
| cold-duchess | N12 "I keep very cold wings" | ending: "It is warm." |

## Hidden facts
`the-rest-of-rule-one` and `marl-left-sweaters` must not appear in any text before the ending (linted).

## Player-knowledge ledger (what the player knows, when)
| After | The player knows |
|---|---|
| N1 | the Quilt is precious; Marl's Rule One (front); Tuppence threw the sweaters out; moth-folk are chatty and polite |
| N2–N3 | Gus's "no refunds" (and that selling back is free); buttons/spools matter |
| N4–N6 | the cellar has flyers; the lodgers are *hungry*, said as jokes (Dunstan: "I miss the sweaters" at N9) |
| N9 | Dunstan misses the sweaters (first hint that the sweaters mattered) |
| N11 | the label's back has a loose stitch; the Duchess is coming ("she'll come") |
| N12 | the Duchess is cold and tired; Tuppence won't let her eat the quilt: "Nothing perfect was ever once used." |
| Ending | the whole of Rule One; why the moths came; who the sweaters were for; the sweaters are in the room |

## Scene cards (one per night)
Each night: **location** (Spare Room, Wool Cellar, Attic, Cedar Chest, the Good Quilt's room), **teaches** (tool/
enemy), **beats** (intro lines → 3–4 wave taunts → clear/fail lines → 2 hints), **invariants** (everything named is
on screen). See `NIGHTS` in `story.js`.
