# ADR 0001 — Phased tower defense where defenders are the walls

**Status:** accepted. **Context.** The brief's genre menu; games #1–#3 are A, A and D. Pitch in `docs/pitch.md`.

**Decision.** Genre E (phased tower defense) with one twist: **ground enemies path-find around anything you build**, so
every placement is both damage and routing; adjacent defenders gain "seams". The wave runs itself (no timing), the
planning phase is the game.

**Why.** (1) It meets the one-thumb/no-reflex constraints with no compromise; (2) a deterministic sim can *certify*
difficulty, which earlier games showed is where quality hides; (3) the board of cloth patches is a natural, striking
code-generated 3D object; (4) the ending can be a move the player performs.

**Consequences.** Balance becomes measurable (planner vs naive policies, ADR 0002). The core rules are one pure
module shared by the game, hints, bot, tests and balance lab.
