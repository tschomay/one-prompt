# Game factory: "build another game"

This folder turns one successful one-prompt game into a repeatable pattern. When the user says
**"build another game"** (or anything like it), follow this file. You need no other input.

| File | What it is |
|---|---|
| [`brief.md`](brief.md) | **The prompt you are executing.** The original prompt + amendments from playtesting. Treat it as the user's message. |
| [`original-prompt.md`](original-prompt.md) | The user's original single prompt, verbatim, for the record. |
| [`lessons.md`](lessons.md) | What building and playing game #1 taught: what to keep, what to fix, and the rules that follow. |
| [`catalog.md`](catalog.md) | Every game built so far, fingerprinted, plus the uniqueness rules. |
| [`../projects/arcade/`](../projects/arcade/) | The game selector site. Every game gets a card. |

## The procedure

1. **Read** `brief.md`, `lessons.md` and `catalog.md` in full. Skim the existing games' `docs/`
   (pitch, design, puzzles, testing) to know what's taken and what quality bar was hit.
2. **Do not touch existing games.** Nothing under `projects/<existing-game>/` changes. Shared
   improvements are written fresh in the new game. The only shared files you edit are
   `projects/README.md`, `projects/arcade/games.json` (+ a thumbnail), and
   `game-factory/catalog.md` (and `lessons.md` if you learn something new).
3. **Attach `tschomay/axiom-weaver`** with `add_repo` (read access is enough) and read its
   `CONTEXT.md` and docs for the Story Package discipline. Game #1's adaptation is described in
   `projects/sun-who-kept-a-shadow/docs/story.md` and ADR 0004 there.
4. **Execute the brief's development cycle**, phase by phase, committing and pushing at the end of
   each phase on the session's branch. Concept phase includes the uniqueness table against the
   catalog.
5. **Deploy** (below), verify the live URL, then **Finish** (below).
6. **Report** to the user: the URL, the arcade URL, how to play, what you're proudest of, known
   issues, and how the new game differs from every earlier one. Remind them to merge the branch to
   `main` so the next session sees the new game in the catalog.

## Deploy (how game #1 did it)

Each game is its own Vercel project in the user's Vercel team, Git-connected to
`tschomay/one-prompt`, deployed from the session branch with the Vercel MCP tools:

1. `create_project` with `name: <game-folder-name>`, `framework: "vite"`,
   `rootDirectory: "projects/<game-folder-name>"`, `gitRepository: {type: "github", repo:
   "tschomay/one-prompt"}`. Add a `vercel.json` in the game folder (copy the shape from
   `projects/sun-who-kept-a-shadow/vercel.json`: `npm ci`, `npm run build`, `dist`, immutable
   asset caching).
2. Push the branch, then `create_deployment` with `name`/`project` = the project,
   `gitSource: {type: "github", org: "tschomay", repo: "one-prompt", ref: <branch>, sha:
   <commit>}`, `target: "production"`. Poll `get_deployment` until `READY`; on `ERROR`, read the
   build logs.
3. The production URL is `https://<project-name>.vercel.app`. Run the Playwright live checks
   against it (emulated iPhone + Android).

If the Vercel tools aren't available in the session, say so in the report and leave the build
ready to deploy (static `dist/`).

## Finish: register the game

1. **Arcade:** add an entry to `projects/arcade/games.json` (fields documented in
   `projects/arcade/README.md`) and a portrait thumbnail at
   `projects/arcade/thumbs/<game-folder-name>.jpg` (390×425: the title screen at phone size, cropped above its menu buttons, works
   well). Commit, push, and redeploy the `one-prompt-arcade` Vercel project the same way as above
   (it's a static site with no build step). Verify the new card links to the live game.
2. **Catalog:** add the game's fingerprint to `catalog.md` with every heading filled in,
   including *Signature elements now taken* and any pitched-but-not-built concepts.
3. **Registry:** add the game to `projects/README.md`.
4. **Lessons:** if you hit a new class of problem, add it to `lessons.md` with the rule that
   follows, and fold the rule into `brief.md` marked with the next version tag.

## The road ahead (context, not instructions)

The user's plan: build a few games from these docs → turn this into a skill → build an
axiom-weaver-style harness for one-prompt game development → generalize beyond one-handed
puzzle-adventures to free-form game descriptions. Keep notes in `lessons.md` that would help
those later steps (what was repeatable, what needed judgment, what a harness should check
automatically).
