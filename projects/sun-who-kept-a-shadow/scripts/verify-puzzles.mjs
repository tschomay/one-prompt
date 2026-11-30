// Solve every level with BFS, report the shortest solution, the reachable state count, and any
// tile whose shade coverage is close to the 50% threshold in a state the solution passes through
// (those are the tiles where the eye might disagree with the rules). Exit 1 if anything fails.
//
//   node scripts/verify-puzzles.mjs            all levels
//   node scripts/verify-puzzles.mjs 1-2 -v     one level, with the step-by-step solution

import { LEVELS } from '../src/content/levels.js';
import { parseLevel, xz } from '../src/logic/level.js';
import { solve, explore } from '../src/logic/solver.js';
import { coverageMap, dotTargets, shadeMap, react } from '../src/logic/rules.js';

const args = process.argv.slice(2);
const verbose = args.includes('-v');
const only = args.filter((a) => !a.startsWith('-'));
let failed = 0;
const rows = [];

const fmt = (L, a) => {
  if (a.type === 'sun') return `sun→${a.to}`;
  if (a.type === 'lean') return 'lean';
  const [x, z] = xz(L, a.to);
  return `${a.type}→(${x},${z})`;
};

for (const def of LEVELS) {
  if (only.length && !only.includes(def.id)) continue;
  const L = parseLevel(def);
  const problems = [];
  if (!shadeMap(L, L.start)[L.start.dot]) problems.push('Dot starts in sunlight');
  if (react(L, L.start).events.length) problems.push('a seed or ice block starts in sunlight (unstable start)');
  if (problems.length) { console.log(`✗ ${def.id} ${def.name}: ${problems.join('; ')}`); failed++; continue; }
  const t0 = performance.now();
  const sol = solve(L, L.start);
  const ms = performance.now() - t0;
  if (!sol) {
    console.log(`✗ ${def.id} ${def.name}: NO SOLUTION`);
    failed++;
    continue;
  }
  const ex = explore(L, L.start);
  // ambiguity check on the tiles that matter: Dot's tile during each sun move, and every tile it walks
  const amb = new Set();
  {
    let cur = L.start;
    sol.actions.forEach((act, k) => {
      const next = sol.states[k];
      const tiles = act.type === 'dot' ? (dotTargets(L, cur).get(act.to) || []) : [cur.dot];
      for (const st of act.type === 'sun' ? [cur, next] : [cur]) {
        const cov = coverageMap(L, st);
        for (const t of tiles) if (cov[t] > 0.3 && cov[t] < 0.7) amb.add(`(${xz(L, t).join(',')})@${st.sun}:${cov[t].toFixed(2)}`);
      }
      cur = next;
    });
  }
  // Is each mechanic load-bearing? (solve variants with the mechanic removed or pre-resolved)
  const need = [];
  const variant = (suffix, mapFn, startPatch = {}) => {
    const V = parseLevel({ ...def, id: def.id + suffix, map: def.map.map(mapFn) });
    return !!solve(V, { ...V.start, ...startPatch }, { maxStates: 100000 });
  };
  if (L.seeds.length) {
    if (!variant('~ns', (r) => r.replace(/s/g, '.'))) need.push('needs-seeds');
    if (!solve(L, { ...L.start, grown: (1 << L.seeds.length) - 1 }, { maxStates: 100000 })) need.push('grow-order');
  }
  if (L.ice.length) {
    if (!variant('~ni', (r) => r.replace(/[Ii]/g, '.'))) need.push('needs-ice-shade');
    if (!solve(L, { ...L.start, melted: (1 << L.ice.length) - 1 }, { maxStates: 100000 })) need.push('melt-order');
    if (!variant('~fi', (r) => r.replace(/I/g, '2').replace(/i/g, '1'))) need.push('needs-melting');
  }
  if (L.start.amb >= 0 && !variant('~na', (r) => r.replace(/A/g, '.'))) need.push('needs-ambrose');
  if (L.lean && !solve({ ...L, lean: null }, L.start, { maxStates: 100000 })) need.push('needs-lean');
  const minWanted = def.minActions ?? 0;
  const ok = sol.actions.length >= minWanted;
  if (!ok) failed++;
  rows.push({ need, id: def.id, name: def.name, n: sol.actions.length, sunMoves: sol.actions.filter((a) => a.type === 'sun').length, states: ex.states, ms: ms.toFixed(0), amb: amb.size });
  console.log(`${ok ? '✓' : '✗'} ${def.id.padEnd(4)} ${def.name.padEnd(24)} ${String(sol.actions.length).padStart(2)} actions  ${String(ex.states).padStart(6)} states  ${ms.toFixed(0).padStart(4)} ms  ${need.length ? '[' + need.join(' ') + '] ' : ''}${amb.size ? 'ambiguous: ' + [...amb].slice(0, 6).join(' ') : ''}${ok ? '' : `  (wanted ≥ ${minWanted})`}`);
  if (verbose) console.log('   ' + sol.actions.map((a) => fmt(L, a)).join('  '));
}
if (args.includes('--table')) {
  console.log('\n| Puzzle | Name | Shortest solution (actions) | of which sun drags | Reachable states | Load-bearing mechanics |');
  console.log('|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.id} | ${r.name} | ${r.n} | ${r.sunMoves} | ${r.states} | ${r.need.join(', ') || '—'} |`);
}
process.exit(failed ? 1 : 0);
