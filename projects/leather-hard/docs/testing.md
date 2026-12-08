# Testing — *Leather Hard*

All long tests run against a frozen build: `npm run build`, then `npm run preview` (port 4174). The end-to-end
suite runs on both emulated phones with `npm run test:e2e`, or one device at a time with
`node tests/e2e/suite.cjs "iPhone 13"`.

| Check | Tool | Result |
|---|---|---|
| Story and solution lint | `npm run lint:story` | pass (runs first in `npm run check`) |
| Unit tests (50) | `npm run test:unit` | 50 of 50 pass: the sim, the bots, the stored solutions, gestures, hints, the governor |
| Balance, 64 seeds per room | `node scripts/balance.mjs 64` | all six targets met. Naive loses 77.8% of shelves 2–4 and 95.8% of boss rooms; good wins 99.7%; good at 0.6 s wins 91.3% (100% with assist); assist naive wins 98.7%. Per-room table in the script output |
| E2E suite, 21 checks | `tests/e2e/suite.cjs` | iPhone 13 21/21 and Pixel 7 21/21, three runs each after the last fixes; 0 console or page errors |
| Payload | `vite build` | 620 KB JavaScript (165 KB gzipped), 7 KB CSS, 6 KB HTML; budget 15 MB |
| First frame | suite, unthrottled | 408–477 ms across the runs; budget 5 s. The 4G with 4× CPU throttle has not been run |
| Frame rate | suite, software GL | 28–37 fps; reported, not judged (a phone is the real test) |
| Screenshots | `tests/e2e/shots/<device>/` | seven per device, written by the suite's runs |

## The 21 checks

1. **Title**: loads to the title; Start and Settings show; no Continue without a saved run.
2. **Start**: opens room 1-1, with its opening lines captioned.
3. **Tap precision**: every floor tile of all 16 rooms (952 tiles) maps back to itself under a tap.
4. **Tap to walk**: five real taps each walk Wedge onto the tile under the finger.
5. **Tap priority**: a tap on a squishable enemy attacks it instead of walking.
6. **Swipe**: a flick (down, move, up) rolls Wedge toward it.
7. **Pull and release**: pulling back and letting go slings a slip.
8. **Hints**: three tiers in turn; asking for a hint never changes the room.
9. **Pause**: opens over the room, resumes, and quits to the title.
10. **Settings**: every changed setting survives a reload and shows its saved value.
11. **Captions**: the largest size renders at 1.45 times the standard size.
12. **Left-hand layout**: the bottom row of the room HUD mirrors.
13. **Crack**: a hit cracks Wedge, which returns to the last checkpoint with full lumps.
14. **Solutions**: every room is won by its stored solution through the live sim.
15. **Card**: a won room shows its card.
16. **Finale**: the countdown runs, a drag shapes the figure, the door shuts, and the credits return to a clean title.
17. **Reduce motion**: room 1-2 runs to its stored solution with reduce motion on.
18. **Sound off**: room 1-1 plays through, and no audio context is made, even on a tap.
19. **HDR sanity**: no float or HDR render targets and no tone mapping in the source.
20. **Budget**: the payload is under 15 MB, and the first frame came in under 5 s.
21. **Frame rate**: frames keep coming in a room (reported, not judged).

Each check runs in a fresh browser context on the device's own pixel ratio, so storage never leaks between checks.

## Notes from building the suite

- **The flick.** The flick sends its pointer events from the page in one step. Sent one input call at a time, touch
  flicks in this container took 205–311 ms, which fills the 300 ms swipe window, so the harness would time itself
  rather than the finger. Taps and the pull go in as real input through Playwright.
- **The five-tap walk.** A slump that touches Wedge knocks it off the walk and costs a lump. That is the game's rule,
  and the planner does not route around enemies. So the check picks, from the live state, the reachable tile whose
  route keeps the most room from every slump. Before that change, the check failed about one run in six on each device.
- **Sound off.** The first run found an audio context made at boot with sound off, because the drone asked for one
  before it checked the setting. The gate now sits in `ensure()`, the one place a context is made.

## What the suite does not cover

- **Real hardware.** Every run uses Chromium emulation with software GL (SwiftShader) in a container. Frame rates are
  pessimistic, and touch timing is not a phone's.
- **Real audio.** The sound check counts audio contexts. It does not listen to the output.
- **A real finger for flicks.** Taps and the pull are real input. The flick is page-dispatched pointer events.
- **The throttled first frame.** The design's budget is "under 5 s on 4G". The 4G run with 4× CPU throttling has not been done.
