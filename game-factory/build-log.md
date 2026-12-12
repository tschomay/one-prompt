# Build log

Metadata for every session that builds or changes a game (or this factory). It exists so we can
compare builds over time and plan the later steps: a skill, then a harness, then free-form
game descriptions. **Every build session appends an entry** using the template at the bottom (see
[`README.md`](README.md) § "Track the build").

Where the numbers come from:
- **Session, model, effort, origin, cost, tokens, context:** call `get_session` (claude-code-remote
  MCP) with no `session_id`. It returns `session_context.model`, `effort_level`, `origin`,
  `external_metadata.last_served_model`, `usage` (cost_usd, input/output/cache tokens) and
  `context_usage`. Call it at the start and again at the very end of the build, and record the
  end values. Usage can undercount if the worker restarted mid-session (`turn_handoff.worker_epoch`
  > 1), so note the epoch.
- **Timings:** the prompt's timestamp (first user message), each phase's commit time
  (`git log --date=iso-strict`), and the time the final report was sent.
- **Outcome numbers:** from the game's own docs (`puzzles.md`, `testing.md`) and build output.
- **Playtest results:** filled in later, when the user reports back after playing.

## Summary

| # | What | Date | Model · effort | Wall time | Cost (reported) | User messages | Result |
|---|---|---|---|---|---|---|---|
| 1 | Build *The Sun Who Kept a Shadow* | 2026-11-30 | claude-opus-5-5 · xhigh | 3 h 37 m | $16.79 | 1 (the prompt) | Shipped; user verdict "great", puzzles too easy |
| — | Factory setup (this folder + arcade) | 2026-12-01 | claude-opus-5-5 · medium | ~0 h 25 m to first report | $4.79 at first report | 2 | Playbook + arcade live |
| 2 | Build *Makeweight* | 2026-12-01 | claude-opus-5-5 · xhigh | 7 h 50 m to dev link (≈ 4 h 30 m active; ≈ 3 h 20 m usage-limit pause) | $20.70 at dev link (worker epoch 2: lower bound) | 1 (the prompt) | Shipped 2026-12-06 (merged to `main` on the user's request); playtest verdict pending |
| 3 | Build *The Last Night at the Halfway Hotel* | 2026-12-06 | claude-opus-5-5 · medium | ≈ 5 h 55 m (≈ 2 h 15 m active + ≈ 3 h 40 m container-restart pause) | not reported by the session API | 1 (prompt v2 + process change) | Live with Playtest badge: https://halfway-hotel.vercel.app |
| 6 | Build *Fathom* (action; first real-time game) | 2026-12-08 | model id left out of repo files · xhigh | ≈ 10 h 45 m (≈ 2 h 30 m active + ≈ 8 h 20 m idle stall) | $15.55 (worker epoch 2: lower bound) | 3 (the prompt, the idea pick, "Try again") | Cleared for release 2026-12-10 (user tested and approved): https://fathom-rho-nine.vercel.app |
| 7 | Build *Leather Hard* (action, one-thumb, claymation) | 2026-12-08 | not recorded · max | ≈ 10 h 50 m (≈ 2 h 25 m active + ≈ 8 h 23 m idle gap) | $8.15 (session record last updated 11:45 UTC; worker epoch 2, so a lower bound) | 1 (the prompt) | Live (playtest): https://leather-hard.vercel.app · arcade card 7 with the Playtest badge |
| 8 | Build *A Hundred Skies* (bullet hell, ten times *Fathom*'s length) | 2026-12-10 | not recorded · medium | ≈ 5 h 35 m (15:32 → ≈ 21:05), all active | not reported by the session API | 1 (the prompt) | Live (playtest): https://hundred-skies.vercel.app · arcade card 8 with the Playtest badge; Fathom cleared for release in the same session |

---

## 1. *The Sun Who Kept a Shadow* — build

| Field | Value |
|---|---|
| Session | `session_018Ljyq9BSj1Hvi86Jcr67go` (cloud, started from Android) |
| Branch | `ccr-b1e10ffe-y59fg2` → merged to `main` 2026-12-01 |
| Model / effort / permissions | `claude-opus-5-5` (last served the same) · `xhigh` · auto |
| Prompt | [`original-prompt.md`](original-prompt.md) — the only user message |
| Prompt sent | 2026-11-30 01:44:41 UTC |
| Final report sent | 2026-11-30 05:21:37 UTC |
| Wall time | **3 h 37 m**, no user input |
| Cost (reported) | **$16.79** |
| Tokens (reported) | input 4,216 · output 36,968 · cache read 53.2 M · cache write 673 k. *Worker epoch 4 — output tokens look undercounted (lower than the 25-minute factory session's 48 k), so treat token counts and cost as a lower bound.* |
| Peak context | 740 k of 1 M; no compaction |
| Subagents | 1 fresh-eyes playtester (testing phase) |
| Repos attached | `tschomay/axiom-weaver` (read), for the Story Package discipline |

**Phase timeline** (commit times, UTC; duration since the previous milestone):

| Phase | Commit | Time | Took |
|---|---|---|---|
| 1 Concept (3 pitches, scaffold, ADRs) | `8b700c2` | 01:53 | 9 m |
| 2 Story Package + linter | `9c48330` | 02:00 | 7 m |
| 3a Rules engine, solver, design tools, Ch1–4 puzzles, first playable | `98d3027` | 02:48 | 48 m |
| 3b All 19 puzzles verified, puzzles.md, unit tests | `d3c854e` | 02:55 | 6 m |
| 4 Vertical slice + review | `b745370` | 03:00 | 5 m |
| 5 Full build (all chapters, menus, save) | `08033ab` | 03:16 | 16 m |
| 5b Finale, juice, HDR fallback, deploy config | `d12c180` | 03:21 | 5 m |
| 6 Fresh-eyes playtest fixes | `072c33c` | 04:34 | 1 h 13 m (e2e harness + playtest agent) |
| 7 Polish | `22ee4eb` | 04:36 | 2 m |
| 6b Full e2e green (iPhone 13 + Pixel 7) | `9f68f39` | 04:51 | 15 m |
| 8 Deploy + README | `ee7feb4` | 04:52 | 1 m |
| 8b Live verification on production | `032b8d1` | 05:21 | 29 m |

Note: the vertical slice took 5 minutes and polish took 2, while testing took ~2 hours. Next
time, give the slice and polish phases more time and tier-by-tier screenshots (see lessons).

**Outcome:** 5 chapters · 19 puzzles (2–9 action solutions, 14–1,517 states) · ~11 k lines ·
0.76 MB payload (206 KB gzipped) · first frame 1.63 s on Slow 4G (4× CPU throttle) · worst scene
115 draw calls / 19.4 k triangles · bot solved 19/19 by touch on both devices · 0 console errors.

**Playtest (user, Galaxy S24, 2026-12-01):** "The game is great!" Sound "delightful". Issues:
black box flicker around Dot on High · taps behind Ambrose select him · Low looks poor · story
names things that aren't on the board / goal feels arbitrary · puzzles too easy (Ch4 better).
Details and the resulting rules: [`lessons.md`](lessons.md).

## 2. *Makeweight* — build

| Field | Value |
|---|---|
| Session | `session_018LjyqB6eogbTRMEv4G3Ue7` (cloud, started from Android) |
| Branch | `ccr-681d11c2-zignsg` → merged to `main` 2026-12-06 (from session `session_018Ljyq8me178a38NPsaBaSS`, on the user's "add Makeweight to the main launcher") |
| Model / effort / permissions | `claude-opus-5-5` (last served the same) · `xhigh` · auto |
| Prompt | "Build another game" |
| Prompt sent / final report sent | 2026-12-01 05:32:12 UTC (session created) / ≈ 13:20 UTC (dev link) |
| Wall time | **7 h 50 m** to the dev link, of which ≈ 3 h 20 m was dead time: the account's 5-hour usage limit hit at 08:25 UTC (reset 10:40) and the worker restarted at 11:45. Active ≈ 4 h 30 m. User messages during the build: 0 |
| Cost / tokens (reported) | **$20.70** · in 224 · out 207.6 k · cache read 45.4 M · cache write 1.04 M · worker epoch 2 (counts may be low) |
| Peak context / compactions | ≈ 821 k of 1 M / 0 at the dev link |
| Subagents | 2 fresh-eyes playtesters: the first (whole game) died at the usage limit after 1-1, 1-2, 2-1, 2-3, 3-1; the second covered 3-4, 4-3, 5-2, 5-3 and the script (284 k tokens, 70 min) |
| Repos attached | `tschomay/axiom-weaver` **denied** by the auto-mode permission classifier; used game #1's documented adaptation (`docs/story.md`, ADR 0004, `story-lint.js`) as the Story Package reference instead |
| Dev link given / user approved ship | ≈ 13:20 UTC / 2026-12-06 |
| Vercel | project `makeweight`, Git-linked; `makeweight.vercel.app` was taken → production alias `makeweight-theta.vercel.app`. The project's **first** deployment was auto-promoted to production from the session branch; all later pushes were previews. |

**Outcome:** 5 chapters · 19 puzzles (shortest 3–18 moves, 70–14.7 k states, 40–90 % dead-end states; greedy agent 0/6 on all 15 non-openers) · 0.89 MB payload (245 KB gz) · first playable frame 3.4 s 4G / 3.9 s Slow 4G at 4× CPU · worst board 229 draw calls / 57 k tris · bot 19/19 by touch on iPhone 13 and Pixel 7 · HDR scan clean on 57 renders · fresh-eyes: back-half first plans failed on 3-4, 4-3, 5-2.

**What cost the most time, and what would have saved it:** puzzle generation — ~1 h of trying hand-drawn maps and random sampling before switching to reach-based generation (start → BFS → choose the goal in band); starting with that, and with the "team lift" rule, would have saved most of it. Second: the usage-limit pause; a leaner playtester and earlier testing would have kept the build inside one 5-hour window.

**Phase timeline** (commit times, UTC; duration since the previous milestone):

| Phase | Commit | Time | Took |
|---|---|---|---|
| 1 Concept (3 pitches + uniqueness table, scaffold, ADR 0001) | `90f93d7` | 05:47 | 15 m |
| 2 Story Package + story↔board linter | `1fb6b19` | 06:46 | 59 m (written in parallel with phase 3's design search) |
| 3 Rules, solver, naive agent, design search, 19 verified puzzles, first playable | `9acbdb5` | 06:50 | 4 m after phase 2 (≈ 1 h of search tooling overlapped with it) |
| 4 Vertical slice + review (all tiers) | `72ca147` | 07:11 | 21 m |
| 5 Full build (hints, Great Scale, finale flow, harnesses; bot 19/19 iPhone) | `eb6260f` | 07:50 | 39 m |
| — usage-limit pause and worker restart | — | 08:25 → 11:45 | ≈ 3 h 20 m dead |
| 6 Testing suites (menus, HDR, budgets, taps, playtest), design doc | `bab3f4f` | 11:47 | (≈ 35 m before the pause) |
| 7 Register (arcade, catalog, registry), README, lessons/brief v3 | `6aea8d7` | 11:50 | 3 m |
| 6b Tap-precision fixes, playtest fixes (picking, hints, writing) | `9e9e22d`, `9498c9b` | 12:58 | 68 m (mostly waiting on bots) |
| 8 Preview verified on iPhone 13 + Pixel 7, dev link | `6912839` | ≈ 13:20 | 22 m |

## 3. *The Last Night at the Halfway Hotel* — build

| Field | Value |
|---|---|
| Session | `session_018Ljyq8me178a38NPsaBaSS` (cloud, started from Android) |
| Branch | `ccr-ae38a9b8-5rmh9s` → merged to `main` with `status: playtest` (process v4) |
| Model / effort / permissions | `claude-opus-5-5` (last served the same) · `medium` (the user's choice: "to see how it comes out") · auto |
| Prompt | Brief v4 genre-menu prompt, pasted in full, in the same message as "add Makeweight to the main launcher" and the playtest-tag process change |
| Prompt sent | 2026-12-06 06:47:53 UTC (session created) |
| Repos attached | `tschomay/axiom-weaver` read via the git proxy (public; nothing attached) |
| Context at finish | ≈ 117 k of 400 k tokens after one auto-compaction; cost isn't exposed by `get_session` |

**Phase timeline** (commit times, UTC):

| Phase | Commit | Time | Took |
|---|---|---|---|
| 0 Ship Makeweight + factory v4 (playtest tag, genre brief) | `eb74b0e` | 06:52 | 5 m |
| 1 Pitch (3 concepts: D/B/F), ADR 0001, scaffold | `7bbc2d9` | 06:55 | 3 m |
| 2 Story Package, rules engine, solver, design lab, six certified cases, linter, unit tests | `925456d` | 07:23 | 28 m |
| 3–4 Vertical slice → full build: ink shader, hotel, cast, ledger and ring UI, jazz trio, ending; bot finishes by touch | `46d1427` | 08:04 | 41 m |
| 5 e2e suite (28 checks) on iPhone 13 + Pixel 7, framing fixes | `53552bf` | 08:27 | 23 m |
| — Pause: the worker container restarted (≈ 08:30 → 12:09, ≈ 3 h 40 m idle). The playtester subagent had finished; its report was recovered from its transcript. | — | — | — |
| 5b–6 Fresh-eyes playtest fixes (rule lines, dark rooms, tags, wording), README, testing doc, ADR 0002 | `b622eb8` | 12:28 | 19 m |
| 7 Register (arcade card with Playtest badge, catalog, registry, lessons); Vercel project `halfway-hotel`; merged to `main` | `8030940` | 12:29 | 1 m |
| 7b Live verification: bot finishes on halfway-hotel.vercel.app on iPhone 13 (214 s) and Pixel 7 (245 s) with 0 errors; arcade shows both Playtest cards; all three production builds from `main` READY | (this commit) | ≈ 12:40 | 11 m |
<!-- timeline:halfway -->

## Factory setup

| Field | Value |
|---|---|
| Session | `session_018LjyqD1fELbvnjFnd6bSeK` (cloud, Android) · `claude-opus-5-5` · `medium` |
| Started | 2026-12-01 05:01:55 UTC |
| Reported at first hand-off | ~05:27 UTC; $4.79; context 226 k |
| Notable time sink | Recovering the verbatim original prompt meant paging back through ~2,000 transcript events of the old session (≈ 10 minutes). It now lives in `original-prompt.md`, so this cost is paid once. |
| Output | `game-factory/` docs, `projects/arcade` (live at one-prompt-arcade.vercel.app), game merged to `main`, Vercel production moved to `main` with preview links for playtesting |

---

## Template (copy for each new build)

```markdown
## N. *<Game title>* — build

| Field | Value |
|---|---|
| Session | `<session id>` (origin) |
| Branch | `<branch>` → merged to `main` <date, or "not yet"> |
| Model / effort / permissions | `<session_context.model>` (last served `<last_served_model>`) · `<effort>` · `<mode>` |
| Prompt | "build another game" (+ any extra words the user gave) |
| Prompt sent / final report sent | <UTC> / <UTC> |
| Wall time | <h m> · user messages during the build: <n> |
| Cost / tokens (reported) | $<x> · in <n> · out <n> · cache read <n> · cache write <n> · worker epoch <n> |
| Peak context / compactions | <n> of <max> / <n> |
| Subagents | <what and why> |
| Dev link given / user approved ship | <UTC> / <UTC> |

**Phase timeline:** table of phase · commit · time · took.

**Outcome:** chapters · puzzles (solution-length range, state range, naive-agent failures) ·
payload · first frame · worst scene draw calls/tris · bot result · console.

**What cost the most time, and what would have saved it:** <one or two lines>.

**Playtest (user):** <filled in after the user plays>.
```

## 4. *Mothproof* — build (Sonnet 5.5, medium effort)

| Field | Value |
|---|---|
| Session | `session_018LjyqAUCLAp7UDDfQKyQNv` (cloud, Android) |
| Branch | `ccr-8ab93d09-j58q08` → merged to `main` with `status: playtest` |
| Model / effort | `claude-sonnet-5-5` · `medium` (the user's choice: "to see how it comes out") · auto |
| Prompt | Brief v4 genre-menu prompt, pasted in full |
| Prompt sent | 2026-12-07 05:20 UTC |
| Repos | `tschomay/axiom-weaver` read via the git proxy |
| Vercel | project `mothproof`, domain `mothproof.vercel.app` |

**What cost the most time, and what would have saved it:** the first build peaked at ~400 draw calls and the bot caught a UI strip that covered the lowest board rows; building the e2e bot *before* polishing, and writing models with `mergeStatic`/instancing from the start, would have saved most of the rework.

**Outcome (Mothproof):** 5 chapters / 12 nights · balance certified by unit tests (planner wins all nights; random spending ≤40% from night 3) · payload 0.66 MB · first frame ~2.2 s (4G + 4× CPU) · 116 / 204 draw calls (Medium / High) · bot completed nights 1–12 + finale by touch · e2e 22/22 on iPhone 13 and Pixel 7 · 0 console errors. Fresh-eyes playtest found unlabeled HUD counters, canned post-night lines and a refund-joke contradiction; all fixed.

**Playtest (user):** _pending: arcade shows the Playtest badge until cleared._
---

## 5. *Best in Show* — build

| Field | Value |
|---|---|
| Session | `session_018LjyqDHWxgBUfobmZcVBko` (origin: android) |
| Branch | `ccr-c2369b3e-obit4u` → merged to `main` · not yet |
| Model / effort / permissions | `claude-haiku-5-5` (last served `claude-haiku-5-5`) · medium (user asked for lower effort) · auto |
| Prompt | the genre-menu prompt (brief v4), with the user's note to run on lower effort and Haiku |
| Prompt sent | 2026-12-07 05:22 UTC |
| Wall time | in progress · user messages during the build: 1 |
| Cost / tokens | in progress |
| Subagents | none so far; a fresh-eyes playtest subagent is planned for phase 5 (the prompt asks for it) |

**Phase timeline**

| Phase | Commit | UTC | Took |
|---|---|---|---|
| 1. Concept: pitch (3 concepts, C/E/G), uniqueness table, ADR 0001, scaffold | (see git log) | 05:22–06:00 | ~40 min |
| 2. Systems design: pure rules, solver, story package + linter, measured chapters, verifier, unit tests, docs | (see git log) | 05:31–06:15 | ~45 min |

**What cost the most time so far:** building the solver for the sim. Breadth-first search blows up
on placement-heavy boards, so the fix was a deadline (so order matters) plus stored reference
solutions that a replay verifies. That is cheaper than a bigger search.

---

## 6. *Fathom* — build (action, genre H)

| Field | Value |
|---|---|
| Session | `session_018LjyqAd1eTdcJWnfENkjHm` (cloud, started from Android) |
| Branch | `ccr-b7184b9b-ws1e1n` → merged to `main` 2026-12-08 11:42 UTC (merge commit c3a9863; the README's standing permission), `status: playtest` |
| Model / effort / permissions | model id left out of repo files by this session's policy (read it from the session record) · `xhigh` · auto |
| Prompt | "Add a new game that is action rather than puzzle. I don't want to have to read a lot or think a lot. Give me a few options to pick from before you build. The other rules still stand — one hand, audio optional, one prompt (once I select an idea)." Then: the user picked **Fathom** from four options (a pick-list shown before building). |
| Prompt sent / option picked | 2026-12-08 01:09 UTC (session created) / ≈ 01:15 UTC |
| Repos attached | `tschomay/axiom-weaver` read via the git proxy (public; cloned under `/home/user/tschomay/`) |
| Process note | The first user message asked for *options before building*, so the build proper started after the pick. The brief (v4, written for puzzle/story games) was adapted for action: short captions instead of dialogue, difficulty measured with bots instead of solvers, assist = slow enemy time. See `docs/pitch.md` and ADR 0001. |

**Phase timeline** (commit times, UTC):

| Phase | Commit | Time | Took |
|---|---|---|---|
| 1 Concept: four options put to the user; pitch, uniqueness table, ADR 0001, scaffold | (this commit) | ≈ 01:25 | ≈ 10 m after the pick |
| 2–3 Pure sim, 12 depths, five bots, searched balance, Story Package + story↔board linter, 16 unit tests | 1080fa1 | ≈ 01:40 | ≈ 15 m |
| 4 Vertical slice: renderer (instanced creatures, light-pool floor, billboard glows, decals, Hush coil), input, audio, HUD, menus, game loop; shaders compile first run; three tiers + greyscale contrast checked at phone size | 9e4006e | ≈ 02:00 | ≈ 20 m |
| 5 Full build: title with attract bot, depth map + locks, pause, settings (music, sound, caption size, reduced motion, hand, graphics, Calm Seas), upgrade cards + Surprise me, three help tiers, clear/dead/ending/credits, off-screen enemy arrows, coach hints, save | 3929696 | ≈ 02:20 | ≈ 40 m |
| 6 Testing: 16 e2e checks on iPhone 13 and Pixel 7 against a frozen build, including the skilled bot clearing depths 1–3, 4, 8 and 12 through real CDP touch into the ending; shader lint unit tests | 3929696 | ≈ 02:20 | (with 5) |
| 6b Fresh-eyes playtest by a subagent with no code access (it reached depth 3); 12 findings triaged (eight fixed, one partly, one checked and found to be scenery, three left open): hostile shots became hollow rings, reef scenery muted so it is not read as enemies, a first-sparkle tip, 1.2 s grace after a card pick and 1 s after Resume, *Try again* anchored, HUD *Glow* label, translucent captions, locked-depth note, Relaxed assist 0.78 → 0.74; both e2e suites 16/16 on the final build | (this commit) | ≈ 03:25 | ≈ 65 m |
| 7 Register (games.json card + thumb, catalog, lessons, README), Vercel project `fathom`, merge to `main`, production deploys of `fathom` and `one-prompt-arcade` READY, live Playwright checks on emulated iPhone 13 and Pixel 7 against the production URL, arcade card with Playtest badge | c3a9863 (merge) | 11:42 | ≈ 15 m of work after an ≈ 8 h 20 m stall (03:22 → 11:42: the container sat idle until the user's "Try again"; no work was lost, the branch was already pushed) |
<!-- timeline:fathom -->

| Field | Value |
|---|---|
| Final report sent | 2026-12-08 ≈ 11:55 UTC |
| Wall time | ≈ 10 h 45 m (01:09 → ≈ 11:55), of which ≈ 8 h 20 m was the idle stall above. **Active ≈ 2 h 30 m**. User messages during the build: 3 (the prompt, the idea pick, "Try again") |
| Cost / tokens (reported) | $15.55 · in 20,780 · out 506,689 · cache read 64.5 M · cache write 1.09 M · worker epoch 2 (the epoch-1 portion may be missing, so this is a lower bound) |
| Peak context / compactions | 273 k of 400 k at the report / at least 1 (mid-testing) |
| Subagents | one fresh-eyes playtester (general-purpose, no code access, ≈ 19 min, 75 tool calls), as the brief allows. Nothing else was delegated |
| Dev link / user approved ship | none: ships straight to production with the Playtest badge (process v4). The README's standing permission covered the merge to `main` |

**Outcome:** 12 depths (9 survive, 2 boss: Mama Bloom and the Choir, and the Hearth finale), 9 upgrades, 7 enemy kinds plus the 2 bosses; payload 647 KB; first frame 0.7–0.9 s in software GL; draw calls 12 per scene on every tier, triangles 32 k / 44 k / 58 k; sim step ≈ 0.12 ms in a crowd. Balance (32 seeds, assist off): skilled bot 88–100% per depth, 31/32 dives finish; sloppy bot 100/100 then 50–91% (mean 71%), 22/32 finish; still / chase / wander ≤ 8% from depth 3; Relaxed 77–100% and Chill 88–100% (64 seeds). Unit 22/22. E2E 16/16 on iPhone 13 and on Pixel 7, including the touch bot clearing depths 1–3, both bosses and the finale into the credits. Live: 14/14 checks on the two phone profiles and the arcade against the production URLs, console clean, arcade card with the Playtest badge. Fresh-eyes playtest: 12 findings: eight fixed, one partly (idle depth 1 is by design; a first-sparkle tip was added), one was scenery in an enemy hue (muted), three open (pause button in the top corner, landscape nits, no kill counter or hit marker).

**What cost the most time, and what would have saved it:** the look. The first renders were washed-out pastel and Plink was lost in his own glow; fixing it took several rounds (authoring colours in sRGB and lighting in linear, outlining Plink, drawing him last). A greyscale contrast check at every depth from the first render would have found it in one pass. Second: the e2e suite is wall-clock sensitive on a software renderer (one full run timed out in both bot playthroughs and passed when re-run). The stall at the end was the session, not the build.

**Playtest (user):** tested and approved, 2026-12-10 ("I tested and approved it"). No issues reported. Cleared for release: the Playtest badge is removed from the arcade card.

---

## 7. *Leather Hard* — build

| Field | Value |
|---|---|
| Session | `session_018LjyqAxJkZe3K4YAaTDNxB` (origin: android) |
| Branch | `ccr-7097d739-xf16j8` → merged to `main` 2026-12-08 at `e6b1bb5` (a merge with Fathom's `main`); the log commit after it was fast-forwarded to `main` too · `status: playtest` |
| Model / effort / permissions | not recorded in this entry, because the session's model name stays out of files pushed to the repo · `max` · auto |
| Prompt | "Can I get an action game with a claymation style? Other rules for development still hold." |
| Prompt sent | 2026-12-08 01:16 UTC (session created 01:16:46) |
| Final report sent | ≈ 12:05 UTC |
| Wall time | ≈ 10 h 50 m (01:16 → ≈ 12:05), of which ≈ 8 h 23 m was the idle gap (03:22 → 11:45). **Active ≈ 2 h 25 m**. User messages during the build: 1 (the prompt) |
| Cost / tokens (reported) | $8.15 · in 18,391 · out 1,315,592 · cache read 62.9 M · cache write 1.91 M · worker epoch 2 (the session record was last updated at 11:45 UTC, so this is a lower bound) |
| Peak context / compactions | 150 k of 400 k at the last record / at least 1 (the context was summarised once before the 11:45 resume) |
| Dev link / user approved ship | none: ships straight to production with the Playtest badge (process v4). The merge to `main` followed the factory's standing rule (fast-forward or normal merge only) |
| Subagents | none. This harness starts subagents only when the user asks, and the user did not. The fresh-eyes playtest therefore ran in the session, with a written plan, and is labelled self-run in the testing doc. Brief step 5 asks for a subagent, so this is a deviation |

**Phase timeline** (commit times from `git log --date=iso-strict`; "took" is since the previous commit)

| Phase | Commit | UTC | Took |
|---|---|---|---|
| 1. Concept and design: pitch, uniqueness table, ADRs, pure simulation, bots, measured targets | `002c12a` | 01:41 | 25 min (from the session start) |
| 2. Story package, reference solutions, unit tests | `484bd40` | 01:47 | 6 min |
| 3a. Gesture input and three-tier hints, with unit tests | `b0b5daf` | 02:30 | 43 min |
| 3b. Claymation render layer and procedural audio (committed 10 s after 3a; the work ran earlier, uncommitted) | `1d2d7ba` | 02:31 | 10 s after 3a |
| 3c. Game loop, screens, HUD and settings | `836ceed` | 02:39 | 8 min |
| 4. End-to-end suite: 21 checks on iPhone 13 and Pixel 7; the first runs found a sound-off leak and two harness timing faults | `df19548` | 03:12 | 33 min |
| 5. Testing doc; design and ADR brought up to the build | `4325fe5` | 03:14 | 2 min |
| 6. Self-run playtest; HUD captions added after it | `dc725ca` | 03:22 | 8 min |
| — idle gap: no commits or messages from this session (cause not recorded) | — | 03:22 → 11:45 | ≈ 8 h 23 m |
| 7. Register: arcade card and thumbnail, catalog, registry, lessons, brief v5, length note in design.md; Vercel project created | `573567e` | 11:49 | ≈ 5 m after the resume |
| 8. Merge `main` (Fathom) into the branch: five shared files conflicted and were rebuilt with both games kept; production builds of `leather-hard` and `one-prompt-arcade` from `e6b1bb5` (both created 11:55:53, both READY); fast-forward to `main`; live checks on the production game (iPhone 13 and Pixel 7: HTTP 200, title in 1.4 s and 0.8 s, 3 dialogue taps, room 1-1 starts, HUD labels present, 0 errors) and on the arcade card (class `playtest`, Playtest badge, note, link, thumbnail 390 × 425) | `e6b1bb5` | 11:55 | 6 m for the merge and push; ≈ 10 m for the live checks |
| 9. Build-log entry finalised; pushed to the session branch, then fast-forwarded to `main` | (this commit) | ≈ 12:05 | ≈ 10 m |
<!-- timeline:leather-hard -->

**Outcome:** 4 shelves · 16 rooms (12 rooms, three boss rooms, the kiln finale) · unit tests 50/50 · e2e 21/21 on iPhone 13 and Pixel 7 · the good bot clears all 16 rooms in about 110 game-seconds, against the brief's 30–45 minutes; the arcade card says 15–20 minutes, an untimed human estimate (see `projects/leather-hard/docs/design.md` § Length) · tap precision checked on all 952 tiles (worst miss 0.000) · frame rate 28–37 fps on software GL only · production: 0 page errors on both phones; the arcade card shows the Playtest badge and the not-yet-cleared note.

**What cost the most time, and what would have saved it:** the input checks. Real flicks took 200–600 ms, so the swipe checks read as pulls, and the five-tap walk check failed four times in five (a tap beside a slump counted as an attack, and a slump touching Wedge knocked it off its route). Driving the gesture checks with page PointerEvents inside the game's own time windows, and checking route segments against the live state, would have saved most of phase 4 (33 min). The idle stall (03:22 → 11:45, cause not recorded; worker epoch 2 makes a restart likely, unconfirmed) cost the most wall time. Last, the five shared files conflicted with Fathom, which merged to `main` at 11:42 UTC while this branch was being registered; the lesson "re-check the catalog at merge time" in `lessons.md` covers it.

**Playtest (self-run, not by the user):** a self-run playtest on room 1-1 with real taps, a real touch pull and a flick, plus 12 screenshots (`projects/leather-hard/tests/e2e/playtest/`). It found the unlabelled HUD counters, which now have captions. The Vera Vase occlusion is noted and unchanged; see `projects/leather-hard/docs/testing.md`. **Playtest (user):** pending. The badge stays until the user clears the game.

## 8. *A Hundred Skies* — build

| Field | Value |
|---|---|
| Session | `session_018LjyqD8htxSEpB2xLN4a4P` (origin: android) |
| Branch | `claude/lucid-darwin-m14wgt` → fast-forwarded to `main` 2026-12-10 · `status: playtest` |
| Model / effort / permissions | not recorded in this entry, because the session's model name stays out of files pushed to the repo · `medium` · auto |
| Prompt | "Give me another bullet hell game, 10x as long as the last one. Also you can promote the old one in the arcade - I tested and approved it" |
| Prompt sent | 2026-12-10 15:32 UTC (session created 15:32:28) |
| Final report sent | ≈ 21:05 UTC |
| Wall time | ≈ 5 h 35 m, with no idle gap. About 2 h of it was e2e runs in the background, and about 25 min was the balance verifier. User messages during the build: 1 (the prompt) |
| Cost / tokens (reported) | not reported: this session's record carries no `usage` block · worker epoch 1 |
| Peak context / compactions | 400 k window / at least 1 (the context was summarised once, during the e2e phase) |
| Dev link / user approved ship | none: ships straight to production with the Playtest badge (process v4); the merge to `main` follows the factory's standing rule |
| Subagents | none. This harness starts subagents only when the user asks, so the fresh-eyes playtest ran in the session and is labelled self-run |

**Reading "10x as long".** *Fathom* is 30–45 min, so this is 100 skies in 10 acts, with 10 bosses and 10 mid-bosses. It was
measured, not guessed: one sloppy-bot attempt at each sky is 158 min of play, which gives about 3 h for a clean run and 5–7 h with retries.

**Phase timeline** (commit times from `git log --date=iso-strict`; "took" is since the previous commit)

| Phase | Commit | UTC | Took |
|---|---|---|---|
| 0. Fathom cleared for release (Playtest badge removed) | `d97cb74` | 15:34 | 2 min |
| 1. Concept, ADR, pure sim (loops, grazes, beams, strings), 20 enemy kinds, 20 bosses, 100 generated skies, bots, tuner, render, audio, screens | `f0ac788` | 16:13 | 39 min |
| 2. Art pass, Long Wind rework, act 8+ spare ribbon, story lint, balance verifier, unit tests | `104d122` | 16:25 | 12 min |
| 3. Catch-to-clear rule, full re-tune of 100 skies, e2e suite, docs, town rooftops, seamless ground, arcade registration | `ded97da` | 16:45 | 20 min |
| 4. Verification and the self-run playtest: hand-tuning of skies 29, 30 and 72; map tabs, ending captions, cheaper clouds; e2e hardening | `c7e5c07` | 18:25 | 1 h 40 m |
| 5. Touch playthroughs made reliable; e2e 16/16 on both phones; testing doc | `a223505` | 20:48 | 2 h 23 m |
| 6. Build log; fast-forward to `main`; live checks on both phones | (this commit) | ≈ 21:00 | ≈ 15 m |
<!-- timeline:hundred-skies -->

**Outcome:**
- 100 skies, 20 bosses, 8 plants planted and paid;
- unit tests 15/15, story lint passed;
- e2e 16/16 on iPhone 13 and on Pixel 7, including skies 1–2, the Washing Line and the ending flown by real touch;
- balance on unseen seeds:
  - skilled bot 100 % on every sky;
  - sloppy bot lowest 31 % (skies 80, 91, 93, 99), with act means within 12 points of target;
  - still and wander bots 0 %;
  - Kind Wind lowest 75 %;
- payload 675 KB; first frame 0.7–0.9 s; 9–25 draw calls on a normal sky, budget 90.

**What cost the most time, and what would have saved it:**
- **The touch playthroughs (≈ 2 h).** Under software GL (10–14 fps) the bot's round trip was 2–3 sim steps, which in the pure sim alone costs the skilled bot ribbons. On top of that, the driver lifted the thumb whenever its target left the glass, so the kite froze and was hit. Modelling the driver's latency in the pure sim first (five lines of code) would have found both in minutes.
- **The balance verifier.** It found what the tuner could not: skies that could be won by dodging alone, a boss too fast to orbit, and lucky tuning seeds. That led to the catch-to-clear rule and a full re-tune. Running the naive bots before tuning would have saved one tuning pass. Both lessons are in `lessons.md`.

**Playtest (self-run, not by the user):** see `projects/hundred-skies/docs/testing.md`. It found the act-tab overflow, the settings overflow, the ground seam, the noisy rooftops, the Monsoon's line over the ending, and a one-frame clear on a tier change, and all of them were fixed. **Playtest (user):** pending. The badge stays until the user clears the game.

## 8a. *A Hundred Skies* — rework as a steampunk shooter

| Field | Value |
|---|---|
| Session | `session_018LjyqD8htxSEpB2xLN4a4P` (the same session, resumed) |
| Branch | `claude/lucid-darwin-m14wgt` → merged to `main` 2026-12-12 · `status: playtest` |
| Model / effort / permissions | not recorded in this entry (as for #8) · `medium` · auto |
| Prompt | "I don't like the kite mechanic. Can you make it a shooter like the jellyfish game? It's ok that the mechanic is repeated. Just pick a different style, like steam punk or space or something." |
| Prompt sent | 2026-12-11 23:46 UTC, per the session record |
| Final report sent | ≈ 06:00 UTC on 2026-12-12 |
| Wall time | ≈ 6 h. The session record's timestamps for the first half hour look compressed, so this is approximate. About 4 h was background compute: four tuning passes (one lost to a container restart), two full balance checks and the e2e runs. One context compaction. User messages: 1 (it was delivered again after the restart) |
| Subagents | none (as for #8) |

**What changed, and what stayed.**
- **Kept:** the title, the URL, the arcade slot, 100 generated skies in ten acts, 20 bosses with their phase scripts, the
  bots' planner, the tuner, the five-bot verifier, the e2e harness and the save shape. The bullet patterns stayed, with
  one exception (below).
- **Replaced:**
  - **The verb:** Fathom's, by the user's waiver. Drag to fly, the gun fires itself, hold still for a steam burst, and fly
    through cogs to level up and pick one of three fittings.
  - **The look:** a brass toon shader, the *Kettle*, and clockwork versions of all 21 kinds and 20 bosses.
  - **The sound:** a steam calliope.
  - **The story:** Wren, the Kettle, Pim's pigeon notes, and the Monsoon Engine.
- **New:** the build lasts one act. Each act starts with a free fitting per act already flown, so a sky's difficulty is
  measurable as (sky, kit). The tuner and the verifier fly whole act chains.

**Phase timeline** (commit times)

| Phase | Commit | UTC |
|---|---|---|
| 1. Shooter sim, steampunk art, audio, UI, story, chain tuner and verifier, e2e updates, docs (work in progress) | `637cc27` | 00:31 |
| 2. Tune pass 2 with the unified knob; boss HP fitted per boss; full-height Organ curtains | `2d75cb7` | 01:15 |
| 3. Tune pass 3 (after the restart); the tuner now saves after every sky | `d1df9b0` | 01:57 |
| 4. Verifier: a parked ship won 12 skies. A burst now cools the boiler | `dd77fd6` | 02:41 |
| 5. Re-tune on 24 seeds (16 left acts 6–8 easy) | `d531b92` | 03:35 |
| 6. A parked Kettle draws aimed fire; balance passes; design numbers | `29fa021` | 04:27 |
| 7. e2e on both phones, docs, registry, merge, live checks | (this commit) | ≈ 05:50 |

**Outcome:**
- unit tests 16/16 and the story lint pass;
- e2e 17/17 on iPhone 13 and 17/17 on Pixel 7, including skies 1–2, the Signal Line and the mooring flown by
  real touch;
- balance on unseen seeds:
  - skilled bot 100 % on every sky;
  - human-bot act means all within 12 points of target, and the hardest skies at 38 %;
  - still and wander bots 0 % from sky 3 on, with one documented exception (wander on sky 12);
  - Kind Wind lowest 50 %;
- one sloppy attempt at every sky is 221 min, so a full run is about 4–6 h;
- payload 690 KB.

**What cost the most time, and what would have saved it:**
- **Tuning (four passes, ≈ 3 h of compute).**
  - Pressure alone could not make a well-armed sky hard, so the knob now scales HP too above 2.
  - Late bosses were too long, so boss HP is fitted to a fight length first.
  - 16 seeds let the search settle on lucky seeds.
  - One pass was lost to a restart.
  - Fitting boss HP before tuning, and saving after every sky, would have saved about two passes. See `lessons.md`.
- **The naive bots, again.** A parked turret beat 12 skies. It took two rules (the boiler cools, and a parked ship draws
  aimed fire) to close that without changing active play. Running the still bot once on the first chain, before any
  tuning, would have found it in minutes.

**Playtest (self-run, not by the user):** screenshots of skies 3, 25, 50 and 87, every act's render check, the cards, the
ending and the credits on both phones. It found and fixed four things:
- puffs drawn in confetti colours;
- captions over the boss bar;
- a pause button squashed by a deleted CSS rule;
- the Organ's curtain stopping mid-sky.

**Playtest (user):** pending. The badge stays.
