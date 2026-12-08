# The brief (v5) — what every new game is built to

v5 is the user's **genre-menu prompt** ([`original-prompt.md`](original-prompt.md) § "Prompt v2")
with the amendments learned from building and playing earlier games folded in. Treat it exactly as if
the user had pasted it as their only message. Text marked **[v2]**, **[v3]**, **[v4]** or **[v5]** is an
amendment; everything else is the user's wording. Where they disagree, the amendment wins. The *why*
behind every amendment is in [`lessons.md`](lessons.md).

---

Build a complete, original, polished 3D game for phones, from concept to a live deployed
URL, with no further input from me. You own every creative and technical decision; when a
choice is mine to make, pick the option that makes the game more delightful and record it in
the design doc.

**[v2] It must be a new game.** Before pitching, read [`catalog.md`](catalog.md). The game must be
unique from every game in it on every "must differ" axis there. Do not modify any existing game in
`projects/`.

## Step 0: choose the genre
Choose ONE genre from this menu, or propose a different one if you can justify that it meets
every hard constraint below. Pitch it, don't just pick it.
  A. Puzzle adventure (one original core mechanic, twisted and combined across chapters)
  B. Turn-based tactics or roguelite deckbuilder (short runs, meaningful choices, a meta layer)
  C. Cozy sim (garden / shop / café / tiny town: place, grow, tend, decorate, with a goal arc)
  D. Mystery / detective (deduction, a suspect cast, clues planted early and paid off late)
  E. Tower defense or strategy-lite, phased rather than real-time
  F. Physics toy / mini-golf adventure (one-finger drag-and-release, handcrafted levels)
  G. Exploration / narrative diorama (a small walkable world, tap-to-move, discovery-driven)
  H. One-thumb arcade (only if it has a slow/assist mode so it never requires fast reflexes)
Selection criteria, in order: (1) fits the hard constraints with no compromise, (2) can look
striking with code-generated art, (3) most replayable or most emotionally memorable in
30-45 minutes, (4) I haven't seen it a hundred times. Pitch 3 concepts across at least 2
different genres in docs/pitch.md, critique each against the constraints, pick one, say why.

**[v4]** Games #1 and #2 were both genre A. Genre is now a catalog axis: prefer a genre not yet in
the catalog, and if you pick one that is, the pitch must say why it beats every untaken option.

## Hard constraints
- Plays in a mobile browser (iOS Safari + Android Chrome), portrait, ONE-HANDED: every action
  is a tap or one-finger swipe/drag reachable by a thumb; no multi-touch, no virtual joystick.
  Left/right-hand UI mirroring in settings. No required fast reflexes or precise timing
  (genre H: provide an assist mode that removes them).
- **[v2] Taps go where the player meant.** Define and test a tap-priority rule (lessons § "Input");
  no target the player needs may be hidden or un-tappable at the game's camera angle.
- Fully playable with sound OFF: every audio cue has a visual equivalent; all dialogue is
  captioned. Audio (procedural WebAudio music + SFX) is present and lovely, never required. **[v5]** Sound off creates no audio context. Gate context creation in one place that checks the setting first, and count the contexts a page makes in the sound-off test.
- Real 3D (Three.js or similar, pinned versions). All models, textures, shaders, music and SFX
  are generated in code. Libraries are fine; the game, content and art are your own build.
  Do not recreate any existing game's characters, levels, names, mechanics-as-a-whole or look.
- Static site, no backend, no API keys. Progress saves locally.
- Performance: first playable frame < 5s on 4G, steady 60fps target on a mid-range phone
  (adaptive quality fallback), total payload < 15MB.
- **[v2] Every graphics tier is beautiful** (Low is its own designed look) and **no GPU artifacts on
  real phones** (sanitize HDR; lessons § "Rendering"). Settings include graphics quality.

## The bar
It should feel like a game someone paid for: cohesive, striking art direction a code-only
pipeline can execute well (stylized lighting, post-processing, juice and easing on every
interaction); endearing characters whose personality shows through animation; genuinely witty
writing; a core mechanic that is introduced, twisted, combined and paid off; an emotional arc
or a satisfying long-term progression (depending on genre) with a real ending or goal.
Length: 30-45 minutes of content. **[v5]** Total it early: the bot's clear times plus an estimate of a human's time with dialogue and retries go in `design.md` and on the arcade card, and any shortfall against 30–45 minutes is flagged in the build log. Must include: title screen, settings (sound, caption size,
reduced motion, handedness), a gentle 3-tier hint or help system, no softlocks (undo or
reset), an ending, and credits.

**[v2/v4] Real challenge, measured.** Earlier games were too easy until difficulty was measured.
Whatever the genre, write down a measurable difficulty target in `docs/design.md` and enforce it in a
script: puzzles → solver metrics + a greedy agent that must fail (lessons § "Puzzle difficulty");
tactics/deckbuilder/TD → simulated runs by a naive policy must lose often and a good policy must win;
mystery → the deduction must need ≥ 2 clues combined and a red-herring suspect; cozy/exploration →
a goal arc with real decisions (scarcity, trade-offs), not a checklist. Kindness comes from hints and
undo, not from easy content.

**[v2] The story and the board are the same place.** Every scene has a diegetic reason; anything
dialogue names exists on screen and is what the player touches. Lint it (lessons § "Story ↔ board").

## Development cycle (you manage it; commit and push at the end of every phase)

**[v5]** Commit each subsystem as soon as its tests pass, not only at phase end. Uncommitted work makes the build-log timeline useless for comparing builds.
Follow this repo's AGENTS.md: the project lives in projects/<name>/, is registered in
projects/README.md, and has a README, docs/, and ADRs for big decisions.
1. Concept: Step 0 above. **[v2]** Add a uniqueness table against every game in `catalog.md`. **[v5]** Re-check that table at merge time: another session can merge a game in the meantime, so compare against the catalog and registry on `main` just before you merge.
2. Narrative and systems design: author the story with the Story Package discipline from
   tschomay/axiom-weaver (fabula, syuzhet, plants/payoffs, player-knowledge ledger), adapted
   to the genre. All text is pre-written and baked into the build, with no runtime AI calls.
   Alongside it, design the game's content on paper (docs/design.md): puzzles, cards, recipes,
   waves, clues or levels, with the intended solution or balance for each, verified solvable
   or winnable. **[v3]** Generate content by search where you can (reachability for puzzles,
   simulation for balance); write hints from the solver's/simulator's solution, naming things as the
   screen shows them.
3. Vertical slice: one chapter, level or run fully polished (art, audio, UI, feel) before the
   rest. Screenshot it at phone size, critique it honestly, and raise the bar if it isn't
   stunning. **[v2/v3]** Every quality tier; the protagonist is the highest-contrast object
   (check a greyscale screenshot). **[v5]** Run a 'what is dangerous' check in the art pass: at the hardest level, one frame should show which things the player would flee from. Friend and foe differ by shape, not only colour, and scenery stays out of the hazard hues.
4. Full build: all content, the story, menus, save system.
5. Testing: Playwright with phone emulation. An automated playthrough bot that completes the
   game through the same input path a player uses; no console errors; fps and payload budget
   checks; a screenshot review of every scene; a fresh-eyes playtest by a subagent that reports
   confusion, dead ends, balance problems and unfunny jokes. Fix everything it finds. **[v5]** Where the user has not asked for subagents, run this playtest in-session with a written plan, label it self-run wherever it is reported, and do not present it as independent.
   **[v2]** Also a tap-precision test, a story↔board check and an HDR sanity check; the playtester
   writes its plan first and reports whether it worked. **[v3]** Run long tests against a frozen
   build (`vite build` + `vite preview`), not the dev server. **[v5]** Timed gestures are tested against their windows: measure the harness's input time on the emulated phone, and if it is near a window, dispatch the gesture in one step and say so in the testing doc. Never loosen a game threshold for the harness. Tap and route checks read the live state, skip tiles inside another target's priority radius, and check every segment of a route.
6. Polish: transitions, juice, animation, writing punch-up, accessibility.
7. Deploy to Vercel, verify the live URL on emulated iPhone and Android, and finish with a
   short report: the URL, how to play, what you're proudest of, and known issues.
   **[v4]** "Deploy" means **production, tagged for playtest**: register the game with
   `"status": "playtest"` in `projects/arcade/games.json`, merge to `main` so the game and its arcade
   card go live, verify both live URLs, and send the report. The arcade shows a *Playtest* badge until
   the user plays it and clears it for release; then remove the field. See
   [`README.md`](README.md) § "Deploy".

**[v2/v3] Track the build** in [`build-log.md`](build-log.md) from the first minute (session, model,
effort, a timeline row per phase commit, cost/tokens at the report, any pauses, the user's verdict),
ending with one line on what cost the most time and what would have saved it. **[v5]** Where the session's rules keep model identifiers out of pushed files, record the effort and write that the model is not recorded.

Make it fun.
