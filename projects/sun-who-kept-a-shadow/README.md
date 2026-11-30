# The Sun Who Kept a Shadow

A one-handed 3D puzzle-adventure for phones. **You are the sun.** Drag one finger and the sky
turns; every shadow in the world swings with it. A small round shadow named **Dot** can only walk
where there is shade — and your light is the one thing that can hurt it. Five chapters, nineteen
puzzles, about forty minutes, and an ending you make with your own thumb.

![Four chapters of The Sun Who Kept a Shadow](docs/media/hero.jpg)

- **Play:** **<https://sun-who-kept-a-shadow.vercel.app>** (phone, portrait, one thumb)
- **Docs:** [pitch](docs/pitch.md) · [design](docs/design.md) · [story](docs/story.md) ·
  [puzzles](docs/puzzles.md) · [vertical-slice review](docs/slice-review.md) ·
  [testing](docs/testing.md) · [ADRs](docs/adr/)

## How to play

| Do this | And this happens |
|---|---|
| Drag left/right anywhere (or on the dial at the bottom) | The sun moves across the sky; shadows sweep. |
| Tap a **violet** tile | Dot walks there through connected shade. |
| Get Dot to the **moon stone** (the stone with a crescent) | Puzzle solved. |
| The sun stops and flushes red | That hour would light Dot. Move Dot somewhere shadier first. |
| Tap **Ambrose**, then a sunny tile (Chapter 4+) | He walks in the light; his shell makes shade. |
| 💡 / ↶ / ↻ | Three-tier hints · Undo · Restart. |

Sound is lovely and optional: every cue has a visual twin and all dialogue is captioned.
Settings: sound and volumes, caption size, reduced motion, left/right-handed layout, graphics.

## Run it

```sh
npm install
npm run dev          # local dev server (add ?level=3-2 to jump to a puzzle, &story=0 to skip dialogue)
npm run build        # static build into dist/ (~0.75 MB, ~205 KB gzipped)
npm run check        # story lint + solver verification of all 19 puzzles + unit tests
npm run test:e2e     # Playwright phone emulation: full playthrough bot (iPhone + Pixel),
                     # menus/save/settings, every scene, performance budgets
```

## How it's built

- **Three.js 0.187 + Vite 7, no framework** (ADR 0001). Everything — models, textures, shaders,
  music, SFX — is generated in code at runtime. The only download is the code.
- **Rules are a pure module** (`src/logic/`) shared by the game, a BFS solver, the hint system,
  unit tests and the playthrough bot (ADRs 0002, 0003). Shadows on screen are cast by invisible
  proxies that are exactly the rule shapes, and the violet overlay states the rule.
- **The story is a baked Story Package** (`src/content/story.json`) with a plant/payoff linter
  adapted from `tschomay/axiom-weaver` (ADR 0004).

## Layout

| Path | What lives there |
|---|---|
| `src/logic/` | Sun stops, shade raycasts, actions & reactions, BFS solver, story linter. |
| `src/content/` | `levels.js` (19 puzzles + hints) and `story.json` (all dialogue, facts, beats). |
| `src/render/` | Stage (renderer, camera, lights, adaptive quality), post stack, sky, world builder, props, characters. |
| `src/audio/` | Procedural WebAudio score and SFX. |
| `src/ui/` | DOM screens, HUD and sun dial, captions, barks, hints, credits; `style.css`. |
| `src/game/` | Flow (`game.js`), puzzle controller, story runner, input, save. |
| `scripts/` | `verify-puzzles`, `lint-story`, `puzzle-doc` (generates docs/puzzles.md), `shade-tool`, `explore-designs`. |
| `tests/unit/` | Rules, solver and story-lint tests (`node --test`). |
| `tests/e2e/` | Playwright: `playthrough`, `menus`, `scenes`, `budgets`, `playtest` harness, `run-all`. |

## Deploy

Hosted on Vercel as the `sun-who-kept-a-shadow` project (static Vite build, see `vercel.json`).
Production deployments are created from this branch through the Vercel API with
`rootDirectory: projects/sun-who-kept-a-shadow`; Vercel runs `npm ci && npm run build` and serves
`dist/`. No backend, no API keys — progress is saved in the browser's localStorage.
