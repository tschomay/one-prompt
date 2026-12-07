# ADR 0002 — A deterministic 10 Hz sim, and a hill-climbing planner that is also the hint system

**Decision.** `src/logic/sim.js` has no RNG and no DOM. `src/logic/planner.js` searches layouts (add/remove/move/
upgrade/retype/swap) by hill-climbing over the *real* sim, 450 iterations per wave.

**Uses.** (1) Balance: per-night `hpMult` bisected with the planner (`scripts/tune.mjs`), then backed off 30% so humans
can win; unit tests assert the planner wins with margin while random/"sensible" policies lose. (2) Hint tier 3:
a drawn plan from the player's *current* board, with a "Sew the plan" button. (3) The playthrough bot uses the same
planner, then executes the plan through real taps. (4) Certified solutions are exported to `docs/solutions.md`.

**Trade-off.** The planner is a strong player; a human is weaker, so margins are deliberately conservative.
In the browser the search costs ≈ 0.2–0.5 s on a phone for a tier-3 hint (acceptable: it is a user-initiated wait).
