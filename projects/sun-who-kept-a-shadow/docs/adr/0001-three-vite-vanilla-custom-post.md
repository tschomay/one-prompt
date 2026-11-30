# Three.js + Vite, vanilla JS, and a hand-rolled post stack

The game is a static site built with Vite (pinned `7.3.8`) around Three.js (pinned `0.187.0`), with no UI
framework: the DOM UI is a handful of screens and a caption box, and a framework would cost more
payload and frame time than it saves. Post-processing (bloom, tilt-shift, grade, vignette, grain) is a
single custom pass chain instead of `EffectComposer` + `UnrealBloomPass`, because UnrealBloom's
mip chain is the single most expensive thing we could put on a mid-range phone and we only need a
soft glow on one bright object (the sun) plus a cheap miniature-look blur.

## Consequences

- Every post effect can be dropped individually by the adaptive-quality governor.
- Nobody should "upgrade" to `EffectComposer` without measuring on a phone first.
