# ADR 0004: Procedural audio, a 7/8 wedging groove, and a visual twin for every sound

**Status:** accepted (2026-12-08).

## Context

The brief requires sound to be lovely and never required. Every audio cue needs a visual twin, and every line of
dialogue needs a caption.

## Decision

- **Instruments.** All sound is WebAudio. "Tonks" are a short additive sine with inharmonic partials (1, 2.76,
  5.4, the way a tapped pot rings), a noise click, and fast decay. A **wheel drone** is a 58 Hz sine with a 2 Hz
  amplitude pulse, and a low-passed noise bed. A **rib** is a sawtooth through a moving bandpass, which bows.
- **Meter.** A 7/8 wedging groove, counted 2+2+3. Tonks land on the 1, the 3, and the 5 of the bar.
- **Scales.** Each shelf has its own pentatonic: Shelf 1 D minor pentatonic, Shelf 2 E-flat major pentatonic,
  Shelf 3 A minor pentatonic, Shelf 4 C lydian-pentatonic (with F sharp). The finale melody is the sculpt
  theme.
- **Twins.** Every sound event (squish, sling, splat, crack, tick, rattle, sweep, wave, door) is emitted by the
  sim as an event with a visual twin (a dust puff, a flash, a shake or a caption). With sound off, the game
  emits the same events to the visual layer.
- **Captions.** Every dialogue line shows speaker and text, at the caption size set in Settings (S, M, L, XL).
- **Reduced motion.** Screen shake and camera eases are reduced to hard cuts.
