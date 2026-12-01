# Makeweight

A one-handed 3D puzzle-adventure for phones. In **Poise**, a town of glazed porcelain stacked up a sea
cliff, nobody climbs: **every lift is a giant balance scale**. Step into a pan and the heavier side sinks;
equal weights bring a scale to rest **level**. **Whit** is a wren who weighs exactly one — the town's new
makeweight, the tiny weight you add to make a scale come out exact. She can't move a single scale on her
own. In the end, she's the one who tips the biggest one.

Five chapters, nineteen puzzles, about forty minutes, one thumb.

![four chapters of Makeweight](docs/media/hero.jpg)

- **Play:** the dev link from the build report (preview); after merge, <https://makeweight-theta.vercel.app>
  (`makeweight.vercel.app` was already taken on Vercel)
- **Docs:** [pitch](docs/pitch.md) · [design](docs/design.md) · [story](docs/story.md) ·
  [puzzles](docs/puzzles.md) · [vertical-slice review](docs/slice-review.md) · [testing](docs/testing.md) ·
  [ADRs](docs/adr/) · [design lab](scripts/lab/README.md)

## How to play

| Do this | And this happens |
|---|---|
| Press a figure or crate and drag it onto a glowing pan or terrace | It hops there; then every scale settles. A preview by your finger says what will happen first. |
| …or tap it, then tap where it should go | The same, without dragging. |
| Heavier pan | Settles one terrace below the middle; the lighter settles one above — in a single swing. |
| Equal pans | The scale comes **level**: both pans stop at the middle terrace. |
| A swing bigger than **1** with a creature aboard | Refused — porcelain cracks. (Crates don't mind.) |
| Crates, sacks, the anchor, jugs | Move only when the creatures beside them weigh at least as much, together. |
| Ladders | Small folk only. Bartolo, Brioche and Nanette don't do ladders. |
| Jugs (chapter 3) | Put one on a spout: it fills to 4. On a drain: back to 1. |
| The feud (chapter 4) | Uppers and Lowers won't share a pan. |
| 💡 / ↶ / ↻ / ☰ | Hints (nudge → insight → the solver's next move from where you are) · Undo · Restart · Menu |

Every weight is printed on the piece; every pan carries its total. Sound is lovely and optional: every cue
has a visual twin and all dialogue is captioned. Settings: sound, caption size, reduced motion,
left/right-handed layout, graphics quality.

## Run it

```sh
npm install
npm run dev          # local dev server; ?level=3-2 jumps to a puzzle, &story=0 skips dialogue,
                     # &tier=low forces a quality tier, &debug=1 shows GPU/tier/frame time, ?lineup=1 the cast
npm run build        # static build into dist/ (~0.9 MB, ~245 KB gzipped)
npm run check        # story lint against the boards · every puzzle's difficulty targets · unit tests
node tests/e2e/playthrough.cjs "iPhone 13"   # the bot plays title → credits by touch (needs a server)
```

## How it's built

- **Three.js 0.187 + Vite 7, no framework** (ADR 0001). Everything — models, textures, music, SFX — is
  generated in code at runtime. The look lives in one glaze shader, so the Low tier keeps it.
- **Rules are one pure module** (`src/logic/`) shared by the game, a BFS solver, the hint system, the
  design search, unit tests and the playthrough bot (ADR 0002).
- **The puzzles were searched for, not hand-placed** (`scripts/lab/`): a generator explores every
  reachable state of random cliff sections and keeps the boards whose shortest solution, dead-end share
  and first-move traps hit each puzzle's target — and that a greedy "naive agent" can't solve.
- **The story is a baked Story Package** (`src/content/story.json`) with a linter that also checks the
  story against the boards: every prop named in dialogue must be on that board (ADR 0003).

## Layout

| Path | What lives there |
|---|---|
| `src/logic/` | Board graph, rules, solver + greedy agent, difficulty targets, story linter. |
| `src/content/` | `designs.js` (searched boards), `levels.js` (titles, goal objects, hints, the finale board), `story.json`. |
| `src/render/` | Stage (renderer, camera, tiers, governor), glaze materials, canvas textures, world builder, props, figurines. |
| `src/audio/` | Procedural café waltz and porcelain SFX. |
| `src/ui/` | DOM screens, HUD, tags, previews, captions, hints, credits; `style.css`. |
| `src/game/` | Flow (`game.js`), puzzle controller, input, story runner, save. |
| `scripts/` | `verify-puzzles`, `lint-story`, `puzzle-doc` (generates docs/puzzles.md), and the design `lab/`. |
| `tests/unit/` | Rules, solver, levels and linter tests (`node --test`). |
| `tests/e2e/` | Playwright: `playthrough`, `taps`, `menus`, `hdr`, `budgets`, `playtest` harness, screenshot tools. |

## Deploy

Vercel project `makeweight` (team `tschomay`), Git-connected to `tschomay/one-prompt`, root directory
`projects/makeweight`, Vite (`vercel.json`: `npm ci`, `npm run build`, `dist`). Session branches get
preview deployments (the dev links); production comes from `main`. No backend, no API keys — progress is
saved in the browser's localStorage.
