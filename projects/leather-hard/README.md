# Leather Hard

A one-thumb claymation action game for phones. On firing day at a small pottery studio, everything on
the drying rack is about to be set in the shape it has now, forever. Wedge is soft and unfinished, and it
has until the kiln door shuts to decide what shape it wants to be.

- **Genre:** H, one-thumb arcade (with the **Damp cloth** assist, mandatory by the brief).
- **Verb:** re-wet what has set. Thrown slip softens dry clay for a few seconds so Wedge can squish it.
- **Play:** tap the ground to walk, tap an enemy to squish it, swipe to dodge, pull back and release to sling slip.
- **Art:** all clay, generated in code. Stop-motion poses on twos. No downloads, no post-processing.
- **Length:** four shelves. Shelves 1–3 each have three rooms and a boss; shelf 4 has three rooms and the kiln finale. About 15–20 minutes for a first playthrough (an estimate; see `docs/design.md` § Length).

## Run it

```
npm ci
npm run dev        # development server
npm run build      # production build into dist/
npm run preview    # serve dist/ for the long tests (frozen build)
npm run check      # story lint and unit tests
npm run balance    # bot metrics and the difficulty targets in docs/design.md
npm run test:e2e   # Playwright on iPhone 13 and Pixel 7 emulation (needs a running preview)
```

## Docs

- [`docs/pitch.md`](docs/pitch.md): three concepts, the choice, and the uniqueness table
- [`docs/design.md`](docs/design.md): the rules, the numbers, the difficulty targets
- [`docs/story.md`](docs/story.md): the Story Package, plants and payoffs, the lint rules
- [`docs/testing.md`](docs/testing.md): what was tested, how, and the results
- [`docs/adr/`](docs/adr/): the decisions that are hard to reverse

## Credits

Written and built by Claude Code for the one-prompt game factory. Every model, texture and sound is generated in
code. Three.js (pinned) is the only dependency at runtime.
