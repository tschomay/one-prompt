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
8. **Settings** persist across a reload (music, sound, caption size, reduced motion, hand, graphics, Calm Seas); left hand mirrors the pause button; Large captions are ≥ 18 px; OS *reduce motion* is honoured on a fresh profile.
9. **Audio is optional**: the whole game runs with `AudioContext` deleted; every cue and toggle runs without throwing.
10. **Rendering sanity, all 12 depths**: mean luminance, white-clip fraction, NaN-magenta fraction, black fraction, and **local contrast around Plink** (the hero must be the most visible thing; a greyscale check is in the slice review).
11. **Tiers and budgets**: low/medium/high all render; ≤ 40 draw calls (it is 12–23); ≤ 160 k triangles; ≤ 400 DOM nodes; sim step + bot ≤ 5 ms in a crowd (it is ≈ 0.15 ms).
12. **Landscape / resize**: menus on screen, the dive survives a rotation.
13. **REAL PLAY by touch**: the skilled bot reads the sim only to decide a direction, then *drags a thumb* through the CDP touch path, taps the upgrade cards it wants and the *Dive to…* buttons: depths 1–3 with Assist off, then depths 4 (Mama Bloom), 8 (the Choir) and 12 (the Hearth) with Calm Seas on, into the **ending and credits**.

Screenshots of every scene land in `tests/e2e/shots/<device>/` (git-ignored; the keepers are copied to `docs/shots/`).

## Results on the shipped build

| | iPhone 13 | Pixel 7 |
|---|---|---|
| e2e checks | **16 / 16** | **16 / 16** |
| First frame / payload | 0.9 s / 647 KB | 0.7 s / 647 KB |
| Draw calls (low / medium / high) | 12 / 12 / 12 (worst scene across depths: 23) | 12 / 12 / 12 |
| Triangles (low / medium / high) | 32 k / 44 k / 58 k | 32 k / 44 k / 58 k |
| Sim step + bot in a crowd | 0.12 ms | 0.12 ms |
| Real touch, depths 1–3, assist off | cleared, 0 deaths, 85 s | cleared, 1 death, 114 s |
| Real touch, Mama Bloom / the Choir / the finale (Calm Seas) | cleared 23 s / 22 s / 50 s, then the ending | cleared 17 s / 24 s / 14 s, then the ending |
| Unit tests | 22 / 22 (`npm run check`, ≈ 1 s) | |
| Balance (`npm run balance`, 32 seeds) | all targets met; assist rows met at 64 seeds | |

**Flakiness, stated plainly.** The REAL PLAY tests run in wall-clock time through a software GL renderer, so the bot's latency
(and therefore its death count) varies run to run: one full-suite run on a freshly built container timed out in both playthroughs
(6 deaths, then a finale not cleared in 150 s); re-run alone, and re-run in full twice, they passed, in 85–139 s. A frame-rate
probe of the previous and the shipped build under the same renderer showed no difference (34–38 fps both), so the limits were
loosened (240 s and 210 s) rather than the game changed. Everything else in the suite is deterministic.

## Fresh-eyes playtest (a subagent with no code access)

The brief allows one fresh-eyes playtester. It was told only the game's URL and that it was a one-handed phone game; it drove
the real page with touch events from a screenshot-driven dodge bot (so its deaths are a rough proxy, and it could not judge
feel at 1x speed). It reached depth 3, cleared 1 and 2, exercised every menu and setting, and wrote a ranked report.
What it found, and what was done:

| # | Finding | Result |
|---|---|---|
| 1 | **Major.** Enemy glow balls had the same pure-white core as Plink's bolts; friend and foe were indistinguishable at a glance. | **Fixed.** Hostile shots are hollow lime rings with a dim core; Plink's bolts are smaller solid dots. |
| 2 | **Major.** Depth 1 can be cleared without touching the screen, so nobody learns to steer or what the sparkles are. | **Partly fixed.** Idle clearing of depths 1–2 is a design choice (it is in `verify-balance`), but a "Swim into the sparkles / a full bar means an upgrade" coach tip now appears if no sparkle has ever been collected. |
| 3 | **Major (bot-limited).** The step up to depth 3 is steep; it listed "five enemy kinds". | **Checked.** Depth 3 has three kinds (drifter, darter, spitter). The red "coral things" were scenery in an enemy hue; scenery is now muted toward the water colour on every depth. The help ladder stays at "after two deaths". Sloppy-bot first-try at depth 3 is 84%; a human run at 1x is still to be done by the user. |
| 4 | *Try again* moves between deaths; a re-tap hits *Turn on Calm Seas*. No feedback when Calm Seas turns on. | **Fixed.** Help rows sit above *Try again*, which stays put (asserted in e2e); *Calm Seas is on* / *Head start* hints on restart. |
| 5 | No grace after a card pick or Resume. | **Fixed.** 1.2 s after a pick (in the sim, so the bots see it) and 1 s after Resume (unit-tested). |
| 6 | Unlabelled HP pearls; "Glow" never shown; Calm Seas does not mention extra HP. | **Fixed.** HUD label *Glow*; Calm Seas row says "A slower sea and extra Glow" and moved to the top of Settings. |
| 7 | Pause and sound buttons are in the top corners, the hardest place for one thumb. | **Open.** Pause is rarely needed and the game auto-pauses when the tab is hidden; `Esc` works on keyboards. Worth a playtest opinion. |
| 8 | Captions and tip cards hide enemies; Large captions took 17% of the screen. | **Fixed.** Caption plate is translucent and narrower; Large is 19 px (was 22). |
| 9 | Locked depths do nothing when tapped; lists scroll with a hard clip; Settings Back overlaps the card. | **Fixed.** Row shakes and says "Clear depth N to open this one"; lists fade at the bottom; the sheet no longer reaches the Back button. |
| 10 | Captions are on screen about 3.8 s. | **Fixed.** At least 4.8 s, 0.075 s per character beyond that. |
| 11 | A second translucent plate behind tip captions; low-contrast title meta; an orphaned "on." in the tagline. | **Fixed.** A `.tip` class collision (caption modifier vs. death-tip box) renamed to `ctip`; meta brightened; `text-wrap: balance`. |
| 11b | Landscape: title text meets Plink; edge arrows stack on one edge; a Plink ghost shows behind the Depths list. | **Open**, minor. Portrait is the supported orientation. |
| 12 | No kill counter, no in-world "what hit me" marker, the Soothe ring is not explained early. | **Open**, by design for the first two (nothing to read); the ring is taught at depth 3. |

It did not reach depth 4 or beyond, so the bosses, depths 5–12 and the ending were covered by the touch bot instead.

## Test hooks

`window.__fathom` is present in production (it is harmless: it only reads and drives the same sim the UI does): `state()`,
`dive(n, kit)`, `skipTo(t, autopick)`, `force('dead'|'clear')`, `god(bool)`, `botVec()` / `botPick()`. URL flags: `?tscale=N` runs the
sim N× faster (the long tests use 3–4), `?gfx=low|medium|high` pins a quality tier, `?dpr=1` caps pixel ratio, `?debug=1` shows
GPU / fps / draw calls.

## What cannot be tested here

Headless Chromium renders through SwiftShader, so **frame rate is not asserted**. Timing budgets are in draw calls, triangles and
CPU cost per sim step instead, and the quality governor (`game.js`, `governor()`) steps tiers down on a real phone if frames run
long. Real-device feel, haptics and audio taste need a person; that is what the *Playtest* badge is for.
