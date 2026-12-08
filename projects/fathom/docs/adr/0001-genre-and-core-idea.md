# ADR 0001: Genre H, a survivor-like with a stillness verb, on a deterministic fixed-step sim

**Status:** accepted · **Date:** 2026-12-08

## Context

The user asked for an *action* game they do not have to read or think much about, picked from options,
built in one prompt, with the existing rules intact (one hand, audio optional). The brief's difficulty rule
says "real challenge, measured"; for action that means difficulty must be a number, not a feeling. The
brief's reflex rule says action needs an assist mode.

## Decisions

1. **Genre H (one-thumb arcade), survivor-like.** Drag anywhere to swim, bolts fire automatically at the
   nearest enemy, kills drop motes, motes fill an XP bar, a full bar offers three icon upgrades.
2. **One extra verb: stillness.** Holding still charges a *Soothe pulse* that shoves and calms what is near.
   It is the genre's own idea, it needs no extra button, it works with the thumb lifted, and the finale is
   built on it. (Alternatives rejected: a dash button, which needs a second input; a tap-to-pulse, which
   steals the thumb from steering.)
3. **The sim is a pure, deterministic module** (`src/logic/`) at a fixed 30 Hz step with a seeded RNG, no DOM
   and no Three.js. The renderer interpolates between steps. This is the same lesson as earlier games
   (rules as one pure module) applied to real time: it is what lets balance be *measured* by bots running
   thousands of seconds in a few seconds, lets the e2e bot read state, and makes slow-mo trivial.
4. **Difficulty is enforced by `scripts/verify-balance.mjs`:** a skilled kiting bot must clear each depth
   at a target rate, a sloppy bot must clear a mid rate, and naive policies (stand still; chase the
   nearest enemy; random walk) must fail from depth 3 on. The numbers live in `docs/design.md`.
5. **Assist is a time dial plus softer numbers, not a different game.** Enemy-world time runs at 80% or
   60% while Plink keeps full speed, so reaction time grows and nothing is removed. Hints: a tip on every
   death, an offer of Assist after two, a free-build boost after four. There is no fail state: a death
   restarts the depth from its saved build.
6. **No post-processing, no float render targets.** The light pool, glow, fog and tone are computed in the
   material shaders; Low is a designed look with the same silhouettes (lessons § "Rendering").
7. **Text is tiny by design.** One caption per beat, at most one line each; upgrade cards are an icon, a
   two-word name and one short line. A *Surprise me* button picks for you.

## Consequences

- Real-time feel cannot be unit-tested, so playtest is more important than for earlier games; the e2e bot
  and a fresh-eyes playtester drive the real page.
- The sim runs at 30 Hz; fast movers are tuned so a bolt cannot tunnel through an enemy (swept test).
- Headless Chromium on SwiftShader renders slowly, so e2e uses a test-only time multiplier (`?tscale=`)
  rather than claiming frame rates.
