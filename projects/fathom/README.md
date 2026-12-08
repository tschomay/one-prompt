# *Fathom* — a one-thumb deep-sea survivor for phones

The sea's lights went out because something cold was trying to sleep. **Plink**, a glowfish the size of a
thumb, is the last light on, and a barnacle named **Dennis** is stuck to Plink's side and would like to
mention that. Dive twelve depths to the trench and light the Hearth.

**Drag anywhere to swim. Your light fires on its own. Hold still and Plink gathers a calming *Soothe* pulse.**
That is the whole game, and it is the first one in this repo that is real-time: nothing to read, nothing to plan,
about 30 to 45 minutes with retries.

- **Genre:** one-thumb arcade (H), a survivor-like. Collect sparkles, pick one of three upgrade cards, outlast the swarm.
- **Play:** one finger, one hand. A floating stick appears wherever you touch. The only button in play is *Pause*,
  at the top corner on your dominant side (Settings → Hand mirrors it). The game also pauses itself when you leave the tab.
- **Sound off** plays fully: every cue has a picture, and every line Dennis says is a caption.
- **Calm Seas** (Settings, and offered after hard deaths) slows the *sea*, never Plink, and adds Glow. There are no
  fail states: a death restarts the depth with a tip, and after four a free head start is offered.
- **Stack:** Three.js (pinned 0.187.0) + Vite 7.3.8; all art, animation and audio are generated in code; no backend,
  no keys, progress in `localStorage`.

## Layout

| Path | What |
|---|---|
| `src/logic/` | The pure game: `sim.js` (fixed 30 Hz step, seeded RNG, no DOM), `config.js` (numbers), `depths.js` (twelve depths as data), `bots.js` (five policies that play the real sim). |
| `src/render/` | `renderer.js`, `materials.js` (hand-written shaders, colours authored in sRGB and lit in linear), `models.js`, `palettes.js`. No post-processing and no float targets; three quality tiers with a frame-time governor. |
| `src/audio/audio.js` | Procedural WebAudio: pads that sink with depth, a sonar-ping motif, bubble SFX, a heartbeat; every call is a no-op without an `AudioContext`. |
| `src/ui/` | DOM overlay: HUD, captions, edge arrows for off-screen enemies, every menu. |
| `src/game/` | State machine (title, map, play, pause, offer, dead, clear, ending), the floating-stick input, save. |
| `src/content/story.js` | The Story Package: voice card, plants and payoffs, captions, tips, help tiers, ending, credits. |
| `scripts/verify-balance.mjs`, `tune-depths.mjs` | Difficulty as a number: measured first-try clear rates against targets, and the search that set the per-depth knobs. |
| `scripts/lint-story.mjs` | Every named thing in a caption is on screen at that depth; every plant precedes its payoff. |
| `tests/unit/` | Sim, story and shader-guard tests. |
| `tests/e2e/` | Playwright on iPhone 13 and Pixel 7, real CDP touch events, against a frozen build. |
| `docs/` | `pitch.md` (four options put to the user, the uniqueness table), `design.md` (numbers), `story.md`, `testing.md` (incl. the fresh-eyes playtest), `adr/`, `shots/`. |

## Commands

```sh
npm ci
npm run dev            # local dev server
npm run check          # story lint + unit tests (about 1 s)
npm run balance        # difficulty targets, enforced by bots (use 64 seeds for the assist rows)
npm run build          # production build into dist/
npm run test:e2e       # builds, then Playwright: iPhone 13 and Pixel 7 (about 8 minutes)
```

URL flags for testing: `?tscale=N` (sim speed), `?gfx=low|medium|high`, `?dpr=1`, `?debug=1`.

## Status

Live on the arcade with the **Playtest** badge until the user clears it. See `docs/testing.md` for the results of
every layer, the playtest findings and what is still open.
