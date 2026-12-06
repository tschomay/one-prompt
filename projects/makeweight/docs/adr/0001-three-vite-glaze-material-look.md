# Three.js + Vite, vanilla JS, and a look that lives in the material

The game is a static Vite site (pinned `7.3.8`) around Three.js (pinned `0.187.0`), no UI framework.
Everything — models, textures, music, SFX — is generated in code at runtime.

The art direction (glazed porcelain with painted cobalt) is carried by **one custom glaze shader**
rather than by post-processing: wrap-lit diffuse over a painted canvas albedo, a crisp
"studio window" highlight looked up from a generated matcap, and a fresnel glaze rim, plus an
unglazed (bisque) variant for terracotta and stone. Shadows and post (FXAA-style edge smoothing,
a small bloom on glaze highlights, grade, vignette) are *added* on higher tiers; the Low tier is the
same material with soft blob shadows and no post, so it is a designed look rather than "High with
the effects off" (game-factory lesson § "Low tier").

## Consequences

- No `EffectComposer`; one hand-rolled post chain whose passes the quality governor can drop.
- No MSAA on float targets: the HDR target is sanitized (NaN/Inf → 0, clamped) in the first post
  pass and every custom shader clamps its output (lesson § "Rendering").
- System fonts only; the only download is the JS bundle.
