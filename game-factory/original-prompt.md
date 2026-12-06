# The original prompt (verbatim)

This is the single prompt that produced *The Sun Who Kept a Shadow*, copied exactly from the
session that built it (2026-11-30, sent from Android, model at `xhigh` effort, auto permission
mode; ~3.5 hours of wall time, no further input). It is kept here as a historical record. **New
builds follow [`brief.md`](brief.md)**, which is this prompt plus the amendments learned from
playing the first game.

---

```text
Build a complete, original, polished 3D puzzle-adventure game for phones, from concept to a
live deployed URL, with no further input from me. You own every creative and technical
decision; when a choice is mine to make, pick the option that makes the game more delightful
and note it in the design doc.

## Hard constraints
- Plays in a mobile browser (iOS Safari + Android Chrome), portrait, ONE-HANDED: every action
  is a tap or a one-finger swipe/drag reachable by a thumb; no multi-touch, no timing/reflex
  puzzles, no virtual joystick. Left/right-hand UI mirroring in settings.
- Fully playable with sound OFF: every audio cue has a visual equivalent; all dialogue is
  captioned text. Audio (procedural WebAudio music + SFX) is present and lovely, never required.
- Real 3D (Three.js or similar, pinned versions). All models, textures, shaders, music and SFX
  are generated in code by you — no downloaded asset packs, no copied game code. Libraries are
  fine; the game, engine glue, content and art are your own build. No recreation of any
  existing game's characters, levels, names or look.
- Static site, no backend, no API keys. Progress saves locally.
- Performance: first playable frame < 5s on 4G, steady 60fps target on a mid-range phone
  (adaptive quality fallback), total payload < 15MB.

## The bar
It should feel like a game someone paid for: a cohesive, striking art direction a code-only
pipeline can execute beautifully (stylized lighting, post-processing, juice and easing on every
interaction); endearing characters with personality expressed through animation; genuinely
witty writing; puzzles built around ONE original core mechanic that is introduced, twisted,
combined and paid off across chapters; a story with a real emotional arc and a satisfying
ending where clues planted early pay off late. Length: 30–45 minutes, 4–6 chapters.
Must include: title screen, chapter select, settings (sound, captions size, reduced motion,
handedness), a gentle 3-tier hint system, no softlocks (undo or reset per puzzle), ending and
credits.

## Development cycle (you manage it; commit and push at the end of every phase)
Follow this repo's AGENTS.md: the project lives in projects/<name>/, registered in
projects/README.md, with README, docs/, and ADRs for big decisions.
1. Concept: pitch 3 distinct concepts (hook, core mechanic, art direction, cast, tone) in
   docs/pitch.md, critique each against the constraints, pick one and say why.
2. Story: author the narrative using the Story Package discipline from tschomay/axiom-weaver
   (fabula, syuzhet, plants/payoffs, what-the-player-knows ledger) — adapted to a game, with
   all dialogue pre-written and baked into the build. docs/story.md + a data file the game reads.
3. Puzzle design: design every puzzle on paper first (docs/puzzles.md), each with intended
   solution, the insight it teaches, and hint text. Verify each is solvable.
4. Vertical slice: one chapter fully polished (art, audio, UI, feel) before building the rest.
   Screenshot it at phone size, critique it honestly, and raise the bar if it isn't stunning.
5. Full build of all chapters, the story beats, menus, save system.
6. Testing: Playwright with phone emulation — an automated playthrough bot that solves every
   puzzle via the same input path a player uses; no console errors; fps/payload budget checks;
   screenshot review of every scene; a fresh-eyes playtest pass by a subagent that reports
   confusion, dead ends and unfunny jokes. Fix everything it finds.
7. Polish pass: transitions, juice, character animation, writing punch-up, accessibility.
8. Deploy to Vercel, verify the live URL on emulated iPhone and Android, and finish with a
   short report: the URL, how to play, what you're proudest of, known issues.

Make it fun.
```


---

# Prompt v2: the genre menu (verbatim)

Sent by the user on 2026-12-06 (session `session_018Ljyq8me178a38NPsaBaSS`, from Android, `medium`
effort) together with the playtest-tag deploy change. It replaces the puzzle-adventure-only prompt as
the base of [`brief.md`](brief.md) from v4 on.

```text
Build a complete, original, polished 3D game for phones, from concept to a live deployed
URL, with no further input from me. You own every creative and technical decision; when a
choice is mine to make, pick the option that makes the game more delightful and record it in
the design doc.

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

## Hard constraints
- Plays in a mobile browser (iOS Safari + Android Chrome), portrait, ONE-HANDED: every action
  is a tap or one-finger swipe/drag reachable by a thumb; no multi-touch, no virtual joystick.
  Left/right-hand UI mirroring in settings. No required fast reflexes or precise timing
  (genre H: provide an assist mode that removes them).
- Fully playable with sound OFF: every audio cue has a visual equivalent; all dialogue is
  captioned. Audio (procedural WebAudio music + SFX) is present and lovely, never required.
- Real 3D (Three.js or similar, pinned versions). All models, textures, shaders, music and SFX
  are generated in code. Libraries are fine; the game, content and art are your own build.
  Do not recreate any existing game's characters, levels, names, mechanics-as-a-whole or look.
- Static site, no backend, no API keys. Progress saves locally.
- Performance: first playable frame < 5s on 4G, steady 60fps target on a mid-range phone
  (adaptive quality fallback), total payload < 15MB.

## The bar
It should feel like a game someone paid for: cohesive, striking art direction a code-only
pipeline can execute well (stylized lighting, post-processing, juice and easing on every
interaction); endearing characters whose personality shows through animation; genuinely witty
writing; a core mechanic that is introduced, twisted, combined and paid off; an emotional arc
or a satisfying long-term progression (depending on genre) with a real ending or goal.
Length: 30-45 minutes of content. Must include: title screen, settings (sound, caption size,
reduced motion, handedness), a gentle 3-tier hint or help system, no softlocks (undo or
reset), an ending, and credits.

## Development cycle (you manage it; commit and push at the end of every phase)
Follow this repo's AGENTS.md: the project lives in projects/<name>/, is registered in
projects/README.md, and has a README, docs/, and ADRs for big decisions.
1. Concept: Step 0 above.
2. Narrative and systems design: author the story with the Story Package discipline from
   tschomay/axiom-weaver (fabula, syuzhet, plants/payoffs, player-knowledge ledger), adapted
   to the genre. All text is pre-written and baked into the build, with no runtime AI calls.
   Alongside it, design the game's content on paper (docs/design.md): puzzles, cards, recipes,
   waves, clues or levels, with the intended solution or balance for each, verified solvable
   or winnable.
3. Vertical slice: one chapter, level or run fully polished (art, audio, UI, feel) before the
   rest. Screenshot it at phone size, critique it honestly, and raise the bar if it isn't
   stunning.
4. Full build: all content, the story, menus, save system.
5. Testing: Playwright with phone emulation. An automated playthrough bot that completes the
   game through the same input path a player uses; no console errors; fps and payload budget
   checks; a screenshot review of every scene; a fresh-eyes playtest by a subagent that reports
   confusion, dead ends, balance problems and unfunny jokes. Fix everything it finds.
6. Polish: transitions, juice, animation, writing punch-up, accessibility.
7. Deploy to Vercel, verify the live URL on emulated iPhone and Android, and finish with a
   short report: the URL, how to play, what you're proudest of, and known issues.

Make it fun.
```
