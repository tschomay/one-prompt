# Design lab: how the puzzles were found

The boards in `src/content/designs.js` were **searched for**, not hand-placed (ADR 0002). To regenerate:

```sh
cd scripts/lab
node run.mjs specs-chapters.mjs 2-2,2-3 120 7      # reach-based generator, 120 s per puzzle, seed 7
node run.mjs specs-heavy.mjs 3-4 300 51 h           # heavier specs (fewer pieces, the seal/goat lifts)
node finalize.mjs --show=3                          # re-verify, prune unreachable terraces, rank
node finalize.mjs --pick=2-4:1 --write              # choose candidates → designs.json
# then copy designs.json into src/content/designs.js (see the snippet in the commit history)
```

| File | What it does |
|---|---|
| `skel.mjs` | Scale "skeletons": where the pans hang (column pairs and levels). |
| `gen2.mjs` | Reach-based generator: random terraces + cast → BFS → choose the goal place whose shortest solution is in band. Solvable by construction. |
| `gen.mjs` | Scoring/evaluation (solver metrics + greedy naive agent), a mutation hill-climber, and the ASCII renderer. |
| `specs-*.mjs` | Per-puzzle specs: cast and weights, length band, story constraints on the goal (edge, bottom, direction). |
| `finalize.mjs` | Re-verifies candidates under the current rules, prunes terraces nobody can reach, ranks, writes `designs.json`. |
| `show.mjs` | Prints a map with its pan shafts and dock targets. |

What didn't work (kept here so the harness doesn't repeat it): random sampling of whole designs found almost
no long puzzles (solvable rate ~1%); placements on hand-drawn maps kept producing unsolvable topologies; and
"the heaviest helper lifts" cargo rule made lifting the seven-weight seal impossible without water.
