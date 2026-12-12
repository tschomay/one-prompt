# Lessons from game #1 (*The Sun Who Kept a Shadow*)

Two sources: what the build itself taught (from its docs, ADRs and testing logs in
`projects/sun-who-kept-a-shadow/`), and the user's feedback after playing it on a Galaxy S24.
Each lesson ends with the rule a new build follows. The rules are also folded into
[`brief.md`](brief.md).

## What the user said

> - There is a bug with high graphics where a black box flickers around Dot. You likely won't see
>   it on a screen shot because it's flickering. I'm on a Galaxy S24.
> - Sometimes it's hard to move Dot to a square behind Ambrose without selecting Ambrose instead.
> - On low, the graphics aren't very good. I'd like to see better.
> - The story and scene don't always align. For example, somewhere in chapter 1 Dot is told to go
>   through the garden gate, but there isn't a gate on the board, just some random square to go
>   to. It isn't really clear why Dot has to navigate these mazes and get to the goal square in
>   general.
> - The sound is delightful, well done.
> - The puzzles are generally a bit too easy. Chapter 4 got better but still seemed a bit
>   simplistic.

Overall verdict: *"The game is great!"* — keep what worked (below), fix the classes of problem
above.

---

## Keep doing (this worked)

- **The mechanic, the art direction and the story are the same idea.** The winning pitch was the
  one where the verb (moving light), the look (stylized lighting) and the theme (protector who is
  also the danger) were one thing. Score every pitch on this.
- **The ending is a move, not a cutscene.** The last action was the one the game had trained the
  player to fear. Aim for an ending the player performs.
- **Procedural audio was a hit.** FM-bell + pad score per chapter, a recurring leitmotif for the
  protagonist (title, chapters, climax, credits), filter that opens with game state, every SFX
  with a visual twin, character voice blips under captions. Keep that *level* of care — but
  compose a different palette of instruments and a different musical idea each game (uniqueness).
- **Rules are one pure module** (`src/logic/`) shared by the game, a BFS solver, the hint
  system, unit tests and the playthrough bot. This is what made "verify every puzzle", "tier-3
  hint from the player's current state" and "bot plays via touch" cheap. Do it again.
- **Make what the eye sees agree with what the rules say.** ADR 0002: logic used majority tile
  coverage (16 rays) instead of a single centre ray because the eye disagreed with the centre
  ray; the rendered shadows came from invisible proxies that were *exactly* the rule shapes; an
  overlay stated the truth where the picture was ambiguous; a script flagged solution-path tiles
  in the ambiguous band. Whatever your mechanic, find its "ambiguous band" and engineer it away.
- **Discrete rule states, continuous presentation.** Smooth animation for pleasure; rules
  evaluated at discrete stops so the state space is finite and solvable.
- **Blocking, not failing.** The world refuses an illegal move (with a visible, audible flinch)
  rather than killing the protagonist. Fear without punishment.
- **Three-tier hints, tier 3 computed live by the solver** from the player's current state, and
  it detects dead-end states and points to Undo — that's how "no softlocks" is enforced.
- **Story Package from `tschomay/axiom-weaver`, baked.** Fabula → ordered beats bound to game
  triggers → pre-written lines in one JSON file, with a plant/payoff linter
  (`plant_after_payoff`, `plant_not_declared`, `hidden_fact_leaked`, `dropped_setup`). Running
  gags that pay off as mechanics (Gloria's one lean) landed well. Reuse the linter design.
- **Vertical slice critique was worth it.** The honest first-pass review found the most
  important thing on screen (the shade overlay) was literally invisible. Always screenshot,
  then critique as a stranger.
- **The fresh-eyes playtest subagent found real P1s** (unclear goal, wrong refusal reasons,
  stuck selection, camera not returning). Keep it, and give it the new questions below.
- **Performance by construction:** one shadow-casting light, merged static meshes per material
  (322 → 115 draw calls), a hand-rolled post chain instead of `EffectComposer`/UnrealBloom,
  title menu interactive before the 3D scene finishes building, ~0.8 MB payload with no assets.
- **Everything generated in code, system fonts only.** Zero downloads besides the JS bundle.
- **Deploy** is a Vercel project per game, Git-connected to `tschomay/one-prompt`, root directory
  `projects/<name>`, framework Vite. Game #1 pushed production straight from its session branch;
  the user then asked for the normal flow instead: **previews from session branches as dev links
  for playtesting, production only from `main`**, merged when the user approves. See
  [`README.md`](README.md) § "Deploy". Game #1's Vercel project was created without a Git
  link (deploys were API calls only), so it never auto-deploys; create every project *with*
  `gitRepository` and confirm a preview appears after the first push.

## Fix: puzzle difficulty

**What happened.** The 19 puzzles had shortest solutions of 2–9 actions and 14–1,517 reachable
states; Chapters 1–3 never exceeded 124 states. The fresh-eyes playtester "solved every puzzle it
tried — several on its first plan" and the build treated that as success. It was the warning.

**Rules for the next game.**
1. **Measure difficulty with the solver, not vibes.** For every puzzle record: shortest solution
   length, reachable states, number of dead-end states (reachable states from which the goal is
   unreachable), and the **naive-agent result** — a greedy agent that always takes the move that
   looks most like progress (e.g. closest to the goal, or "use the new mechanic") must *fail* every
   puzzle after each chapter's first one. A puzzle a greedy agent solves teaches nothing.
2. **Targets** (tune to the mechanic, but write them down in `docs/puzzles.md` and enforce them in
   the verify script):
   - Chapter openers: one insight, may be easy — that's the tutorial.
   - Mid-chapter: shortest solution ≥ 6 actions, at least one tempting dead end.
   - Chapter finales: need **two or more insights combined**, shortest solution ≥ 10 actions,
     several hundred+ reachable states, a red herring that looks like the answer.
   - Final chapter: the hardest puzzles in the game *before* the emotional payoff, which can be
     easier because it's a performance.
3. **Order matters as much as moves.** Prefer puzzles where the right actions in the wrong order
   fail (resource consumed, path closed, tool used up). Irreversible state changes create depth.
4. **Search for designs instead of hand-placing them.** Game #1 had an `explore-designs` script;
   go further: generate candidate layouts, score them by the metrics above, and keep the ones
   with the best "insight per square inch". Hand-polish after.
5. **Playtester protocol:** the fresh-eyes agent writes its plan before acting, then reports per
   puzzle whether the first plan worked. If more than ~a third of puzzles in the back half fall
   to the first plan, make them harder and re-test.
6. Keep the kindness elsewhere: undo, restart, 3-tier hints (tier 3 = solver's next step), never
   a fail state. Hard puzzles + great hints beats easy puzzles.

## Fix: story ↔ board alignment

**What happened.** Dialogue said "go through the garden gate", but the board had no gate — just a
moon-stone goal tile. More generally, it wasn't clear *why* Dot crossed each maze.

**Rules for the next game.**
1. **Every puzzle has a diegetic purpose** stated in its intro beat: who/what is waiting there,
   what is being fetched, delivered, rescued, reached, repaired. Write it in the puzzle's entry in
   `docs/puzzles.md` as *Why we cross this board*.
2. **The goal is a named physical object in the world** that changes per puzzle and matches the
   story (a gate that swings open, a lantern that's lit, a friend who's reached). One generic
   goal marker for 19 puzzles reads as "random square". A consistent *visual language* for goals
   is fine; a single generic object is not.
3. **Dialogue ↔ level lint.** Every level declares its `props` with story names (`gate`,
   `well`, `bridge`…). Every beat that names a prop or place references it by id; the linter fails
   if a referenced prop is missing from the level it plays in, or if a beat bound to a puzzle
   never mentions that puzzle's goal object.
4. **Screenshot review checks it:** for each puzzle's opening screenshot, the reviewer reads the
   intro lines and points at each named object. Anything named but not visible is a bug.
5. **The mechanic should explain the journey.** Pitch-time question: *why does this character
   have to cross these boards, in this way, now?* If the answer is "because it's a puzzle game",
   the concept isn't finished.

## Fix: input (tap targets)

**What happened.** At the game's 52° camera, Ambrose (a big tortoise) visually covered the tile
behind him. `tap()` tested character pick meshes *before* the ground, so a tap on the tile behind
him selected Ambrose instead of moving Dot.

**Rules for the next game.**
1. **Ground first when the ground is a legal move.** Resolve a tap to the ground cell under the
   finger (ray vs ground plane) *and* to any character hit. If the ground cell is a legal move
   for the active actor, do the move; select the character only when the tap is on the
   character's own cell or no legal move exists there. Selecting characters by their cell (or a
   footprint ring) is more predictable than by their mesh silhouette.
2. **Don't let tall things hide tappable things.** Keep tall characters/props out of the cells
   directly in front of tappable cells, fade/cut away occluders near the finger, or raise the
   camera angle. Check it in the screenshot review.
3. **Tap-precision test in e2e:** for every scene, tap the screen-space centre of every legal
   cell (including cells partly covered by meshes) and assert the intended action happened.
   Also tap near cell edges. The playthrough bot alone doesn't catch this, because it taps
   wherever is easiest.
4. Fat-finger tolerance: snap to the nearest *legal* target within ~0.4 cells when the exact cell
   is illegal.

## Fix: rendering (black box flicker on High, Galaxy S24)

**What happened.** On the High tier only, a black box flickered around Dot on a Galaxy S24.
Screenshots and headless SwiftShader never showed it. High is the only tier with 4× MSAA on the
**half-float** HDR scene target (`post.js` `rtType = HalfFloatType`, `samples: msaa`) and it feeds
bloom/tilt-shift blurs. The signature — a *box*, flickering, around the brightest/glossiest
object — is the classic NaN/Inf propagation pattern: one bad HDR pixel (a specular or emissive
term overflowing half-float's 65504 max, or `pow`/`normalize`/divide on a zero or negative input
in a custom shader, e.g. Dot's rim/star shader) survives the MSAA resolve and the blur kernel
smears it into a rectangle, which turns black after tone mapping. Mobile GPUs differ from desktop
in half-float precision and NaN handling, so it appears on some phones only. (Root cause not
confirmed on device; game #1 is intentionally left unchanged.)

**Rules for the next game.**
1. **Sanitize every HDR output.** In every custom material shader: guard `pow` with `max(x, 0.0)`,
   `normalize` with a length check, divisions with an epsilon; clamp final fragment colour to a
   sane max (e.g. `min(c, vec3(64.0))`). In the first post pass (bright-pass / downsample) replace
   NaN/Inf with 0 (`c = any(isnan(c)) || any(isinf(c)) ? vec3(0.0) : c;` — WebGL2 GLSL ES 3.0).
2. **HDR sanity test:** render every scene (each tier) to a float target in Playwright, read the
   pixels back, fail on NaN/Inf or values above the clamp.
3. **Prefer stable over clever on the High tier:** if MSAA + half-float is used, test it with the
   above; consider FXAA/SMAA-style post AA instead of MSAA on float targets.
4. **Flicker doesn't show in screenshots** — record a short frame sequence (e.g. 30 frames) around
   animated characters and diff them for sudden dark blocks.
5. Ship a hidden `?debug=1` overlay (tier, DPR, GPU renderer string via
   `WEBGL_debug_renderer_info`, frame time) so the user can report what their phone is running.

## Fix: the Low tier looked bad

**What happened.** Low = pixel ratio 1 on a DPR-3 phone (very soft), no bloom, no tilt-shift,
1024 shadow map — the look depended on post effects, so removing them removed the look. The
quality governor also only ever steps *down* and never back up mid-scene.

**Rules for the next game.**
1. **Design Low as an art direction.** Bake the look into materials so it survives without post:
   gradient/toon ramps and colour grading in the material shaders, vertex-colour ambient
   occlusion, rim light in-material, fake glow sprites instead of bloom, soft blob or projected
   shadows where shadow maps are too costly, outlines if the style allows.
2. **Spend cheap wins first:** keep pixel ratio ≥ 1.5 on Low if possible and drop expensive
   passes instead; resolution is the most visible loss.
3. **Every tier gets screenshot-reviewed**, side by side, at phone size. Low must still be
   something you'd put in a store listing.
4. **Governor:** allow stepping back up after sustained headroom, and don't drop on a load-time
   hitch (ignore the first seconds after a scene builds).
5. Modern flagship phones (S24, recent iPhones) should land on High and stay there.

## Process notes (how the first build actually ran)

- One prompt, 3 h 37 m wall time, `xhigh` effort, auto permission mode, ~$17 reported. Phases
  committed and pushed one by one on the session branch. Full timeline in
  [`build-log.md`](build-log.md). **The user found the timing data useful, so every build now keeps
  a build-log entry** (time, cost, model, effort, phase timeline, playtest verdict).
- Phase order that worked: pitch → scaffold + ADRs → Story Package + linter → rules engine +
  solver + design tools → all puzzles verified → vertical slice + review → full build → e2e
  (playthrough bot on iPhone 13 + Pixel 7 descriptors, menus, scenes, budgets) → fresh-eyes
  playtest → fixes → polish → deploy → live verification.
- Headless Chromium renders with SwiftShader: colours and correctness are real, frame rates are
  not. Use draw calls/triangles per frame and throttled load time as the device-independent
  budget; don't claim 60 fps from CI.
- The playthrough bot reads live state and re-solves with the same BFS as the hints, so it
  recovers if a drag lands on a different stop than intended. Copy this pattern.
- `axiom-weaver` was attached with `add_repo` (read access) and its `CONTEXT.md`/docs read for the
  Story Package vocabulary. The adapted linter lives at
  `projects/sun-who-kept-a-shadow/src/logic/story-lint.js`; you may read it for reference, but
  write the new game's code fresh (no copied game code between games either).

---

# Lessons from game #2 (*Makeweight*) — the build itself

Written before the user's playtest; their feedback gets its own section when it arrives. Each lesson
ends with the rule; rules marked **[v3]** are folded into [`brief.md`](brief.md).

## Puzzle generation: search for designs, don't sample them

**What happened.** Hand-drawn maps with searched placements kept producing unsolvable topologies;
random sampling of whole designs (map + pieces + goal) was solvable ~1% of the time and almost never
long. What worked: **reach-based generation** — draw a random board and cast, explore *every* reachable
state with BFS, then *choose* the goal place whose shortest distance lands in the puzzle's length band.
Solvable by construction; then score on dead-end share, first-move traps and state count, and reject any
board a greedy agent solves. ~1 h of tooling bought 18 measured puzzles (`projects/makeweight/scripts/lab`).

**Rules.**
1. **[v3]** Generate puzzles by reachability (start → BFS → pick the goal in band), not by sampling goals.
2. Rule choices change the design space more than any map does: "the strongest lifts cargo" made heavy
   puzzles impossible; "the creatures present lift together" fixed it. When the generator finds nothing,
   question the rule, not just the map.
3. Story constraints become generator constraints (boats at the water's edge, gates at the bottom).
4. Prune what nobody can reach; keep the hand for the tutorial and the finale.
5. **[v3]** Write hints *after* the board exists, from the solver's own solution. Hints written from the
   design intent were wrong for half the boards; the playtester called one "ambiguous" ("which is the
   second scale?") — name things the way the screen shows them.

## Art: contrast and camera geometry

- **White on white is invisible.** Porcelain figures on white tiles on a cream wall read as blobs; the
  protagonist was the least visible thing on screen. Rule: **[v3]** the protagonist must be the
  highest-contrast object in every scene; give the board a backdrop tone the pieces pop against, and
  check a greyscale screenshot.
- **Flat highlights vanish from a side-on camera.** Glows lying on the floor are seen edge-on. Rule: put
  affordances in the plane the camera faces (upright "light pillars", tags above heads).
- Figurines built from many primitives cost draw calls; merge static parts per material per figure and let
  only large masses cast shadows (176–344 → 120–229 calls).
- Playwright's `iPhone 13` descriptor is **390×664** (not 844): resize contact sheets to that, or they're
  stretched.

## Rendering: avoid the problem class

No float render target, no MSAA on float, no post chain: tone mapping and grade live in the material,
output clamped, the vignette is CSS. The HDR test still renders every board at every tier into a float
target and scans for NaN/Inf (all clean; max linear ≈ 1.9). Low tier gets baked shadow decals thrown in
the key light's direction — a designed look for one draw call.

## Process

- **Usage limits are a real failure mode.** The account's 5-hour limit hit mid-testing (08:25 UTC) and
  the session restarted at 11:45: ~3 h 20 m of dead wall-clock, and the playtester subagent died
  mid-run. Rule: **[v3]** commit at every phase (it saved everything here), keep subagent prompts lean
  (cap runs per puzzle), and record any pause in the build log so wall time isn't misread.
- Run bots and playtesters against a **frozen build** (`vite build` + `vite preview` on another port),
  never the dev server you're editing — hot reload breaks long runs.
- **Vercel:** the very first Git deployment of a newly created project was promoted to **production**
  even though it came from the session branch (later pushes are previews). The production alias then
  serves branch code until `main` is merged. The MCP can't set the production branch. Rule: say so in the
  dev-link report; if it matters, the user can set *Settings → Git → Production Branch*, or redeploy
  `main` after the merge (which happens anyway at ship).
- Generated game names may be taken on `*.vercel.app` (`makeweight` → `makeweight-theta`); check the
  project's domains before writing the arcade URL.

---

# Process change (2026-12-06): playtest tag instead of dev links

**What happened.** Makeweight sat on its session branch for five days behind a preview dev link (behind
Vercel Authentication, share tokens expiring in 23 h) before the user asked for it to be added to the
arcade. Dev links are friction on a phone.

**Rule. [v4]** New games ship straight to production from `main` with `"status": "playtest"` on their
arcade card (a yellow *Playtest* badge). The user plays them from the arcade like any other game and
says when one is cleared; then the field is removed. Makeweight was the first game to wear the badge.
The same day the user replaced the puzzle-adventure-only prompt with a **genre menu** (brief v4).

---

# Game #3: *The Last Night at the Halfway Hotel* (mystery, medium effort)

## What worked

- **Genre D as constraint satisfaction.** Deduction turned into a finite placement puzzle that an
  exhaustive solver can certify. It reports unique solution, per-clue necessity, minimum clues to fix
  the culprit, and naive-agent failure rate, so difficulty became numbers before any art existed. The
  same `nextStep()` powers tier-3 hints and the bot.
- **Live ✓/✗/● ledger entries** make logic tactile on a phone, and the "no accusation until all ✓" rule
  removes fail states entirely.
- **A design lab that searches clue sets** against targets, then hand-tuning of the testimony. The lab
  must account for fixed testimony when it prunes, or it keeps redundant clues.
- **A fresh-eyes subagent solving on paper** from a generated text dump of the ledger, with no code
  access, found a real tutorial hole: an unstated rule only appeared in dialogue. It is cheap and
  should be standard for any logic genre.

## What to do differently

- **State every standing rule in the UI**, not just in dialogue. "The crime room is occupied" and the
  case-1 floor limit now appear as **Rule** lines at the top of the ledger.
- **An overlay opened by a tap must ignore that tap's trailing `click`.** The radial ring opened on
  `pointerup` and closed on the synthetic click a few ms later. Guard with an opened-at timestamp.
- **Buttons outside scroll containers.** An action button inside a scrolling list scrolled out of reach.
  Keep primary actions in a fixed footer.
- **e2e on SwiftShader:** force `?dpr=1` (about 5× faster). Tap at bounding-box centres, because
  pulsing elements are never "stable" for `locator.tap()`. Scroll with `el.scrollIntoView()` inside
  `evaluate`, not `scrollIntoViewIfNeeded()`, which also waits for stability.
- **Dark must look dark.** A ☾ glyph wasn't enough. The shader now dims anything inside an unlit
  room's box.
- **Container restarts lose background agent notifications**, but the subagent's transcript survives
  under `~/.claude/projects/…/subagents/`. Read its final `SubagentHandback` from there rather than
  re-running it.

---

# Game #6: *Fathom* (one-thumb arcade, action; first real-time game)

The user asked for an **action** game ("I don't want to have to read a lot or think a lot"), asked for **options
before building**, and kept every other rule. That produced two process changes worth keeping.

## What worked

- **Put a pick-list in front of the user before building when the genre is theirs to choose.** Four options, one
  line each, a recommendation first. One answer settled the genre, the verb and the look, and the pitch doc keeps the three
  unpicked ideas (Needle Drop, Ghost Town Tumble, Hurry Sloth) for later.
- **Keep the simulation pure and fixed-step, then let bots be the test oracle.** Real-time games cannot be solved,
  but a skilled bot, a sloppy bot and three "does nothing useful" controls turn difficulty into numbers
  (`verify-balance.mjs`) and a coordinate-descent tuner set the per-depth knobs. Assist is a *time scale on the
  enemy world*, so it is one multiplier in the sim and the player keeps full speed.
- **Drive the real page with real touch.** CDP `Input.dispatchTouchEvent` plus a bot that reads the sim only to pick a
  direction exercised the floating stick, tap priority, auto-pause and upgrade cards exactly as a thumb does. It
  cleared depths 1–3, both bosses and the finale on both phone profiles.
- **Freeze the build before testing it.** The e2e suite copies `dist/` to a temp dir and serves that; a rebuild in
  the middle of a 4-minute run no longer changes what is being tested.
- **Author colours in sRGB and light them in linear** (`toLin()` in the shader, `finish()` at the end). The first
  render was washed-out pastel and the fix was one conversion, not a palette redesign. Check a greyscale
  screenshot for the hero's contrast at every depth.
- **A fresh-eyes playtester agent with no code access** found things the bots never would: the enemy's projectile
  had the same white core as Plink's bolts; the reef scenery was the same orange-pink as the enemies; depth 1
  could be cleared without touching the screen, so the player met the first real difficulty step with no idea
  what the sparkles were; the death card's *Try again* moved up the screen after each death, so a re-tap landed on
  a different button.

## What to do differently

- **Friend and foe differ by shape, not only by colour.** Hostile shots are now hollow rings with a dim core; the
  hero's bolts are small solid dots. Scenery is muted toward the water colour so no prop shares a hue with
  anything that can hurt you. **[v5]** Put a "what is dangerous" check in the art pass: one frame at the hardest
  depth, ask which things you would flee from.
- **Anchor the primary action.** Variable help rows go *above* *Try again*, which always sits in the same place.
- **Give the player a breath** after a card pick or a resume: 1.2 s of invulnerability. A pause that returns you
  into the swarm at 1 Glow reads as a trick.
- **CSS class collisions are bugs that look like design.** A `.tip` modifier on the caption collided with the death
  tip box and painted a second translucent plate behind every tip. Prefix modifier classes (`ctip`). The same
  family: two elements with `id="pause"` collapsed the pause sheet to 56 px. Test for duplicate ids.
- **Tuner knobs must scale with the player's power.** Player damage grew ~58× across the dive, so enemy HP had to
  grow ~10×; a flat HP curve made depth 6 trivial and depth 9 impossible.
- **Balance checks on assist rows are noisy at 24–32 seeds** (±8 points on a boss depth). Use 64 for those rows
  and say so in the doc; Relaxed went from 0.78 to 0.74 enemy time once the larger sample showed the Choir at 69%.
- **Run long tuners and the e2e suites in the background** with an `until grep -q DONE file; do sleep 5; done`
  wait; a plain `sleep` chain is refused by the tool and a foreground run blocks the whole session.
- **Do not put the model's name in repo files.** The credits line and the build-log entry used it; both were
  changed (see the build log). Say who built it as "Claude".
- **Vercel names:** `fathom.vercel.app` was taken, so the live domain is `fathom-rho-nine.vercel.app`. Read the
  project's domains before writing the arcade URL (same lesson as Makeweight and Best in Show).
- **Every push to the repo builds every Git-connected game project.** While Fathom was being built, another
  session's branch (a different game) was pushed, and Vercel built it inside the brand-new `fathom` project:
  an `ERROR` deployment, and because it was that project's first, it was marked *production*. It was harmless
  (the real production deploy at the merge replaced it and took the alias), but it means a freshly created
  project's history can open with someone else's failed build. Create the project late (just before the merge),
  and read `list_deployments` by commit sha, not by position.

---

# Lessons from game #7 (*Leather Hard*) — the build itself

Written during the build, before the user's playtest. Their feedback gets its own section when it arrives. Each
lesson ends with the rule; rules marked **[v5]** are folded into [`brief.md`](brief.md).

## Rendering: `setViewOffset` rewrites the aspect

**What happened.** The follow camera lifts the frame with `camera.setViewOffset`. Three.js sets
`camera.aspect = fullWidth / fullHeight` inside that call, so passing pixel sizes stretched the projection. The fix
passes the camera's own aspect as the full size: `camera.setViewOffset(camera.aspect, 1, 0, lift, camera.aspect, 1)`.

**Rule.** Treat `setViewOffset` as a projection write, not a pan. Pass the current aspect as the full size, and
check a known shape for stretch after any frame lift.

## Audio: no context with sound off

**What happened.** The drone's `setDrone(false)` at boot called the audio setup, which made an `AudioContext` even
with sound off. The sound-off check counted one. The gate now sits in `ensure()`, the only place a context is made:
with sound off it returns null, and every caller handles null.

**Rule. [v5]** Sound off means no audio context at all. Gate context creation in one function that checks the
setting first, and count contexts in the sound-off test by wrapping `AudioContext` in an init script.

## Testing: a timed gesture needs its window in view

**What happened.** A swipe must finish within 300 ms; a longer drag of 40 px or more is a pull (a sling). Real touch
input on the emulated phones took 200–600 ms per flick, so flicks came out as pulls and the swipe check moved
nothing. The fix dispatches the flick's pointer events to the page in one step. The game's thresholds did not change.

**Rule. [v5]** Before testing a timed gesture, measure how long the harness's input takes on the emulated device.
If that is near the window, dispatch the gesture in one step and say so in the testing doc. Never loosen the game's
threshold to suit the harness.

## Testing: tap precision next to moving enemies

**What happened.** The five-tap walk check tapped a tile beside a slump. Tap priority (an enemy within 0.9 tiles of
the tap point wins) turned the tap into an attack, and a slump touching Wedge knocked it off its route. The check
now picks, from the live state, the reachable tile with the most room from enemies.

**Rule. [v5]** Tap and route checks read the live state and avoid tiles inside another target's priority radius.
A walk check measures every segment of its route, not just its end.

## Docs: write the numbers after the last run

**What happened.** `design.md` gave the naive bot 66.7% and runs of "2–3 s", from an earlier balance run. A re-run
gave 77.8% and runs of 8–11 s. The ADR also described a mottling term and a rim term that did not ship.

**Rule.** Paste measured numbers from the script's output on the build that ships, after the last change. Give each
ADR an amendments section when the build departs from it, and say so in the build log.

## Length: total the content early

**What happened.** The good bot clears all sixteen rooms in about 110 game-seconds in total. The brief asks for 30–45
minutes of content. The rooms were designed one at a time, and nobody totalled them until the build was nearly done,
so the shortfall was found late.

**Rule. [v5]** Before the vertical slice is signed off, total the content: the bot's clear times plus an estimate of
a human's time with dialogue and retries. Record the estimate in `design.md`, use it for the arcade card, and flag any
shortfall against the brief in the build log.

## Process: the subagent playtest needs a request

**What happened.** The brief's fresh-eyes playtest is a subagent. In this harness subagents start only when the user
asks, and the user did not ask, so the playtest ran in-session, with a written plan, labelled self-run in the build
log and the testing doc. Its findings are not independent.

**Rule. [v5]** When the brief asks for a subagent and the user has not asked for one, run the playtest in-session
with a written plan, label it self-run everywhere it is reported, and do not present it as an independent review.

## Process: commit each subsystem when its tests pass

**What happened.** The render and audio work sat uncommitted for about an hour. Its two commits landed ten seconds
apart, so the timeline for that stretch tells us nothing about how long the work took.

**Rule. [v5]** Commit each subsystem as soon as its tests pass, and push at each phase end.

## Process: model names and the build log

**What happened.** The build-log template asks for the model. The session's rules keep model identifiers out of
anything pushed to a repository, so this entry records the effort and marks the model as not recorded.

**Rule. [v5]** Where the session's rules keep model identifiers out of pushed files, record the effort and write
that the model is not recorded. Say so in the final report, so the user knows why the field is blank.

## Process: re-check the catalog at merge time

**What happened.** Fathom (genre H, one-thumb arcade) and Leather Hard were built in parallel. Each was pitched from a
catalog with no other H game in it when it started. Fathom merged first, so this build's pitch table, which said
"untaken genre" and "the only game that follows the protagonist", was stale by the time it merged. Neither game broke a
must-differ axis, but the pitch table and the catalog entry had to be corrected, and `main` moved during this build's
merge, which forced a conflict resolution in five shared files.

**Rule. [v5]** Re-read `catalog.md` and `projects/arcade/games.json` on `main` immediately before the merge, not only at
the pitch. Compare the game with anything merged since the pitch on every must-differ axis, correct any "only game
that…" claim, and resolve shared registry files by appending, never by overwriting another game's entry. Take the next
free number at merge time.

## Balance: surviving is not the verb

**What happened.** *A Hundred Skies*' first full balance check, on 100 skies, found that a bot that never moves won seven
skies and a random bot won two. Enemies that fly through or drift off after a while meant a sky could be "cleared" by
dodging alone. The tuner had already balanced every sky against a bot that *did* loop, so the numbers looked right while
the rule was wrong.

**Rule. [v5]** Every game where the player can win by outlasting must also require the core verb to win. *A Hundred Skies*
added "catch N to clear", and enemies tied off count toward it. Run the naive bots (still, random) early, before tuning, so
a hole like this changes the rule rather than the numbers.

## Balance: a tuner assumes a monotonic knob

**What happened.** The per-sky pressure search bisects on "less pressure, higher win rate". Once a sky needed catches to
clear, less pressure also meant fewer bullets to catch. One sky (fly-through enemies only) then lost at every pressure, and
the search walked to the top of its range. The tuning log flagged it only because win and target were reported side by side.

**Rule. [v5]** Print every tuned unit's final win rate against its target, and treat any unit that ends at the edge of the
knob's range as a *content* bug: change what is in it, then re-tune. Re-run the verifier on seeds the tuner never saw.

## Balance: in a shooter, kill speed beats bullet pressure

**What happened.** When *A Hundred Skies* became a shooter, the first tuning pass could not make 31 skies hard enough. With
a good kit, a calm sky's machines were wrecked before they could fire, so even triple bullet pressure did not bite. More HP
alone did not help either, because settlers fly off on a timer, so more HP mostly meant more escapes. Only the two together
moved the win rate. A second gap showed up as a sky that stayed at a 100 % win rate at every setting: the Organ's light
curtain only reached halfway down the sky, so a low-flying shooter never met it. That content had been written for the kite.

**Rule. [v5]** In a game where the player destroys the threat, tune with a knob that scales threat output *and* toughness
together. Run each unit at the top of the knob's range once: if the win rate does not move, nothing in the unit can reach
the player, so fix the content.

## Balance: fit boss HP to the build curve before tuning

**What happened.** Boss HP grew with the act (about 4× from act 1 to act 9), but a build that resets every act did not deal
4× the damage. Late bosses took 5–7 minutes, and the Aurora Organ timed out at 400 s even with the bullets turned down,
because pressure does not shorten a fight. Measuring each boss with the kit a real chain brings, and fitting its HP to a
target fight length (150 s, or 90 s for a mid-boss), fixed it in one pass.

**Rule. [v5]** Before the difficulty search, measure each boss fight's length with the player's real build at that point,
and fit HP to a target duration. The search should then tune danger, not length.

## Process: long jobs save as they go

**What happened.** The container restarted during a 100-sky tuning pass. The tuner wrote its results only at the end, so
the pass was lost.

**Rule. [v5]** Any job that runs longer than about ten minutes writes its results after each unit, so an interrupted run
keeps what it found. Commit work in progress to the dev branch before starting a long job.
