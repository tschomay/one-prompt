# The Last Night at the Halfway Hotel

A one-thumb 3D mystery for phones. Halfway up a mountain, the **Halfway Hotel** closes for good in the
morning. The funicular is stuck and the snow is considerable. **Ermine**, a stoat who has been the night
porter for eleven years, has one night, one ledger and six small crimes to solve: a cake, a lens, a bell,
a fuse, a key and, last of all, the guestbook itself.

Six cases, about forty minutes, one thumb, no timers.

![title, a power cut, a solved board, the guestbook](docs/media/hero.jpg)

- **Play:** <https://halfway-hotel.vercel.app>. It is in the arcade with a **Playtest** badge until it is cleared for release.
- **Docs:** [pitch](docs/pitch.md) · [design and every case](docs/design.md) · [story package](docs/story.md) ·
  [testing](docs/testing.md) · [ADRs](docs/adr/)

## How to play

| Do this | And this happens |
|---|---|
| Read the case card and the statements | Testimony goes straight into **the Ledger** |
| Tap a glint ✦ (or the room it's in) | You step in and examine it, and a new ledger entry is written |
| When all the evidence is found | The ledger opens for deduction |
| Tap a room, then pick a face from the ring | That guest hops there (moving them out of anywhere else); choose ✕ *Nobody* to empty a room |
| Watch the ledger | Each entry ticks **✓** (holds), **✗** (broken) or **●** (not decided yet) |
| Every guest placed and every entry ✓ | Only one arrangement is possible. **Name the culprit**: whoever is in the crime room |
| **?** | Three tiers of help: a nudge, a concrete deduction, then "show me", which walks the next out-of-place guest home |
| **☰** | Pause: case list, settings, how to play, title |

The twists arrive one at a time:
- empty rooms (case 2)
- **a liar**: the culprit's own statement is false and everyone else's is true (case 3)
- **a power cut**: dark rooms (case 4)
- liars in the dark (case 6)

There is no fail state. *Clear the board* resets, and you can't accuse until the logic holds.

Settings:
- sound, music and effects volumes
- caption size (S–XL)
- reduced motion
- left- or right-handed HUD; the hotel itself never mirrors, because its left and right are part of the clues
- graphics quality

Progress saves locally, and *Continue* resumes mid-case.

### Sound is optional

Every cue has a visual twin:

| Sound | Visual |
|---|---|
| Entry ✓ / ✗ chime | The ✓/✗ badge pops and the ledger summary updates |
| Evidence found | The glint bursts and a new ledger line slides in, highlighted |
| Voices (per-character babble) | Full captions with a portrait and a name |
| Case solved fanfare | The "Case closed" stamp and the culprit tag |

The music is a procedural jazz trio: walking bass, FM electric piano and brushes, with a muted horn theme.

## Run it

```sh
npm install
npm run dev            # local dev server
npm run build          # static build into dist/ (~650 KB, ~175 KB gzipped)
npm run check          # story lint · solver verification of all six cases · unit tests
npm run preview        # serve dist/ on :4173, then:
node tests/e2e/play.cjs  --device "iPhone 13"   # the bot plays title → credits by touch
node tests/e2e/suite.cjs --device "Pixel 7"     # 28 checks: budgets, menus, save, hints, taps, HDR, screenshots
```

URL switches (for testing only):
- `?fast` skips typewriter and camera easing
- `?bot` skips the native confirm dialog
- `?dpr=1` forces the pixel ratio
- `?debug` shows GPU, DPR, draw calls and frame time

## How it's built

- **Three.js 0.187 and Vite 7, no framework.** Every model, texture, sound and note is generated in code at runtime.
- **One linocut "ink" shader** draws the look:
  - vertex colours
  - moonlight plus nine room lamps
  - screen-space hatching where it's dark
  - paper grain, inverted-hull outlines

  The whole static hotel merges into a handful of meshes, with no post-processing pass (ADR 0002). Power cuts switch lamps off and the shader darkens those rooms.
- **The rules are one pure module** (`src/logic/`). It is shared by:
  - the game
  - an exhaustive solver over every injective arrangement, with bitsets per clue
  - the hint system
  - the design lab
  - the unit tests
  - the bot
- **Cases were generated, then certified.** `scripts/lab.mjs` searches clue sets against difficulty targets. `npm run verify:cases` proves for each case:
  - exactly one solution, matching the story
  - every non-herring entry is necessary
  - the minimum clue count meets its target
  - a greedy naive agent fails often enough (47% → 100% across the night)
- **The story is a Story Package** (`docs/story.md`, `src/content/story.js`) covering fabula, syuzhet, plants and payoffs, and hidden facts. A linter checks every plant is paid off.

## Layout

| Path | What lives there |
|---|---|
| `src/logic/` | Rooms, suspects, clue predicates, solver and naive agent, ledger sentence generator. |
| `src/content/` | The six cases (intros, testimony, evidence, finds), story package data, ending. |
| `src/render/` | Ink shader, geometry builder, hotel and night scene, characters, props, stage (camera, picking, DPR governor). |
| `src/audio/` | Procedural jazz trio and SFX. |
| `src/game/` | Local save. |
| `src/main.js` | Game controller: screens, case flow, ledger, ring picker, hints, ending. |
| `scripts/` | `lab.mjs`, `verify-cases.mjs`, `lint-story.mjs`. |
| `tests/` | Unit tests (`node --test`) and Playwright bot + suite. |

## Deploy

Vercel project `halfway-hotel`, Git-linked to `tschomay/one-prompt` with root directory `projects/halfway-hotel`. Vite builds it to static files. Every push to `main` redeploys production.
