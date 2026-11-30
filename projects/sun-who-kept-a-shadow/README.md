# The Sun Who Kept a Shadow

A one-handed 3D puzzle-adventure for phones. You are the sun. Drag one finger and the sky
turns; every shadow in the world swings with it. A small round shadow named **Dot** can only
walk where there is shade — and your light is the one thing that can hurt it.

- **Play:** _(live URL added at deploy)_
- **Docs:** [pitch](docs/pitch.md) · [design](docs/design.md) · [story](docs/story.md) ·
  [puzzles](docs/puzzles.md) · [ADRs](docs/adr/)

## Run it

```sh
npm install
npm run dev          # local dev server
npm run build        # static build into dist/
npm run check        # story lint + puzzle solver verification + unit tests
npm run test:e2e     # Playwright phone-emulation suite (needs a build + preview)
```

## Layout

| Path | What lives there |
|---|---|
| `src/logic/` | Pure rules: sun stops, shade raycasts, actions, BFS solver. Shared by game, tests and bot. |
| `src/content/` | Levels and the baked Story Package (`story.json`). |
| `src/render/` | Three.js scene, procedural models, materials, sky, post-processing. |
| `src/audio/` | Procedural WebAudio music and SFX. |
| `src/ui/` | DOM screens: title, chapter select, settings, HUD, captions, credits. |
| `src/game/` | Game flow, input, save, story runner, hints. |
| `scripts/` | `lint-story.mjs`, `verify-puzzles.mjs`. |
| `tests/` | Node unit tests and Playwright end-to-end suite. |
