# Story: *Best in Show*

The Story Package, adapted from `tschomay/axiom-weaver` (fabula, syuzhet, plants and payoffs,
player-knowledge ledger) to a cozy sim. Every line is pre-written in `src/content/story.js`; there
are no runtime AI calls. `npm run lint:story` (`scripts/lint-story.mjs`) checks the package.

## Fabula (what happened, in order)

1. Forty-one years ago, Agathe, a young hen with a clipboard, was given the stony corner of the green
   by Wendle, a hedgehog and retired judge. Wendle gave her a packet of marigold seed and said that
   marigolds go beside the marrows.
2. Agathe won her first ribbon from that corner. She ran the Show ever after, and she has won Best in
   Show every year since. She stopped sharing seed ("I won't have that vole's marigold touch my marrow").
3. Wendle kept the shed of old seed, and went quiet.
4. Last spring, Tansy, a vole from across the river, moved in with a packet of marigold seed from a
   shed nobody had been into for years. The Committee assigned her the corner, which is stony.
5. Over four seasons, Tansy learns the village's rules: beans shade, marigolds help, marrows wait,
   clover pays. Cuthbert sells honest seed. Agathe's own marrow grows alone.
6. On show day Agathe's marrow is one stage short of gold and has no neighbour. Tansy's marigold,
   planted beside it, is what turns the marrow, and Agathe lets the show be shared.

## Syuzhet (the order the player meets it)

Spring (Committee, assignment, the marigold-and-marrow fact, the bean rule) → Summer (heat, the
beans shading everyone, Cuthbert's clover, Agathe's refusal) → Autumn (money, the clover paying, the
old seed) → Show Day (Agathe's loneliness, the marigold, Wendle's reveal, the shared ribbon).

The reveal (that the corner was Agathe's first plot, and the shed was Wendle's) comes last, from
Wendle, not as a flashback. The player has seen every piece of it in order.

## Plants and payoffs

| Plant (chapter) | Fact | Payoff (chapter) | What pays it off |
|---|---|---|---|
| `marigoldsBesideMarrows` (1, Wendle) | Marigolds go beside the marrows | `marigoldReturns` (4) | Tansy plants the marigold beside Agathe's marrow |
| `beansForArch` (1, Agathe) | Beans are for the arch, never beside a marrow | `shadeTrap` (2) | beans shade the marigold, which stays shut |
| `cloverPays` (2, Cuthbert) | Clover is the only honest weed; plant it early | `incomePaysOff` (3) | the clover's spare packets buy the third marrow |
| `agathesNoSharing` (2, Agathe) | "I won't have that vole's marigold touch my marrow" | `agatheShares` (4) | Agathe says it's shared |
| `oldSeed` (3, Tansy) | The seed came from a shed nobody's been into for years | `wendleReveal` (4) | Wendle explains the shed and the corner |

## Player-knowledge ledger

What the player is told, and when, so hints never rely on a fact the player hasn't been given:

- Chapter 1 gives the bean rule (shade) and the marigold rule (help). Hints in chapter 1 may use both.
- Chapter 2 gives the clover rule and the marigold's bloom timing (hint tier 2). Chapter 2 hints may
  use shade, companions and the clover.
- Chapter 3 is where a spare packet becomes a plan. Hints may use everything above.
- Chapter 4 hints may use everything, and name Agathe's marrow as the one already growing.

## Tone

Warm, dry, a little self-deprecating. The jokes come from understatement (Agathe, Wendle), from the
Committee's chorus, and from Tansy's anxious competence. Nobody is cruel; everybody is slightly
ridiculous, and most of them are right about something.
