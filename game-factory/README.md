# Game factory: "build another game"

This folder turns one successful one-prompt game into a repeatable pattern. When the user says
**"build another game"** (or anything like it), follow this file. You need no other input.

| File | What it is |
|---|---|
| [`brief.md`](brief.md) | **The prompt you are executing.** The original prompt + amendments from playtesting. Treat it as the user's message. |
| [`original-prompt.md`](original-prompt.md) | The user's original single prompt, verbatim, for the record. |
| [`lessons.md`](lessons.md) | What building and playing game #1 taught: what to keep, what to fix, and the rules that follow. |
| [`catalog.md`](catalog.md) | Every game built so far, fingerprinted, plus the uniqueness rules. |
| [`build-log.md`](build-log.md) | Time, cost, model and phase timeline of every build, plus the user's playtest verdict. |
| [`../projects/arcade/`](../projects/arcade/) | The game selector site. Every game gets a card. |

## The procedure

1. **Read** `brief.md`, `lessons.md` and `catalog.md` in full. Skim the existing games' `docs/`
   (pitch, design, puzzles, testing) to know what's taken and what quality bar was hit.
2. **Do not touch existing games.** Nothing under `projects/<existing-game>/` changes. Shared
   improvements are written fresh in the new game. The only shared files you edit are
   `projects/README.md`, `projects/arcade/games.json` (+ a thumbnail), and
   `game-factory/catalog.md`, `game-factory/build-log.md` (and `lessons.md` if you learn something new).
3. **Attach `tschomay/axiom-weaver`** with `add_repo` (read access is enough) and read its
   `CONTEXT.md` and docs for the Story Package discipline. Game #1's adaptation is described in
   `projects/sun-who-kept-a-shadow/docs/story.md` and ADR 0004 there.
4. **Track the build** (see § "Track the build"): call `get_session` now and start this build's
   entry in [`build-log.md`](build-log.md).
5. **Execute the brief's development cycle**, phase by phase, committing and pushing at the end of
   each phase on the session's branch. Concept phase includes the uniqueness table against the
   catalog. Append each phase to the build-log timeline as you commit it.
6. **Register the game on the branch** (§ "Register the game"), so the arcade card, catalog and
   registry ship together with the game.
7. **Dev link, then stop** (§ "Deploy"): deploy a preview, verify it, and send the user the dev
   link with how to play, what you're proudest of, known issues, and how the new game differs from
   every earlier one. **Do not merge to `main` yet.** End your turn and wait for their playtest.
8. **Iterate on feedback** if the user asks for changes: fix on the same branch; each push makes a
   new preview, so send a fresh dev link.
9. **Ship when the user says so** ("ship it", "looks good, merge", …): merge to `main`, verify
   production, finish the build-log entry, and report the production and arcade URLs.

## Deploy: dev link first, `main` is production

Each game is its own Vercel project in the user's Vercel team (`team_BBjSHVmgUVnkSIjrgeOw9tcU`),
Git-connected to `tschomay/one-prompt`. **Production deploys come only from `main`**, via Vercel's
normal Git integration — never point a production deployment at a session branch. Session
branches get **preview** deployments, which are the dev links the user playtests.

**First deploy of a new game**
1. Add `projects/<game>/vercel.json` (copy the shape from
   `projects/sun-who-kept-a-shadow/vercel.json`: `npm ci`, `npm run build`, `dist`, immutable
   asset caching).
2. `create_project` with `name: <game>`, `framework: "vite"`, `rootDirectory: "projects/<game>"`,
   `gitRepository: {type: "github", repo: "tschomay/one-prompt"}`,
   `ssoProtection: {deploymentType: "all_except_custom_domains"}` (same as the other projects).
   Production branch is the repo default (`main`).
3. Push the session branch. Vercel builds a **preview** for it automatically. If none appears
   within a couple of minutes (the project was created after the push), call `create_deployment`
   with `project: <game>`, `gitSource: {type: "github", org: "tschomay", repo: "one-prompt", ref:
   <branch>, sha: <commit>}` and **no `target`** (that means preview). Poll `get_deployment`
   until `READY`; on `ERROR` read the build logs.

**The dev link**
- The stable preview URL for a branch is
  `https://<game>-git-<branch-name>-tschomay.vercel.app` (it always points at the branch's latest
  preview). Previews are behind Vercel Authentication, which a phone browser usually isn't
  logged into. So give the user a **shareable link**: `get_access_to_vercel_url` on the preview URL
  returns it with a `_vercel_share` token (valid 23 h). Use `patch_url_protection_bypass` with a
  `ttl` (e.g. 7 days) if a longer playtest is expected. Never turn off the project's protection to
  do this.
- Run the Playwright live checks (emulated iPhone + Android) against the preview before sending
  the link. Your own automated checks can use `web_fetch_vercel_url` or the share link.
- The arcade's preview for the same branch shows the new card, but its Play link points at the
  game's production URL, which doesn't exist until you ship; send the game's dev link directly.

**Shipping**
1. Only after the user approves: `git fetch origin main`, merge the session branch into `main`
   (fast-forward if possible, otherwise a normal merge commit; never force-push `main`), push.
   The user's approval in chat is the permission to push `main` for this game.
2. Vercel deploys production for the game and the arcade from that push. Confirm with
   `list_deployments` (`target: production`, the merge sha) that both are `READY`, then rerun the
   live checks against `https://<game>.vercel.app` and `https://one-prompt-arcade.vercel.app`.

If the Vercel tools aren't available in the session, say so and leave the build ready to deploy
(static `dist/`).

## Register the game

Do this on the session branch before sending the dev link, so it ships in the same merge.

1. **Arcade:** add an entry to `projects/arcade/games.json` (fields in
   `projects/arcade/README.md`; `url` = the future production URL `https://<game>.vercel.app`) and
   a portrait thumbnail at `projects/arcade/thumbs/<game>.jpg` (390×425: the title screen at phone
   size, cropped above its menu buttons).
2. **Catalog:** add the game's fingerprint to `catalog.md` with every heading filled in,
   including *Signature elements now taken* and any pitched-but-not-built concepts.
3. **Registry:** add the game to `projects/README.md`.
4. **Lessons:** if you hit a new class of problem, add it to `lessons.md` with the rule that
   follows, and fold the rule into `brief.md` marked with the next version tag.

## Track the build

Every build keeps an entry in [`build-log.md`](build-log.md) (template at its bottom):
- **At the start:** `get_session` (no id) for the session id, model, effort, origin; note the
  prompt time.
- **At every phase commit:** add a timeline row (phase, commit, UTC time, how long it took).
- **When sending the dev link, and again when shipping:** `get_session` again for cost, tokens,
  context and worker epoch; record wall time and the number of user messages.
- **After the user playtests:** record their verdict and issues in the entry, and turn each issue
  into a lesson (`lessons.md`) and, where it generalizes, a brief amendment.
- Close with one line: *what cost the most time, and what would have saved it.* That line is the
  raw material for the future skill and harness.

## The road ahead (context, not instructions)

The user's plan: build a few games from these docs → turn this into a skill → build an
axiom-weaver-style harness for one-prompt game development → generalize beyond one-handed
puzzle-adventures to free-form game descriptions. Keep notes in `lessons.md` that would help
those later steps (what was repeatable, what needed judgment, what a harness should check
automatically).
