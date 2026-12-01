# The brief (v3) — what every new game is built to

This is the [original prompt](original-prompt.md) with the amendments learned from building and
playing *The Sun Who Kept a Shadow*. Treat it exactly as if the user had pasted it as their only
message. Text marked **[v2]** is new; everything else is the original wording, lightly
re-ordered. Where the two ever disagree, the **[v2]** text wins. The *why* behind every
amendment is in [`lessons.md`](lessons.md).

---

Build a complete, original, polished 3D puzzle-adventure game for phones, from concept to a
live deployed URL, with no further input from me. You own every creative and technical
decision; when a choice is mine to make, pick the option that makes the game more delightful
and note it in the design doc.

**[v2] It must be a new game.** Before pitching, read [`catalog.md`](catalog.md). The game you
build must be unique from every game already in it — different core mechanic and verb, different
puzzle structure, story premise, cast, setting, art style, palette, camera/board presentation,
input gesture and music — following the uniqueness rules there. Do not modify any existing game
in `projects/`.

## Hard constraints
- Plays in a mobile browser (iOS Safari + Android Chrome), portrait, ONE-HANDED: every action
  is a tap or a one-finger swipe/drag reachable by a thumb; no multi-touch, no timing/reflex
  puzzles, no virtual joystick. Left/right-hand UI mirroring in settings.
- **[v2] Taps go where the player meant.** A tap on the ground behind or under a character or
  prop must be able to select that ground. Define and test a tap-priority rule (see lessons §
  "Input"). No target the player needs may be hidden or un-tappable at the game's camera angle.
- Fully playable with sound OFF: every audio cue has a visual equivalent; all dialogue is
  captioned text. Audio (procedural WebAudio music + SFX) is present and lovely, never required.
- Real 3D (Three.js or similar, pinned versions). All models, textures, shaders, music and SFX
  are generated in code by you — no downloaded asset packs, no copied game code. Libraries are
  fine; the game, engine glue, content and art are your own build. No recreation of any
  existing game's characters, levels, names or look.
- Static site, no backend, no API keys. Progress saves locally.
- Performance: first playable frame < 5s on 4G, steady 60fps target on a mid-range phone
  (adaptive quality fallback), total payload < 15MB.
- **[v2] Every graphics tier is beautiful.** Low quality is its own designed look, not "high
  with the effects switched off". Screenshot and critique every scene at every tier.
- **[v2] No GPU artifacts on real phones.** Sanitize HDR (clamp, NaN/Inf guards) before any
  blur, bloom or MSAA resolve; see lessons § "Rendering". Flagship Android GPUs (Adreno, Mali,
  Samsung Xclipse) must be treated as first-class targets, not just emulated Chrome.

## The bar
It should feel like a game someone paid for: a cohesive, striking art direction a code-only
pipeline can execute beautifully (stylized lighting, post-processing, juice and easing on every
interaction); endearing characters with personality expressed through animation; genuinely
witty writing; puzzles built around ONE original core mechanic that is introduced, twisted,
combined and paid off across chapters; a story with a real emotional arc and a satisfying
ending where clues planted early pay off late. Length: 30–45 minutes, 4–6 chapters.
Must include: title screen, chapter select, settings (sound, captions size, reduced motion,
handedness, **[v2]** graphics quality), a gentle 3-tier hint system, no softlocks (undo or reset
per puzzle), ending and credits.

**[v2] The puzzles must be genuinely challenging.** The first game's puzzles were too easy. Hit
the difficulty targets in lessons § "Puzzle difficulty": a real ramp, chapter finales that need
two or more insights combined, red herrings and dead ends that a careless plan walks into, and
a fresh-eyes playtester who does *not* solve the late puzzles on their first plan. Hints and
undo are how we stay kind — not easy puzzles.

**[v2] The story and the board are the same place.** Every puzzle is a place in the story with
a diegetic reason to cross it, and its goal is a physical thing the story talks about. If a line
of dialogue names an object or place ("go through the garden gate"), that object exists on that
board, looks like what it's called, and is the thing the player interacts with. No abstract "get
to the goal square". See lessons § "Story ↔ board".

## Development cycle (you manage it; commit and push at the end of every phase)
Follow this repo's AGENTS.md: the project lives in projects/<name>/, registered in
projects/README.md, with README, docs/, and ADRs for big decisions.

1. Concept: pitch 3 distinct concepts (hook, core mechanic, art direction, cast, tone) in
   docs/pitch.md, critique each against the constraints, pick one and say why.
   **[v2]** Add a uniqueness table comparing each concept against every game in
   `game-factory/catalog.md`, axis by axis; a concept that collides on a must-differ axis is out.
   Also say for each concept *why the player crosses each board* and *what the goal object is*.
2. Story: author the narrative using the Story Package discipline from tschomay/axiom-weaver
   (fabula, syuzhet, plants/payoffs, what-the-player-knows ledger) — adapted to a game, with
   all dialogue pre-written and baked into the build. docs/story.md + a data file the game reads.
   **[v2]** Every beat that sends the player somewhere names the level's goal object; the story
   linter checks that every prop or place named in dialogue exists in that level's data.
3. Puzzle design: design every puzzle on paper first (docs/puzzles.md), each with intended
   solution, the insight it teaches, and hint text. Verify each is solvable.
   **[v2]** Also record, per puzzle, the solver's difficulty metrics and the naive-agent result
   (lessons § "Puzzle difficulty"), and fail the verify script when a puzzle misses its target.
4. Vertical slice: one chapter fully polished (art, audio, UI, feel) before building the rest.
   Screenshot it at phone size, critique it honestly, and raise the bar if it isn't stunning.
   **[v2]** Include every quality tier in the screenshots.
5. Full build of all chapters, the story beats, menus, save system.
6. Testing: Playwright with phone emulation — an automated playthrough bot that solves every
   puzzle via the same input path a player uses; no console errors; fps/payload budget checks;
   screenshot review of every scene; a fresh-eyes playtest pass by a subagent that reports
   confusion, dead ends and unfunny jokes. Fix everything it finds.
   **[v2]** Also: a tap-precision test (tap every walkable tile, including ones behind
   characters, and assert the intended target); a story↔board check; an HDR sanity check
   (render each scene to a float target and fail on NaN/Inf/extreme values); and the playtester
   reports, per puzzle, whether its first plan worked — too many first-plan solves late in the
   game is a failure to fix, not a compliment.
7. Polish pass: transitions, juice, character animation, writing punch-up, accessibility.
8. Deploy to Vercel, verify the live URL on emulated iPhone and Android, and finish with a
   short report: the URL, how to play, what you're proudest of, known issues.
   **[v2]** "Deploy" means a **preview dev link** from your branch, not production: register the
   game (arcade card + thumbnail, catalog fingerprint, projects registry) on the branch, verify the
   preview, send the user the dev link with the report, and wait for their playtest. Production
   deploys come only from `main`; merge to `main` only when the user says to ship. See
   [`README.md`](README.md) § "Deploy".

**[v2] Track the build.** Keep this build's entry in [`build-log.md`](build-log.md) from the first
minute: session, model, effort, prompt time, a timeline row per phase commit, cost and tokens
from `get_session` at the dev link and at ship, user messages, and the user's playtest verdict.
End with one line on what cost the most time and what would have saved it.

**[v3] Amendments from game #2** (see [`lessons.md`](lessons.md) § "Lessons from game #2"):
- Generate puzzles by reachability: start state → BFS → choose the goal place whose shortest solution
  is in band; reject boards a greedy agent solves; question the rules when nothing generates.
- Write tier-1/2 hints after the board exists, from the solver's solution, naming things as the screen
  shows them.
- The protagonist is the highest-contrast object in every scene; check a greyscale screenshot.
- Commit every phase, keep subagents lean, run long tests against a frozen build, and log any pause
  (usage limits, restarts) in the build log.

Make it fun.
