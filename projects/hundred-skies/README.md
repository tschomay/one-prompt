# *A Hundred Skies* — a one-thumb steampunk airship shooter for phones

On its first flight, the storm of the **Monsoon Engine** caught Wren's one-seat brass airship, the *Kettle*, and blew it
a hundred skies from home. Every one of those skies is patrolled by the Engine's clockwork fleet: spinning cogs, copper
kettle-imps, corsair skiffs, tesla coils, a Great Wheel, an Ice Matron, Captain Razorline, and the Engine itself. Pim
waits at the mooring mast on the festival hill and sends a pigeon with a note and spare parts at the start of every act.

**Drag anywhere: the Kettle follows your thumb, and its gun aims and fires by itself. Hold still and the boiler builds
steam; when it whistles, every bullet nearby blows away. Then fly a little to stoke it again, and don't sit parked
for long: the fleet finds your range.** Wrecks drop gold cogs. Fly through them to level up, and bolt
on one of three fittings. Only the glowing core at the Kettle's middle can be hit. One hundred skies in ten acts, twenty
bosses.

- **Genre:** one-thumb arcade (H), a vertical bullet-hell shooter.
  - The mechanic is *Fathom*'s, by the user's choice.
  - It was reworked from a paper-kite loop game after playtesting (see [ADR 0002](docs/adr/0002-shooter-rework.md)).
- **Fittings last an act:**
  - Each act starts fresh, with a free fitting from Pim for every act already flown.
  - The kit carries from sky to sky within the act, and a retry keeps the kit you came in with.
  - There are eight fittings: Twin Barrels, Gear Train, Heavy Shot, Drill Bolts, Orbiting Cogs, Big Boiler, Lodestone
    and Hull Plate. "Surprise me" picks for you.
- **Play:** one finger, one hand, portrait.
  - The drag is relative, so your thumb never covers the ship.
  - The only button in play is *Pause*, on your dominant side (Settings → Hand).
  - The game pauses itself when you leave the tab.
- **Sound off** plays fully:
  - Every cue has a picture, and every line is a caption.
  - No AudioContext is made with sound off.
- **Help for a hard sky:**
  - *Kind Wind* (in Settings, and offered after two losses on a sky) nudges the ship off bullets, thins the patterns and
    adds two plates. It never slows the world.
  - After four losses, *Pim's spare parts* gives one sky two more plates and an extra barrel.
- **Stack:** Three.js (pinned 0.187.0) + Vite 7.3.8.
  - Every model, texture, note and drum is generated in code.
  - No backend, no keys; progress is in `localStorage` (`hundred-skies-v2`).

## Layout

| Path | What |
|---|---|
| `src/logic/` | The pure game: `sim.js` (60 Hz fixed step, seeded RNG, struct-of-arrays bullets, guns, steam, cogs, fittings), `kinds.js` (21 enemy kinds), `bosses.js` (20 bosses), `stages.js` (100 skies generated from their ids, with the HP curve), `tune.js` (per-sky difficulty knob, searched), `bots.js` (skilled, human-model, still, wander; card pickers; act chains), `config.js`. |
| `src/render/` | `renderer.js`: custom shaders for SDF bullets and bolts, cog loot, the steam gauge and shockwave, beams, puffs and shrapnel, cloud parallax and the ground. `models.js`: a brass toon shader, the Kettle, and the fleet built from primitives. `textures.js`: ten painted grounds. `palettes.js`. There are three tiers and a frame-time governor. |
| `src/audio/audio.js` | Procedural WebAudio: a drone, kettle drums, a piston tick and a steam-calliope line, with a mode and tempo per act; SFX. Every call is a no-op without an AudioContext. |
| `src/game/` | `game.js` (screens, loop, HUD, fitting cards, captions, help tiers, ending), `input.js` (relative drag), `save.js` (stars, kits per sky, settings). |
| `src/ui/` | `style.css`; `icons.js` (inline SVG icons for the fittings, and Pim's pigeon). |
| `src/content/story.js` | Every word: the prologue, Pim's ten notes, 80 sky names, the fleet's names, boss lines, tips, the ending, credits, and the plants and payoffs. |
| `scripts/` | `tune-stages.mjs` searches each sky's pressure, following act chains. `verify-balance.mjs` checks difficulty targets on unseen seeds, with act chains. `lint-story.mjs` checks story against the board. |
| `tests/unit/` | Sim tests: generation, determinism, guns and cogs, level-ups and cards, kits, steam, cables, assist, every kind and boss, the ending. |
| `tests/e2e/` | Playwright on iPhone 13 and Pixel 7, with real CDP touch drags and card taps, against a frozen build. |
| `docs/` | `pitch.md` (the original pitch), `design.md`, `story.md`, `testing.md`, `adr/`. |

## Commands

```sh
npm ci
npm run dev            # local dev server
npm run check          # story lint + unit tests (about a minute; the lint fights all 20 bosses)
npm run balance        # all ten acts × 5 bots on unseen seeds (long; --quick for a sample)
node scripts/tune-stages.mjs 7 8 16   # re-search pressure for acts 7–8 with 16 seeds after a content change
npm run build          # production build into dist/
npm run test:e2e       # builds, then Playwright on iPhone 13 and Pixel 7
```

URL flags for testing:

| Flag | What it does |
|---|---|
| `?sky=N` | Starts sky N. A sky opened this way gets about the fittings a player would have by then. |
| `?unlock=1` | Unlocks every sky. |
| `?debug=1` | Shows fps, the tier and the GPU. |
| `?bot=skilled` | A bot flies, for screenshots. |
| `?tscale=N` | Slows the world, for touch-driven tests. |

## Status

Live on the arcade with the **Playtest** badge until the user clears it. See `docs/testing.md`.
