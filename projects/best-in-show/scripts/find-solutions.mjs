// Offline design search: finds a winning move list per chapter by depth-first search and prints
// it in the compact form stored in src/content/chapters.js as `reference`. Run when layouts change.
import { CHAPTERS } from '../src/content/chapters.js';
import { startState, applyMove, isWon } from '../src/logic/rules.js';
import { solveAny, solve } from '../src/logic/solver.js';
const only = process.argv[2] !== undefined ? Number(process.argv[2]) : null;
CHAPTERS.forEach((ch, n) => {
  if (only !== null && n !== only) return;
  const t = Date.now();
  // Breadth-first gives a shortest solution when it fits; depth-first is the fallback.
  let r = solve(ch, startState(ch), { budget: 1_500_000 });
  if (!r.moves) r = solveAny(ch, startState(ch), { maxDepth: 60, budget: 4_000_000 });
  if (!r.moves) { console.log(`${ch.id}: NO SOLUTION (nodes ${r.nodes}, exhausted ${r.exhausted})`); return; }
  // Replay to confirm.
  let s = startState(ch);
  for (const m of r.moves) s = applyMove(ch, s, m);
  const L = { bean: 'b', marigold: 'g', marrow: 'r', clover: 'c' };
  const code = r.moves.map((m) => (m.type === 'end' ? 'E' : `${L[m.kind]}${m.cell}`)).join(' ');
  console.log(`${ch.id}: won=${isWon(s)} moves=${r.moves.length} searched=${r.states ?? r.nodes} ms=${Date.now() - t}`);
  console.log(`  reference: '${code}'`);
});
