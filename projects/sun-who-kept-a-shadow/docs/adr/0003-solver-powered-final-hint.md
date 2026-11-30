# The third hint tier is computed live by the solver, not authored

Tiers 1 and 2 of the hint system are hand-written per puzzle (a nudge, then the insight). Tier 3
("show me the next step") runs a breadth-first search from the player's *current* state and points
at the first action of a shortest solution — a ghost sun on the dial or a pulsing tile. Authored
step-by-step hints go stale the moment a player deviates from the intended line; a live search
can't. The same search also tells us when a state can no longer reach the goal (e.g. the
wrong ice melted), and the hint then points at Undo instead — which is how "no softlocks" is
enforced rather than hoped for.

## Consequences

- Puzzles must stay small enough for an in-browser BFS to finish in well under 100 ms (enforced by
  `npm run verify:puzzles`, which reports state counts).
