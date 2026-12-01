## Agent skills

### Issue tracker

Issues live as GitHub Issues on this repo, operated via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context layout — `CONTEXT.md` + `docs/adr/` at the repo root, created lazily as terms and decisions resolve. See `docs/agents/domain.md`.

### Games ("build another game")

When asked to build another game (or a new one-prompt game), follow [`game-factory/README.md`](./game-factory/README.md): it holds the brief to execute, the lessons from earlier games, the catalog every new game must be unique against, and how to register the game in the arcade. Never modify an existing game under `projects/` while doing so.
