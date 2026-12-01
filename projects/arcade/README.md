# One Prompt Arcade

The game selector: one page listing every game built from [`game-factory/brief.md`](../../game-factory/brief.md).

- **Live:** <https://one-prompt-arcade.vercel.app>
- Static site, no build step: `index.html` reads `games.json` at load and renders a card per game,
  plus a placeholder card for the next one.

## Adding a game

Append an object to `games.json` and add a portrait thumbnail to `thumbs/`:

| Field | Example | Notes |
|---|---|---|
| `id` | `"sun-who-kept-a-shadow"` | Same as the folder under `projects/`. |
| `number` | `1` | Order of creation; cards sort by it. |
| `title` | `"The Sun Who Kept a Shadow"` | |
| `logline` | one sentence | What you do, in the player's terms. |
| `url` | `"https://sun-who-kept-a-shadow.vercel.app"` | Live production URL. |
| `thumb` | `"thumbs/<id>.jpg"` | 390×425: the title screen at phone size, cropped above its menu buttons. Keep under ~60 KB. |
| `accent` | `"#f2b45a"` | Play-button colour, from the game's palette. |
| `chapters`, `puzzles`, `minutes`, `built` | `5`, `19`, `"30–45"`, `"2026-11-30"` | |
| `tags` | `["light & shadow", "garden diorama"]` | Three short tags: mechanic, setting, tone. |

Commit on the session branch; it ships to production when the branch is merged to `main`. The game's own folder is never touched.

## Deploy

Vercel project `one-prompt-arcade`, Git-connected to `tschomay/one-prompt`, root directory
`projects/arcade`, no framework, no build, output `.` (see `vercel.json`). Production deploys
automatically from `main`; every other branch gets a preview at
`https://one-prompt-arcade-git-<branch>-tschomay.vercel.app` (behind Vercel Authentication; use a
share link to view it on a phone — see `game-factory/README.md` § "Deploy").
