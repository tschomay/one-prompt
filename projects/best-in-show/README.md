# *Best in Show* — a one-thumb patchwork show for phones

A patchwork village is getting ready for its produce show. The newest resident, a vole named Tansy
with a stony corner and a packet of old seed, has four seasons to ribbon something on the green.
Plant one seed at a time on a stitched quilt. Companions help each other grow (marigolds beside
marrows), shade hurts (runner beans), clover pays a spare packet once it is ripe, and the show closes
on its day. Four chapters, about 30–40 minutes.

- **Genre:** cozy sim (C), companion planting under scarcity with a show deadline.
- **Play:** tap a seed, tap a plot, tap *End day*. Every action is one thumb.
- **Sound off** plays fully; every chime has a visual twin, and all dialogue is captioned.
- **Stack:** Three.js (pinned 0.187.0) + Vite 7.3.8, all art and music generated in code. No backend,
  no API keys, saves in `localStorage`.

## Layout

| Path | What |
|---|---|
| `src/logic/rules.js` | Pure rules: growth, companions, shade, clover income, exhibits, deadline. Shared with the solver and tests. |
| `src/logic/solver.js` | Breadth-first and depth-first search, and the naive reading-order agent the verifier uses. |
| `src/content/chapters.js` | The four layouts, packets, exhibits, deadlines and reference solutions (data only). |
| `src/content/story.js` | The Story Package: speakers, plants, payoffs, beats, hints, ending, credits. |
| `scripts/verify-chapters.mjs` | Replays every reference, checks the deadline, checks the naive agent loses after chapter 1. |
| `scripts/find-solutions.mjs` | Offline search for reference solutions (run when a layout changes). |
| `scripts/lint-story.mjs` | Story Package linter: plants before payoffs, triggers and names exist. |
| `tests/unit/rules.test.mjs` | Rule and solver tests. |
| `tests/e2e/` | Playwright: phone emulation, a playthrough bot on touch, tap precision, budgets, screenshots. |
| `docs/` | `pitch.md` (three concepts and the uniqueness table), `design.md` (numbers), `story.md`, `testing.md`, `adr/`. |

## Commands

```sh
npm ci
npm run dev            # local dev server
npm run check          # verify chapters + story lint + unit tests
npm run build          # production build into dist/
npm run test:e2e       # Playwright suite (see docs/testing.md)
```

## Status

See `docs/testing.md` for the results of each test and the playtest notes. The arcade card carries
the **Playtest** badge until the user clears it for release.
