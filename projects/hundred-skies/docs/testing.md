# Testing *A Hundred Skies*

Everything runs against the **frozen production build**. `vite build` produces `dist/`; the e2e suite serves a private copy of it, so
a rebuild mid-run cannot change what is being tested. No dev server, no mocks.

```bash
npm run check        # story lint (fights all 20 bosses to check their lines) + 16 unit tests (≈ 20 s)
npm run balance      # every difficulty target, on unseen seeds, five bots fly act-long chains over 100 skies (≈ 1 h on 4 threads)
node scripts/verify-balance.mjs --quick --from=8 --to=8   # one act (acts, not skies), fewer seeds
npm run test:e2e     # build, then iPhone 13, then Pixel 7: real Chromium, real touch (≈ 45 min a phone)
node tests/e2e/suite.cjs "iPhone 13" --quick            # everything but the two long playthroughs (≈ 4 min)
node tests/e2e/suite.cjs "Pixel 7" --only="REAL PLAY"   # just the playthroughs
```

## Layers

| Layer | Where | What it proves |
|---|---|---|
| **Unit** | `tests/unit/sim.test.mjs` | All 100 skies generate with a finite pressure and waves, and come out the same every time. The sim is deterministic for a seed, fittings included. Bullets are harmless for their first moment. Only the core can be hit, not the envelope. The gun fires by itself, wrecks machines and drops cogs; enough cogs stop the sky with three cards, and each fitting changes what it says. An act's free fittings arrive as cards, and a kit carries to the next sky. Holding still charges the boiler, moving drains it, and a burst turns bullets to steam. Grappling cables hurt near their owner. Kind Wind gives more plates and fewer bullets. Every enemy kind and boss runs 20 s with no NaN. The skilled bot clears a boss with every star. **Doing nothing does not clear a sky.** The ending's mooring is tied by a burst. |
| **Story ↔ board** | `scripts/lint-story.mjs` | All 100 skies are named. Each boss's lines match the phases it really has: the lint fights all 20 bosses with the skilled bot and counts. No boss line names another boss. Notes and captions fit their boxes. All 8 plants are planted before they are paid. Every caption the game asks for exists. |
| **Balance** | `scripts/verify-balance.mjs` | Five bots play the real sim on seeds the tuner never saw: *skilled*, a sloppy *human* (80 ms lag, decides every 5–8 steps, aim noise), *still*, *wander*, and *human + Kind Wind*. Each act is flown as a chain, carrying its kit from sky to sky, as a player would. The targets and the measured numbers are in `design.md` § Difficulty. |
| **E2E** | `tests/e2e/suite.cjs` | The page as a person meets it, on two phone profiles (below). |

## What the e2e suite checks (per device)

1. **Boot**: first frame < 5 s, payload < 15 MB (it is ≈ 690 KB), console clean.
2. **Title**: the buttons are ≥ 56 px, in the lower half and on screen.
3. **First sky**: Pim's note, the sky card and the prologue captions appear, then the HUD. A real drag (CDP `Input.dispatchTouchEvent`) steers the Kettle the right way, and lifting the thumb holds it. The first sky saves its kit.
4. **Tap priority**: a drag can start over the HUD strip, and tapping Pause never steers.
5. **Pause**: the sim freezes, settings round-trip to the pause screen, and hiding the page auto-pauses. The settings list scrolls and Done stays on screen.
6. **Losing (no softlock)**: the first loss gives a tip chosen from what hurt most. The second offers *Kind Wind*, and the fourth offers *Pim's spare parts* (extra plates for one sky). *Try again* never moves. Clearing resets the count, and the tailwind lasts one sky.
7. **Winning**: stars and their reasons, the next sky, and the map. Locked skies are past the frontier, cleared skies stay open and can be replayed, and **all ten act tabs are on screen and ≥ 44 px**.
8. **Settings** persist across a reload. Left hand mirrors Pause, and large captions are larger.
9. **Sound is optional**: the game plays with `AudioContext` deleted. With sound off, no `AudioContext` is ever made; with sound on, exactly one is made.
10. **Rendering at every act and the ending** (skies 1, 15, 23, 38, 44, 56, 67, 72, 85, 93, 100): not black, not washed out, no NaN magenta, under 12 % clipped to white, and **local contrast around the Kettle** (the ship must stand out).
11. **Quality tiers**: low, medium and high all render. Budgets: ≤ 90 draw calls (about 25 fixed plus 2 per enemy; the most crowded sky, 97, peaks at 36 enemy calls), ≤ 200 k triangles, < 300 DOM nodes, sim + bot step < 4 ms in a crowded sky.
12. **Frame rate** under software GL (a floor that shows it animates, not a target).
13. **Landscape and resize**: menus stay on screen, and play survives a rotation.
14. **Reduced motion** from the OS is honoured on a fresh profile.
15. **Fitting cards**: a level-up stops the sky and shows three cards of at least 64 px; a tap in the first 0.35 s is ignored; a tap fits the card and play resumes.
16. **REAL PLAY by touch: skies 1–2.** From the title, through Pim's note, the sky card and the result screens. The skilled bot reads the sim only to choose where the Kettle should go and which card to take. It then *moves a thumb* to the matching point through the CDP touch path, and taps cards, *Next* and *Try again* like a player.
17. **REAL PLAY by touch: a boss, then the ending.** The Signal Line (sky 10) by touch, then sky 100 skipped to its end. The ending opens over the hill, the Kettle is moored by touch (hold still beside the mast), and the credits roll.

Screenshots of every scene are written to `tests/e2e/shots/<device>/`, which is git-ignored.

### Test hooks

`window.__hs` exposes read-only state (`testState()`) and the skilled bot's wish (`botWant()`) for the playthroughs. It also
offers three shortcuts that skip what is already tested elsewhere:
- `skip(s)` runs the sim ahead with a bot, with no rendering, for screenshots deep into a sky;
- `force(won)` ends a sky;
- `botPick()` is the card the skilled bot would take;
- `?tscale=N` slows the world clock only. Captions and the quality governor keep real time.

## Results on the shipped build

| | iPhone 13 | Pixel 7 |
|---|---|---|
| e2e checks | **17 / 17** | **17 / 17** |
| First frame / payload | 1.1 s / 690 KB | 0.8 s / 690 KB |
| Draw calls / triangles in a crowded sky (low / medium / high) | 16 / 18 / 14 · 8 k / 11 k / 6 k | 13 / 12 / 12 · 6 k / 5 k / 6 k |
| Sim + bot step in a crowd | 0.51–0.64 ms | 0.48–0.55 ms |
| Kettle contrast, worst of 11 skies (floor 0.08) | 0.144 | 0.174 |
| Frame rate, medium, software GL | 13 fps | 10 fps |
| Real touch, skies 1–2 from the title | cleared, 0 losses, 720 s | cleared, 0 losses, 739 s |
| Real touch, the Signal Line (sky 10) | won with all 4 plates, 96 game-s | won with 3 plates, 33 game-s |
| Real touch, the ending → credits | moored in 24 s | moored in 24 s |
| Unit tests + story lint | 16 / 16 + pass (`npm run check`) | |
| Balance (`npm run balance`, unseen seeds) | all targets met (one documented exception); see `design.md` | |

**Why the touch playthroughs fly slowly.** The container has no GPU, so Chromium renders through SwiftShader. Medium measures
about 13 fps there and low about 24. Under that, a poll → touch → frame round trip costs the bot 2–3 sim steps. In the
pure sim, the same bot with that much delay loses plates it otherwise keeps. So the playthroughs run on the low
tier with the world slowed: `tscale` 5 for skies 1–2 and 4 for the boss. Nothing else changes: the thumb still steers through the browser's touch path.
Two harness faults were found this way and fixed:
- the driver lifted the thumb when its target left the glass, so the ship froze and was hit;
- a leaked page could keep rendering into the next test.

**Frame rate.** Under software GL, fill rate is everything: at a pixel ratio of 0.5 the same scene runs at 60 fps. Clouds were half
of the cost, so they now discard their empty pixels, which gained about 15 %. On a phone GPU, these 9–25 draw calls and
< 4 k triangles are light; the auto governor drops to low if a device can't hold 42 fps.

## Self-run playtest (not by the user)

There was no subagent, because this harness starts subagents only when the user asks. So the fresh-eyes pass ran in the session: a first play from the title on
both phone profiles, plus screenshots of every act, the bosses, the ending, the credits, landscape and settings. It found
and fixed these problems:

| Found | Fix |
|---|---|
| The map's act tabs overflowed, so acts 8–10 could not be reached | a 5 × 2 grid of 44 px tabs; e2e now checks all ten |
| Settings were taller than a short phone, Done went off screen, and the HUD drew over them | the list scrolls, Done is pinned, and the settings layer sits above the HUD |
| A visible seam where the ground texture repeats (cumulus skies) | mirrored repeat wrapping |
| The *roofs* ground looked like noise | repainted as a town: streets, terracotta and slate roofs with shadows, courtyard trees, washing lines |
| The Monsoon's last line was still queued over the ending's first caption | the ending clears the caption queue |
| A tier change cleared the canvas for one frame | the governor runs before the frame is drawn |
| Skies could be won by dodging alone (found by the balance bots, not by eye) | catch-to-clear, see `design.md` |

**The shooter rework (2026-12-12)** had its own pass: screenshots of skies 3, 25, 50 and 87, every act's render check, the cards, the ending and the credits on both phones. It found these problems:

| Found | Fix |
|---|---|
| Steam puffs drawn in confetti colours | puffs pushed as their own grey particles |
| Captions sat over the boss bar | captions moved below it |
| The pause button was squashed after the ribbon CSS was removed | its rules restored |
| The Organ's light curtain stopped halfway down, so a low-flying shooter never met it (found by the tuner: one sky stayed at 100 % at every setting) | full-height curtains, then a re-tune |
| A parked ship won 12 skies (found by the balance bots) | the boiler cools after a burst, and a ship parked for 4 s draws aimed fire |

**Not yet done:** a playtest by the user. The arcade card carries the Playtest badge until they clear the game.
