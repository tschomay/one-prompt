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
| 2 | Build *Makeweight* | 2026-12-01 | claude-opus-5-5 · xhigh | in progress | — | 1 ("Build another game") | in progress |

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
| Branch | `ccr-681d11c2-zignsg` → merged to `main`: not yet |
| Model / effort / permissions | `claude-opus-5-5` (last served the same) · `xhigh` · auto |
| Prompt | "Build another game" |
| Prompt sent / final report sent | 2026-12-01 05:32:12 UTC (session created) / — |
| Wall time | — · user messages during the build: 0 |
| Cost / tokens (reported) | — |
| Peak context / compactions | — |
| Subagents | — |
| Repos attached | `tschomay/axiom-weaver` **denied** by the auto-mode permission classifier; used game #1's documented adaptation (`docs/story.md`, ADR 0004, `story-lint.js`) as the Story Package reference instead |
| Dev link given / user approved ship | — / — |

**Phase timeline** (commit times, UTC; duration since the previous milestone):

| Phase | Commit | Time | Took |
|---|---|---|---|
| 1 Concept (3 pitches + uniqueness table, scaffold, ADR 0001) | `90f93d7` | 05:47 | 15 m |
| 2 Story Package + story↔board linter | `1fb6b19` | 06:46 | 59 m (written in parallel with phase 3's design search) |
| 3 Rules, solver, naive agent, design search, 19 verified puzzles, first playable | `9acbdb5` | 06:50 | 4 m after phase 2 (≈ 1 h of search tooling overlapped with it) |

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
