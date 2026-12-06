# ADR 0001 — Genre D (mystery) and the Night Ledger mechanic

**Status:** accepted · 2026-12-06

**Context.** Brief v4 offers a genre menu; games #1–#2 are both puzzle adventures. The game must
be one-thumb, timing-free, striking in code-only 3D and measurably challenging.

**Decision.** Build a mystery whose deduction step is a constraint puzzle played *in* the 3D
cut-away building: guests are assigned to rooms; clue cards are predicates that tick live. Each case
has exactly one consistent arrangement (certified by a solver). The culprit is whoever stands in the
crime room. A liar twist (the culprit's testimony is false) is evaluated the same way.

**Consequences.** + Difficulty is exact (solution count, clue necessity, naive-agent failure). +
No fail state: wrong placements are just ✗ cards; Clear is a reset. + The bot can solve via the
same taps a player uses. − Writing load is high (every clue is a line); mitigated by one data file
and a linter. − Live ✓/✗ feedback makes trial-and-error possible; mitigated by search-space size
(5–6 guests × 9 rooms) and by requiring *all* cards to hold before naming a culprit.
