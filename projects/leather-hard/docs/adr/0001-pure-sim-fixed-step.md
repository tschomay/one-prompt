# ADR 0001: A pure, fixed-step simulation shared by the game, the bots and the tests

**Status:** accepted (2026-12-08).

## Context

Game #1's lesson: the rules as one pure module, shared by the game, the solver, the hints and the bot, made
"verify every puzzle" and "the bot plays through touch" cheap. In an action game the rules are real-time, so
the risk is that a bot and the game disagree about timing.

## Decision

`src/logic/sim.js` is pure JavaScript with no DOM, no three.js and no `Date.now()`. Its state is plain data.
`step(state, input, dt)` advances the world by a fixed `dt` of 1/60 s. The game loop accumulates real time
into fixed steps. The RNG is a seeded PRNG (`src/logic/rng.js`). Every random choice goes through it.

Inputs are timestamped by step index, never by wall-clock time. The bots call `step()` directly. Balance runs
and unit tests run thousands of rooms in Node, and the e2e suite drives the real DOM touch path and checks
that it reaches the same `step()` inputs.

## Consequences

- A bot's win is the same win a player gets, not a model of it.
- Replays are deterministic: the same seed and the same input list give the same state, which makes the
  stored reference solutions checkable.
- Rendering may be slower than the sim, and the sim never waits for it.
- Telegraph timing lives in the sim, not in the animation, so the reflex-free rule can be measured.
