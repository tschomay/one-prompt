# ADR 0001: A bullet hell whose only verb is the loop, a hundred generated skies, and difficulty set by a search

**Status:** accepted · **Date:** 2026-12-10

## Context

The user asked for "another bullet hell game, 10x as long as the last one". The last one, *Fathom*, has twelve depths
and plays for 30–45 minutes, so this game needs on the order of a hundred stages and five-plus hours. The factory rules
still hold: one thumb in portrait, sound optional, an assist mode, difficulty measured rather than felt, and every
must-differ axis unique against the catalog (where *Fathom* already owns auto-fire, a floating stick and a slowed-world
assist).

A hundred stages cannot be hand-balanced in one session, and cannot be hand-written without becoming samey.

## Decisions

1. **One verb, and it is not shooting: the loop.** The kite's tail is its recent path. When the path crosses itself
   around at least 1,400 square units of sky, the loop ties off: bullets inside become confetti, catchers inside take
   knots, and kite strings enclosed anywhere along their length are cut. Grazing bullets lengthens the tail. The only
   hittable part is a 3.6-unit gold knot. (Rejected: auto-fire, which is *Fathom*'s; a bomb button, which is a second
   input.)
2. **Relative 1:1 position drag.** The kite copies the finger's motion from wherever the thumb lands, so the thumb never
   covers the kite, and holding still holds the kite still even in wind. The only other control in play is Pause, on the
   dominant-hand side.
3. **Pure deterministic sim at 60 Hz** (`src/logic/`), seeded, no DOM. Bullets are struct-of-arrays. Bots run thousands of
   seconds of play per second of wall time, which is what makes the next two decisions possible.
4. **Skies are generated from the sky id, not the run** (`stages.js`): 10 acts, each introducing two kinds alone, then
   pairing them, twisting them, and mixing in every earlier act's kinds; a mid-boss on *n*5 and a boss on *n*0. Twenty
   hand-made bosses carry the story and the spectacle. A sky is the same sky every time, so it can be learned and tuned.
5. **Difficulty is searched, then verified on unseen seeds.** `tune-stages.mjs` searches one pressure multiplier per sky
   (bullet counts, speeds and rates) until a sloppy human-model bot's first-try win rate lands on a target curve that
   falls from ~97% to ~45% across the game. `verify-balance.mjs` then plays every sky with five policies on seeds the
   tuner never saw and fails the build if a skilled bot drops below 75% anywhere, a sloppy bot below 25%, or a do-nothing
   or random bot wins more than 25% from sky 3 on.
6. **A sky clears only once the kite has caught enough.** Surviving is not enough: the HUD says "catch N to clear"
   (30% of the three-star quota; a catcher tied off counts as 5). If the waves run out first, the sky sends an encore of its
   own waves. This makes the loop necessary everywhere, and the do-nothing bot can never win.
7. **Assist is on the player's side, never time.** *Kind Wind* nudges the kite off incoming bullets, thins every pattern to
   62%, shrinks the knot by a fifth and adds two ribbons. The world keeps full speed (*Fathom* slowed it). Help tiers: a tip
   after each loss, an offer of Kind Wind after two, *Pim's tailwind* (+2 ribbons, +60 tail, one sky) after four.
8. **Paper, not glow.** Hand-written toon shaders on vertex-coloured merged geometry, SDF bullets with an ink outline and a
   white core, no post-processing and no float targets. Ten act palettes; dark acts flip the bullet outline to light.

## Consequences

- Balance numbers are only as good as the human-model bot. Its reaction delay, decision interval, noise and blunder rate are
  documented in `docs/design.md`, and the self-run playtest checks the feel by hand.
- A content change anywhere means re-running the tuner for the affected skies, then the verifier for all of them.
- The e2e suite steers with the same skilled bot turned into touch drags (it reads the input's anchor to place the finger),
  on a test-only slowed clock (`?tscale=`), because headless Chromium renders slowly.
