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
6. **Register the game** (§ "Register the game") with `"status": "playtest"` on its arcade card,
   so the card, catalog and registry ship together with the game.
7. **Ship to production, tagged for playtest** (§ "Deploy"): merge the session branch to `main`,
   verify the live game and the arcade, and send the user the production link with how to play,
   what you're proudest of, known issues, and how the new game differs from every earlier one.
   The game is live but wears a *Playtest* badge in the arcade. End your turn.
8. **Iterate on feedback** if the user asks for changes: fix on a session branch and merge to `main`
   again (each merge redeploys production).
9. **Clear for release when the user says so** ("cleared", "release it", "good to go", …): remove
   `"status": "playtest"` from the game's `games.json` entry, push to `main`, confirm the arcade
   redeployed without the badge, and finish the build-log entry with the verdict.

## Deploy: straight to production, tagged for playtest  **[v4]**

The user's rule (2026-12-06): *new games deploy to the arcade directly, with a tag until the user has
played them and cleared them for release.* So there are no dev links any more: every new game goes to
production from `main`, and the arcade card carries `"status": "playtest"`, which renders a yellow
**Playtest** badge and a "not yet cleared" note. The user's request to build a game is the permission
to merge that game's branch into `main` (fast-forward or a normal merge commit; never force-push
`main`). Nothing else on `main` is changed along the way.

Each game is its own Vercel project in the user's Vercel team (`team_BBjSHVmgUVnkSIjrgeOw9tcU`),
Git-connected to `tschomay/one-prompt`; production deploys come from `main` via the Git integration.

**First deploy of a new game**
1. Add `projects/<game>/vercel.json` (shape: `npm ci`, `npm run build`, `dist`, immutable asset
   caching).
2. `create_project` with `name: <game>`, `framework: "vite"`, `rootDirectory: "projects/<game>"`,
   `gitRepository: {type: "github", repo: "tschomay/one-prompt"}`,
   `ssoProtection: {deploymentType: "all_except_custom_domains"}`. Check `list_project_domains` for
   the real production domain (`<game>.vercel.app` may be taken → `<game>-<suffix>.vercel.app`) and
   use that in `games.json`.
3. Push the session branch (Vercel builds a preview — useful for a pre-merge smoke test with
   `web_fetch_vercel_url`), then merge to `main` and push. Confirm with `list_deployments`
   (`target: production`, the merge sha) that the game and `one-prompt-arcade` are `READY`; if the
   game project was created after the push and no production build appears, `create_deployment` with
   `gitSource: {type: "github", org: "tschomay", repo: "one-prompt", ref: "main", sha: <sha>}` and
   `target: "production"`.
4. Run the Playwright live checks (emulated iPhone + Android) against the production URL and check
   the arcade shows the card with its Playtest badge.

**Clearing for release:** delete the `status` field from the entry, commit "Clear <game> for
release", push `main`, confirm the arcade's production deploy is `READY`.

If the Vercel tools aren't available in the session, say so and leave the build ready to deploy
(static `dist/`).

## Register the game

Do this on the session branch before merging, so it ships in the same merge.

1. **Arcade:** add an entry to `projects/arcade/games.json` with `"status": "playtest"` (fields in
   `projects/arcade/README.md`; `url` = the production URL) and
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
- **When sending the report, and again when the game is cleared:** `get_session` again for cost, tokens,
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
