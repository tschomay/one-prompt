# Testing Fathom

Everything is run against the **frozen production build** (`vite build`; the e2e suite serves a private copy of
`dist/`, so rebuilding mid-run cannot change what is being tested). No dev server, no mocks.

```bash
npm run check        # story↔board lint + all unit tests (≈ 1 s)
npm run balance      # the difficulty targets, enforced by bots playing the real sim
npm run build && npm run test:e2e   # real Chromium, iPhone 13 then Pixel 7, real touch events (≈ 8 min)
node tests/e2e/suite.cjs "iPhone 13" --quick            # skip the two long playthroughs (≈ 2 min)
node tests/e2e/suite.cjs "Pixel 7" --only="REAL PLAY"   # just the playthroughs
```

## Layers

| Layer | Where | What it proves |
|---|---|---|
| **Unit** | `tests/unit/sim.test.mjs` | The sim is deterministic (same seed + input → same state hash), depth data is sane, stillness and the Soothe pulse follow the rules, glass shells crack at 5 bolts or break at once to a pulse/spark, the sim pauses at a level-up, **Assist slows the enemy world and never Plink**, i-frames and contact, swept bolts never tunnel through enemies, the Hearth needs all three embers, both bosses die. |
| **Story ↔ board** | `tests/unit/story.test.mjs`, `scripts/lint-story.mjs` | Every capital-letter name a caption mentions is on screen at that depth; all 7 plants are planted before they are paid and every plant is paid. |
| **Shaders** | `tests/unit/shaders.test.mjs` | Every fragment shader writes through `finish()` / `glowOut()` (NaN/Inf guard + clamp + soft shoulder); no post-processing, no float render targets, no textures, no `Points`; plain sRGB output; instanced creatures. |
| **Balance** | `scripts/verify-balance.mjs` | Five bots play the real sim: a skilled **kiter**, a sloppy **human**, and *still / chase / wander* controls. First-try clear targets per depth are enforced (see `docs/design.md` for the numbers), Relaxed and Chill must lift the sloppy bot to ≥ 70 % / ≥ 85 %. |
| **E2E** | `tests/e2e/suite.cjs` | The page, as a person meets it, on two phone profiles (see below). |

## What the e2e suite checks (per device)

1. **Boot**: first frame < 5 s, payload < 15 MB (it is ≈ 650 KB), a GPU renderer is reported, title pixels are not black/blown/NaN-magenta, console clean.
2. **Tap targets**: title buttons ≥ 56–60 px and in the lower half; pause, resume, restart, leave ≥ 56 px; upgrade cards ≥ 72 px and in the lower two thirds; depth rows ≥ 60 px; settings controls ≥ 44 px.
3. **Real touch** (CDP `Input.dispatchTouchEvent`): dragging right/down moves Plink the right way; lifting the thumb makes Plink hold still; a drag that *starts* in the HUD strip still steers; tapping Pause never starts the stick.
4. **Pause**: the sim is frozen while paused; settings round-trip returns to pause; hiding the page auto-pauses.
5. **Upgrade offer**: three cards, a tap in the first instant is ignored (no accidental pick), picking applies the upgrade, *Surprise me* picks.
6. **Help tiers (no softlock)**: first death = a tip; second = *Turn on Calm Seas* (slower sea, more Glow, Plink still full speed); fourth = *Take the boost* (+1 bolt, +2 Glow, one depth only).
7. **Flow**: clear screen names the next depth, the build carries over, the map locks unreached depths and replays earlier ones from their own saved build.
8. **Settings** persist across a reload (music, sound, caption size, reduced motion, hand, graphics, Calm Seas); left hand mirrors the pause button; Large captions are ≥ 20 px; OS *reduce motion* is honoured on a fresh profile.
9. **Audio is optional**: the whole game runs with `AudioContext` deleted; every cue and toggle runs without throwing.
10. **Rendering sanity, all 12 depths**: mean luminance, white-clip fraction, NaN-magenta fraction, black fraction, and **local contrast around Plink** (the hero must be the most visible thing; a greyscale check is in the slice review).
11. **Tiers and budgets**: low/medium/high all render; ≤ 40 draw calls (it is 12–23); ≤ 160 k triangles; ≤ 400 DOM nodes; sim step + bot ≤ 5 ms in a crowd (it is ≈ 0.15 ms).
12. **Landscape / resize**: menus on screen, the dive survives a rotation.
13. **REAL PLAY by touch**: the skilled bot reads the sim only to decide a direction, then *drags a thumb* through the CDP touch path, taps the upgrade cards it wants and the *Dive to…* buttons: depths 1–3 with Assist off, then depths 4 (Mama Bloom), 8 (the Choir) and 12 (the Hearth) with Calm Seas on, into the **ending and credits**.

Screenshots of every scene land in `tests/e2e/shots/<device>/` (git-ignored; the keepers are copied to `docs/shots/`).

## Test hooks

`window.__fathom` is present in production (it is harmless: it only reads and drives the same sim the UI does): `state()`,
`dive(n, kit)`, `skipTo(t, autopick)`, `force('dead'|'clear')`, `god(bool)`, `botVec()` / `botPick()`. URL flags: `?tscale=N` runs the
sim N× faster (the long tests use 3–4), `?gfx=low|medium|high` pins a quality tier, `?dpr=1` caps pixel ratio, `?debug=1` shows
GPU / fps / draw calls.

## What cannot be tested here

Headless Chromium renders through SwiftShader, so **frame rate is not asserted**. Timing budgets are in draw calls, triangles and
CPU cost per sim step instead, and the quality governor (`game.js`, `governor()`) steps tiers down on a real phone if frames run
long. Real-device feel, haptics and audio taste need a person; that is what the *Playtest* badge is for.
