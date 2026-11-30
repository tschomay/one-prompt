// Design explorer: random layouts → BFS → keep the interesting ones. A designer's sketchpad, not
// part of the game. Candidates are printed as maps to be hand-edited into src/content/levels.js.
//
// node scripts/explore-designs.mjs --w 6 --h 7 --pieces "3:3,#:3,T:1" --start 0 --min 3 --max 6 --n 4000
//   --pieces  char:count pairs scattered on the grid
//   --fixed   "x,z,ch;x,z,ch" fixed placements (e.g. Dot or goal positions)
//   --sun     day|winter

import { parseLevel, xz } from '../src/logic/level.js';
import { solve, explore } from '../src/logic/solver.js';
import { coverageMap, dotTargets, shadeMap, react } from '../src/logic/rules.js';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i >= 0 ? process.argv[i + 1] : d;
};
const W = +arg('w', 6);
const H = +arg('h', 7);
const N = +arg('n', 3000);
const minA = +arg('min', 3);
const maxA = +arg('max', 8);
const start = +arg('start', 0);
const sun = arg('sun', 'day');
const seed0 = +arg('seed', 1);
const top = +arg('top', 6);
const pieces = arg('pieces', '').split(',').filter(Boolean).map((p) => p.split(':')).map(([c, n]) => [c, +n]);
const fixed = (arg('fixed', '') || '').split(';').filter(Boolean).map((t) => t.split(',')).map(([x, z, c]) => [+x, +z, c]);
const extra = arg('extra', '');
// runs: "char:len:count[:v|h]" — straight hedges/walls, more garden-like than scattered blocks
// pats: "2_s:2,2__s:1" — horizontal stamps ('_' = leave empty) placed as a unit
const pats = (arg('pats', '') || '').split(',').filter(Boolean).map((p) => p.split(':')).map(([pt, k]) => [pt, +k]);
const runs = (arg('runs', '') || '').split(',').filter(Boolean).map((r) => r.split(':')).map(([c, l, k, o]) => [c, +l, +k, o || 'v']);

let seed = seed0;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = (n) => Math.floor(rnd() * n);

const results = [];
for (let n = 0; n < N; n++) {
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const [x, z, c] of fixed) g[z][x] = c;
  const free = () => {
    for (let t = 0; t < 200; t++) {
      const x = pick(W), z = pick(H);
      if (g[z][x] === '.') return [x, z];
    }
    return null;
  };
  for (const [c, len, k, o] of runs) for (let j = 0; j < k; j++) {
    for (let t = 0; t < 50; t++) {
      const x = pick(W - (o === 'h' ? len - 1 : 0)), z = pick(H - (o === 'v' ? len - 1 : 0));
      const cells = Array.from({ length: len }, (_, q) => (o === 'v' ? [x, z + q] : [x + q, z]));
      if (cells.every(([cx, cz]) => g[cz][cx] === '.')) { for (const [cx, cz] of cells) g[cz][cx] = c; break; }
    }
  }
  for (const [pt, k] of pats) for (let j = 0; j < k; j++) {
    for (let t = 0; t < 50; t++) {
      const x = pick(W - pt.length + 1), z = pick(H);
      const cells = [...pt].map((c, q) => [x + q, z, c]);
      if (cells.every(([cx, cz]) => g[cz][cx] === '.')) { for (const [cx, cz, c] of cells) if (c !== '_') g[cz][cx] = c; break; }
    }
  }
  for (const [c, k] of pieces) for (let j = 0; j < k; j++) { const p = free(); if (p) g[p[1]][p[0]] = c; }
  if (!fixed.some((f) => f[2] === 'D')) { const p = free(); g[p[1]][p[0]] = 'D'; }
  if (!fixed.some((f) => f[2] === 'G')) { const p = free(); g[p[1]][p[0]] = 'G'; }
  const map = g.map((r) => r.join(''));
  let L;
  try { L = parseLevel({ id: 'gen' + n, map, sun, start: { sun: start }, ...(extra ? JSON.parse(extra) : {}) }); } catch { continue; }
  if (!shadeMap(L, L.start)[L.start.dot]) continue; // Dot must start in shade
  if (react(L, L.start).events.length) continue; // seeds/ice must start in shade (stable start)
  const sol = solve(L, L.start, { maxStates: 40000 });
  if (!sol) continue;
  const a = sol.actions.length;
  if (a < minA || a > maxA) continue;
  // ambiguity on the tiles that matter: where Dot stands during each sun move, and every tile it walks
  let amb = 0;
  {
    let cur = L.start;
    sol.actions.forEach((act, k) => {
      const next = sol.states[k];
      const tiles = act.type === 'dot' ? (dotTargets(L, cur).get(act.to) || []) : [cur.dot];
      for (const st of act.type === 'sun' ? [cur, next] : [cur]) {
        const cov = coverageMap(L, st);
        for (const t of tiles) if (cov[t] > 0.3 && cov[t] < 0.7) amb++;
      }
      cur = next;
    });
  }
  // --needs: "seed" = unsolvable without the seeds; "order" = unsolvable if seeds start grown;
  //          "ice" = unsolvable if all ice starts melted; "keepice" = unsolvable without the ice; "amb" = unsolvable without Ambrose
  const needs = (arg('needs', '') || '').split(',').filter(Boolean);
  let fails = false;
  for (const nd of needs) {
    let alt;
    if (nd === 'seed') alt = parseLevel({ ...L, id: L.id + 'ns', map: map.map((r) => r.replace(/s/g, '.')) });
    if (nd === 'keepice') alt = parseLevel({ ...L, id: L.id + 'ni', map: map.map((r) => r.replace(/[Ii]/g, '.')) });
    if (nd === 'amb') alt = parseLevel({ ...L, id: L.id + 'na', map: map.map((r) => r.replace(/A/g, '.')) });
    if (nd === 'order') { alt = L; alt = { ...L, start: { ...L.start, grown: (1 << L.seeds.length) - 1 } }; }
    if (nd === 'ice') { alt = { ...L, start: { ...L.start, melted: (1 << L.ice.length) - 1 } }; }
    if (alt && solve(alt, alt.start, { maxStates: 40000 })) { fails = true; break; }
  }
  // --must: "sprout" / "melt" = the shortest solution must use that reaction
  const must = (arg('must', '') || '').split(',').filter(Boolean);
  if (must.includes('sprout') && !sol.states.some((st) => st.grown)) fails = true;
  if (must.includes('melt') && !sol.states.some((st) => st.melted)) fails = true;
  if (must.includes('amb') && !sol.actions.some((x) => x.type === 'amb')) fails = true;
  if (must.includes('lean') && !sol.actions.some((x) => x.type === 'lean')) fails = true;
  if (fails) continue;
  const ex = explore(L, L.start, { maxStates: 40000 });
  const sunMoves = sol.actions.filter((x) => x.type === 'sun').length;
  const distinctStops = new Set(sol.states.map((s) => s.sun)).size;
  const score = a * 3 + sunMoves * 2 + distinctStops + Math.log2(ex.states) - amb * 2;
  results.push({ map, a, sunMoves, states: ex.states, amb, score, sol, L });
}
results.sort((p, q) => q.score - p.score);
const seen = new Set();
let shown = 0;
for (const r of results) {
  if (seen.has(r.map.join('|')) || shown >= top) continue;
  seen.add(r.map.join('|'));
  shown++;
  console.log(`score ${r.score.toFixed(1)}  actions ${r.a} (sun ${r.sunMoves})  states ${r.states}  ambiguous ${r.amb}`);
  console.log('  ' + r.sol.actions.map((a) => a.type === 'sun' ? `sun→${a.to}` : a.type === 'lean' ? 'lean' : `${a.type}→(${xz(r.L, a.to).join(',')})`).join('  '));
  console.log('  ' + JSON.stringify(r.map));
}
console.log(`${results.length} candidates of ${N}`);
