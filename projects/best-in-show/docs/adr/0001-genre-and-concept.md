# ADR 0001: Cozy sim (genre C) — companion planting on a patchwork quilt

**Status:** accepted, 2026-12-07.

## Context
The factory catalog (`game-factory/catalog.md`) has two puzzle adventures (genre A), one mystery
(genre D). The brief asks for a genre not yet in the catalog unless the pitch argues otherwise.
Three pitches were written in `docs/pitch.md`: a cozy sim (C), a phased tower defense (E) and an
exploration diorama (G).

## Decision
Build **Best in Show** as a cozy sim (C). Plants grow on a small quilt of plots by companion rules;
the goal is a produce show whose exhibits tick at the end of each day. The verb (companionship and
shade), the look (felt quilt) and the theme (a newcomer belongs once neighbours plant beside her)
are one idea.

## Consequences
- The rules are a pure module (`src/logic/rules.js`), shared by the game, the solver, the hints,
  the verifier and the tests (the factory pattern from game #1).
- Difficulty is measured, not felt: reference solutions are stored per chapter and replayed; a
  naive reading-order agent must fail every chapter after the first (see `docs/design.md`).
- Shows close on a deadline. This is the one fail state, and it is always recoverable by Undo or
  Try again. It exists because without a deadline any agent eventually wins and ordering stops mattering.
- No post-processing and no float render targets (lessons: the High-tier flicker came from HDR
  NaNs). Art is baked into the materials, so every tier can look designed.
