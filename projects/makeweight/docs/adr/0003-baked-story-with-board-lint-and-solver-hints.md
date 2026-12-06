# Baked Story Package with a story↔board linter; hint tier 3 from the solver

The story is a Story Package (fabula, ordered beats bound to game triggers, facts, plant/payoff links), with
every line pre-written in `src/content/story.json`, after `tschomay/axiom-weaver` as adapted by game #1. New
here: every beat bound to a puzzle declares the props and pieces it `mentions`, and the linter checks the
story against the level data — a mentioned prop that isn't on that board, a prop *name* said on a board that
doesn't have it, or a puzzle intro that never names its goal object are build errors (game-factory lesson
§ "Story ↔ board"). A beat may declare a different `board` (the weighing in 5-2 plays on the Great Scale).

Hint tiers 1 and 2 are authored per puzzle; tier 3 runs a breadth-first search from the player's current
state and shows the first move of a shortest solution — or says the state is a dead end and points to Undo.
That is how "no softlocks" is enforced rather than hoped for.

## Consequences

- Characters who speak in a puzzle's beats but aren't pieces stand on sills on the wall, so every speaker is
  visible on the board they talk on.
- Puzzles must stay small enough for an in-browser BFS (see ADR 0002).
