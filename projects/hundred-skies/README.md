# *A Hundred Skies* — a one-thumb paper-kite bullet hell for phones

At the Festival of a Hundred Skies, Pim's blue kite **Tatter** lost the final fight and its string was cut. By festival
rule a cut kite belongs to whoever catches it, and everything in the sky would like to: a washing line, a Ferris wheel, a
needy cloud, the Hailwife, the champion kite that cut it, the Monsoon. Tatter can't fight back. It can only fly loops,
and whatever it loops is tied off.

**Drag anywhere. Tatter copies your thumb. Fly a loop around bullets and they become confetti; loop a catcher and it takes
a knot.** Only the gold knot at Tatter's centre can be hit. Brush past bullets to grow your tail, and a longer tail ties
bigger loops. One hundred skies in ten acts, twenty bosses: about 3 hours for a clean run, 5–7 with retries.

- **Genre:** one-thumb arcade (H), a vertical bullet hell with no firing at all.
- **Play:** one finger, one hand, portrait. The drag is relative, so your thumb never covers the kite. The only button in
  play is *Pause*, on your dominant side (Settings → Hand). The game pauses itself when you leave the tab.
- **Sound off** plays fully: every cue has a picture and every line is a caption. No AudioContext is made with sound off.
- **Kind Wind** (Settings, and offered after two losses on a sky) nudges the kite off bullets, thins the patterns and adds two
  ribbons. It never slows the world. After four losses, *Pim's tailwind* gives one sky a head start.
- **Stack:** Three.js (pinned 0.187.0) + Vite 7.3.8; every model, texture, note and drum is generated in code; no backend,
  no keys; progress in `localStorage`.

## Layout

| Path | What |
|---|---|
| `src/logic/` | The pure game: `sim.js` (60 Hz fixed step, seeded RNG, struct-of-arrays bullets, the loop), `kinds.js` (21 enemy kinds), `bosses.js` (20 bosses), `stages.js` (100 skies generated from their ids), `tune.js` (per-sky pressure, searched), `bots.js` (skilled, human-model, still, wander), `config.js`. |
| `src/render/` | `renderer.js` (custom shaders: paper toon, SDF bullets, ribbon tail, beams, confetti, cloud parallax, ground), `models.js`, `textures.js` (ten painted grounds), `palettes.js`. Three tiers and a frame-time governor. |
| `src/audio/audio.js` | Procedural WebAudio: drone, synthesized hand drums, a flute line, a mode and tempo per act; SFX. Every call is a no-op without an AudioContext. |
| `src/game/` | `game.js` (screens, loop, HUD, captions, help tiers, ending), `input.js` (relative drag), `save.js`. |
| `src/content/story.js` | Every word: prologue, Pim's ten notes, 80 sky names, boss lines, tips, ending, credits, plants and payoffs. |
| `scripts/` | `tune-stages.mjs` (searches each sky's pressure), `verify-balance.mjs` (difficulty targets on unseen seeds), `lint-story.mjs` (story ↔ board), `probe.mjs`. |
| `tests/unit/` | Sim tests: generation, determinism, loops, grazes, strings, assist, every kind and boss. |
| `tests/e2e/` | Playwright on iPhone 13 and Pixel 7 with real CDP touch drags, against a frozen build. |
| `docs/` | `pitch.md` (the three concepts and the uniqueness table), `design.md`, `story.md`, `testing.md`, `adr/`. |

## Commands

```sh
npm ci
npm run dev            # local dev server
npm run check          # story lint + unit tests (about 30 s; the lint fights all 20 bosses)
npm run balance        # all 100 skies × 5 bots on unseen seeds (about 9 min on 4 cores; --quick for a sample)
node scripts/tune-stages.mjs 71 80   # re-search pressure for a range of skies after a content change
npm run build          # production build into dist/
npm run test:e2e       # builds, then Playwright on iPhone 13 and Pixel 7
```

URL flags for testing: `?sky=N` (start a sky), `?unlock=1`, `?debug=1` (fps, tier, GPU), `?bot=skilled` (a bot flies, for
screenshots), `?tscale=N` (slow the world, for touch-driven tests).

## Status

Live on the arcade with the **Playtest** badge until the user clears it. See `docs/testing.md`.
