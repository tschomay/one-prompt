// Generates docs/puzzles.md from the level data + the solver, so the design doc can't drift from
// the game. Run: node scripts/puzzle-doc.mjs
import { writeFileSync } from 'node:fs';
import { LEVELS } from '../src/content/levels.js';
import { parseLevel, xz } from '../src/logic/level.js';
import { solve, explore } from '../src/logic/solver.js';
import { apply } from '../src/logic/rules.js';

const STOPS = ['dawn', 'early morning', 'late morning', 'noon', 'early afternoon', 'late afternoon', 'dusk'];
const CH = {
  1: ['The Sundial Garden', 'Introduce the core mechanic', 'Drag the sun; shadows fall away from it, long when it is low and short at noon. Tap shade to walk. The sun can never pass an hour that would light Dot.'],
  2: ['The Sunflower Patch', 'Twist: light makes shade', 'Seed patches sprout into sunflowers when sunlight finds them. A sunflower casts shade from its head — some distance away — but it is also a wall where the soil used to be.'],
  3: ['The Frost Hollow', 'Twist: light unmakes shade', 'Ice melts when the sun can see its top. Melting clears paths and destroys the shade the ice was casting; tall rocks decide *when* each block melts.'],
  4: ['The Long Afternoon', 'Inversion: light is someone else\'s road', 'Ambrose walks only on sunlit tiles, and his shell casts shade wherever he stands. Tap him, then tap a sunny tile.'],
  5: ['The Dark Noon', 'Pay-off: everything, then go dark', 'Every mechanic at once. In the finale the moon waits at noon; Gloria can lean once; the last move is dragging the sun into the moon.'],
};

const words = (L, s, a) => {
  if (a.type === 'sun') return `Drag the sun to **${STOPS[a.to]}**${a.to === L.eclipseStop ? ' — into the moon (eclipse)' : ''}.`;
  if (a.type === 'lean') return 'Tap **Gloria**: she leans toward the summit.';
  const [x, z] = xz(L, a.to);
  if (a.type === 'amb') return `Tap **Ambrose**, then tile (${x},${z}).`;
  return `Walk **Dot** to ${a.to === L.goal ? 'the **moon stone**' : `tile (${x},${z})`}.`;
};

let out = `# Puzzles

Every puzzle was designed on paper (ASCII maps + the shade tool), then **verified by a breadth-first
solver** before it was built. This file is generated from \`src/content/levels.js\` by
\`node scripts/puzzle-doc.mjs\`, so the solutions below are the solver's own shortest solutions in
player actions (one sun drag, one walk, one tap = one action). \`npm run verify:puzzles\` re-checks
all of it, including that each chapter's mechanic is *load-bearing* (the puzzle becomes unsolvable
without it) and that no tile on the solution path sits near the 50% shade threshold.

## The rules, exactly

- The sun has seven positions ("hours"): dawn, early morning, late morning, noon, early afternoon,
  late afternoon, dusk. Dragging moves it continuously; the rules are evaluated at each hour.
- A tile is **shade** when at least half of it is shaded (16 rays per tile toward the sun).
  Shade tiles are tinted violet with a glowing rim; that overlay *is* the rule.
- Dot walks (4-way) through connected shade. Tap a tile to walk there.
- **The sun cannot move to an hour that would light Dot.** It stops short with a wobble, Dot
  flinches, and the dial marks that hour with a red ×.
- Seeds sprout when lit (most of the soil in sunlight); ice and snow melt when their top is lit.
  These happen at every hour the sun passes through, and they are permanent (Undo reverses them).
- Ambrose walks only through sunlit tiles, and never in a way that would uncover Dot.
- No softlocks: Undo and Restart are always available, and the third hint tier asks the solver for
  the next step *from your current state* — or tells you it's a dead end and to Undo.

## Map legend

| Char | Meaning |
|---|---|
| \`.\` | lawn (walkable) |
| \`D\` | Dot's start · \`G\` the moon stone (goal) |
| \`2\` \`3\` \`4\` | hedge / hay / rock / wall / standing stone, 1, 1.5 or 2 tiles tall (per chapter) |
| \`#\` | hedge, 1 tall |
| \`U\` | parasol (walkable underneath; its shade is a floating disc) |
| \`T\` | tree |
| \`~\` | water |
| \`s\` | seed patch (walkable soil until it sprouts) |
| \`I\` \`i\` | ice block (1 tall) · snowdrift (0.4 tall) |
| \`A\` | Ambrose |
| \`g\` | Gloria (very tall sunflower) |

`;

let chapter = 0;
const table = [];
for (const def of LEVELS) {
  const L = parseLevel(def);
  if (L.chapter !== chapter) {
    chapter = L.chapter;
    const [t, sub, body] = CH[chapter];
    out += `\n---\n\n## Chapter ${chapter} — ${t}\n\n**${sub}.** ${body}\n`;
  }
  const sol = solve(L, L.start);
  const ex = explore(L, L.start);
  let s = L.start;
  const steps = sol.actions.map((a) => { const w = words(L, s, a); s = apply(L, s, a).state; return w; });
  table.push([def.id, def.name, sol.actions.length, ex.states]);
  out += `\n### ${def.id} · ${def.name}\n\n`;
  out += `**Teaches:** ${def.insight || '—'}\n\n`;
  out += '```\n' + def.map.join('\n') + '\n```\n\n';
  out += `Starts at **${STOPS[L.start.sun]}**. Shortest solution: **${sol.actions.length} actions** (${ex.states} reachable states).\n\n`;
  out += steps.map((w, i) => `${i + 1}. ${w}`).join('\n') + '\n\n';
  out += `| Hint | Text |\n|---|---|\n| 1 · nudge | ${def.hints?.[0] || '—'} |\n| 2 · insight | ${def.hints?.[1] || '—'} |\n| 3 · next step | Computed live by the solver from the player's current state (ADR 0003). |\n`;
}
out += `\n---\n\n## Difficulty curve\n\n| Puzzle | Name | Actions | States |\n|---|---|---|---|\n${table.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} |`).join('\n')}\n`;
writeFileSync(new URL('../docs/puzzles.md', import.meta.url), out);
console.log(`wrote docs/puzzles.md (${LEVELS.length} puzzles)`);
