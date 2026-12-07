# Mothproof

A one-handed 3D phased tower defense for phones. **Play:** <https://mothproof.vercel.app>

You are Tuppence, a night mender mouse. A moth-eaten twelve nights guard the Good Quilt. Tap a tool, tap a patch,
press **Night falls**, and watch the wave play itself. Defenders are also walls: grubs path-find around them, so
building is routing. The last night isn't won by fighting.

- **Genre:** E, phased tower defense (brief v4). No reflexes, one thumb, handedness mirroring, captions, reduced
  motion, graphics tiers, 3-tier hints (tier 3 is a real planner), undo, re-plan, restart: no softlocks.
- **Tech:** Three.js 0.187 + Vite 7; every model, texture, shader, sound and tune is generated in code. ~0.65 MB JS.
- **Docs:** [`docs/pitch.md`](docs/pitch.md) · [`docs/story.md`](docs/story.md) · [`docs/design.md`](docs/design.md) ·
  [`docs/solutions.md`](docs/solutions.md) · [`docs/testing.md`](docs/testing.md) · [`docs/adr/`](docs/adr/)

```
npm ci
npm run dev          # play locally
npm run check        # story lint + unit tests (incl. balance certification)
npm run build && npm run preview
URL=http://localhost:4173/ node tests/e2e/playthrough.cjs "iPhone 13"   # bot plays all 12 nights by touch
node scripts/balance.mjs   # planner vs random vs "sensible" win rates per night
```
