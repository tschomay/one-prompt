# Discrete balance rules, and puzzles found by search

Each scale has exactly three positions — left pan down, level, right pan down — and the pans dock with
the terraces beside their shafts at those heights. After every move, each scale settles once: heavier
sinks, equal comes **level**. A swing with a creature aboard is refused when the pans differ by more than
one ("gentle rides"), cargo needs a **team lift** (the creatures beside it must together weigh at least as
much), ladders are only for small folk, jugs fill on spouts and empty on drains, and in Chapter 4+ Uppers
and Lowers won't share a pan. All of it is one pure module (`src/logic/`) shared by the game, a BFS solver,
the hint system, the design search, the unit tests and the playthrough bot.

## Considered options

- **Continuous physics (real torques, real chains).** Prettier in theory, but the puzzle becomes a physics
  argument, the state space is infinite, and nothing can be verified or hinted.
- **Two-position pulleys (no level).** The classic tower-escape puzzle. We kept its gentle-descent limit but
  added the level position, because "equal weights meet in the middle" is both the deepest twist and the
  ending of the story.
- **"The heaviest helper lifts" (a single creature at least as heavy as the cargo).** Tried first; it made
  the design space so narrow that almost no generated board was solvable, and only the seal could ever move
  the anchor. A team lift is more intuitive and fits the theme.

## Puzzles are searched for, not hand-placed

Game #1's hand-placed puzzles were too easy (lessons § "Puzzle difficulty"). Here a generator draws random
cliff sections around scale skeletons, places the cast, explores every reachable state, and only then
chooses the goal place whose shortest solution lands in the puzzle's length band; candidates are scored on
length, reachable states, dead-end share and first-move traps, and rejected if a greedy agent solves them.
Unreachable terraces are pruned and story constraints decide where goal objects may stand. The finale
(5-3) is hand-built: it is a performance, one move long.

## Consequences

- Every puzzle has a measured difficulty (`npm run verify:puzzles` enforces the targets).
- Puzzles keep under ~20k reachable states so the tier-3 hint (a BFS from the player's state) stays fast.
- Boards are irregular by construction; the renderer has to make any terrace layout look like a town.
- Two story beats were rewritten to fit what the search could make honest (2-4 became "bring the anchor down
  to the Cistern Stairs gate" because no board lifts a seven-weight seal without water).
