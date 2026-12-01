// npm run verify:puzzles — every puzzle solvable by BFS, settled start, difficulty targets met,
// a greedy "naive agent" fails every puzzle after a chapter's opener, state space small enough
// for the in-browser hint (tier 3).
import { LEVEL_LIST } from '../src/content/levels.js';
import { compileLevel } from '../src/logic/rules.js';
import { analyze, greedy, solve } from '../src/logic/solver.js';

import { TARGETS, tierOf, MAX_STATES } from '../src/logic/targets.js';

let fail = 0;
const rows = [];
for (const L of LEVEL_LIST) {
  const lv = compileLevel(L.def);
  const a = analyze(lv, 100000);
  const g = greedy(lv, 6);
  const tier = tierOf(L.id);
  const T = TARGETS[tier];
  const problems = [];
  if (a.tooBig) problems.push(`state space over ${MAX_STATES}`);
  if (a.solution == null) problems.push('unsolvable');
  else {
    if (a.solution < T.minLen) problems.push(`solution ${a.solution} < ${T.minLen}`);
    if (a.deadEnds < T.minDead) problems.push('no dead ends');
    if (T.minStates && a.states < T.minStates) problems.push(`states ${a.states} < ${T.minStates}`);
    if (!T.greedyMayWin && g.solvedRuns > 0) problems.push(`greedy agent solved ${g.solvedRuns}/6`);
    if (a.states > MAX_STATES) problems.push(`states ${a.states} > ${MAX_STATES} (hint too slow)`);
  }
  if (problems.length) fail++;
  rows.push({ id: L.id, tier, len: a.solution, states: a.states, dead: a.deadEnds, deadShare: a.deadEndShare, traps: `${a.firstMoveTraps}/${a.firstMoves}`, greedy: `${g.solvedRuns}/6`, ok: !problems.length, problems });
}
console.log('| Puzzle | Tier | Shortest | States | Dead ends | First-move traps | Greedy agent | OK |');
console.log('|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.id} | ${r.tier} | ${r.len} | ${r.states} | ${r.dead} (${Math.round(r.deadShare * 100)}%) | ${r.traps} | ${r.greedy} solved | ${r.ok ? '✅' : '❌ ' + r.problems.join('; ')} |`);
if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
console.log(fail ? `\n${fail} puzzle(s) miss their targets` : `\nall ${rows.length} puzzles meet their targets`);
process.exit(fail ? 1 : 0);
