# ADR 0003: One-thumb input: four gestures, tap priority, and no timing windows

**Status:** accepted (2026-12-08).

## Context

The brief requires one-handed play with no multi-touch and no virtual joystick, and genre H requires no
required reflexes. Game #1 found that a tap on a tile behind a tall character selected the character instead
of the tile. Game #3 found that an overlay opened on `pointerup` closed on the trailing `click`.

## Decision

- Four gestures only: tap (walk or squish), quick swipe (dodge), pull-back-and-release (sling slip), and drag on
  Wedge in the sculpt phase. A gesture is classified on pointer up from distance and duration, so it has no
  timing window that can be missed.
- The tap is resolved to a ground point first (ray against the ground plane). Enemies win only inside 0.9 tiles
  of that point. This is the game #1 rule.
- Overlays ignore the first 300 ms of input after they open. A tap that opened one cannot close it.
- Only `pointer*` events are used. There is no `click` handling in play, which avoids the game #3 double-fire.

## Consequences

- The tap-precision e2e test taps the centre of every walkable tile and asserts the intended move.
- Reflex-free play is measured by the bot with a 0.6 s reaction delay (design.md, difficulty targets).
