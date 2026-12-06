// Re-verify generated candidates under the current rules, prune terraces nobody can ever reach,
// and print the best few per puzzle. `--write` saves the chosen design per puzzle to designs.json.
import fs from 'node:fs';
import { compileLevel, legalMoves, stateKey } from '../../src/logic/rules.js';
import { analyze, greedy, solve } from '../../src/logic/solver.js';
import { render } from './gen.mjs';

const IDS = ['1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3', '2-4', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2', '4-3', '4-4', '5-1', '5-2'];
const pickArg = Object.fromEntries((process.argv.find((a) => a.startsWith('--pick=')) || '--pick=').slice(7).split(',').filter(Boolean).map((p) => p.split(':')));

function prune(def) {
  const lv = compileLevel(def);
  const seen = new Set([stateKey(lv.start)]);
  const q = [lv.start];
  const visited = new Set();
  while (q.length) {
    const s = q.pop();
    for (const n of s.at) visited.add(n);
    for (const m of legalMoves(lv, s)) { const k = stateKey(m.next); if (!seen.has(k)) { seen.add(k); q.push(m.next); } }
  }
  const keep = new Set();
  lv.board.nodes.forEach((n, i) => {
    if (n.kind === 'spot') { keep.add(n.seg); }
    if (visited.has(i) && n.kind !== 'pan') keep.add(n.kind === 'spot' ? n.seg : i);
  });
  const d = JSON.parse(JSON.stringify(def));
  const H = d.map.length;
  lv.board.nodes.forEach((n, i) => {
    if (n.kind !== 'seg' || keep.has(i)) return;
    const row = H - 1 - n.y;
    let r = d.map[row];
    for (let x = n.x0; x <= n.x1; x++) r = r.slice(0, x) + '.' + r.slice(x + 1);
    d.map[row] = r;
  });
  // a ladder whose top or bottom was pruned becomes plain terrace
  for (let row = 0; row < H; row++) {
    for (let x = 0; x < d.map[row].length; x++) {
      if (d.map[row][x] !== 'H') continue;
      const above = row > 0 ? d.map[row - 1][x] : '.';
      if (above !== '=' && above !== 'H') d.map[row] = d.map[row].slice(0, x) + '=' + d.map[row].slice(x + 1);
    }
  }
  return d;
}

// story constraints on where each goal object may stand
const GOALS = {
  '1-1': (x, y, W, H) => y >= 1,
  '1-3': (x, y) => y === 0,
  '1-4': (x, y) => y === 0,
  '2-2': (x, y, W) => y === 0 && (x === 0 || x === W - 1),
  '2-3': (x, y, W) => y === 0 && (x === 0 || x === W - 1),
  '2-4': (x, y) => y === 0,
  '4-4': (x, y) => y === 0,
};
const chosen = {};
for (const id of IDS) {
  const cands = [];
  for (const f of fs.readdirSync(new URL('./out/', import.meta.url)).filter((n) => n.endsWith(`${id}.json`)).map((n) => 'out/' + n)) {
    if (!fs.existsSync(new URL(f, import.meta.url))) continue;
    for (const c of JSON.parse(fs.readFileSync(new URL(f, import.meta.url)))) cands.push(c.def);
  }
  const evald = [];
  const need = GOALS[id];
  for (const def0 of cands) {
    if (need) { const gp = def0.props[0]; if (!need(gp.x, gp.y, def0.map[0].length, def0.map.length, def0)) continue; }
    try {
      const def = prune(def0);
      const lv = compileLevel(def);
      const a = analyze(lv, 60000);
      if (a.tooBig || a.solution == null) continue;
      const g = greedy(lv, 6);
      const ents = def.entities.length;
      const score = a.solution * 1.5 + Math.log2(a.states) * 1.5 + Math.min(a.deadEndShare, 0.8) * 12 + Math.min(a.firstMoveTraps, 3) * 2 - ents * 1.2 - g.solvedRuns * 10 - (a.states > 15000 ? 8 : 0);
      evald.push({ def, a, g, score });
    } catch (e) { /* skip */ }
  }
  evald.sort((x, y) => y.score - x.score);
  console.log(`\n######## ${id}: ${evald.length} valid candidates`);
  evald.slice(0, +(process.argv.find((a) => a.startsWith('--show='))?.slice(7) || 3)).forEach((c, i) => console.log(`[${i}] greedy ${c.g.solvedRuns}/6 ents ${c.def.entities.length} ` + render(c)));
  const k = pickArg[id] !== undefined ? +pickArg[id] : 0;
  if (evald[k]) chosen[id] = { def: evald[k].def, a: evald[k].a };
}
if (process.argv.includes('--write')) {
  fs.writeFileSync(new URL('./designs.json', import.meta.url), JSON.stringify(chosen, null, 1));
  console.log('wrote designs.json for', Object.keys(chosen).join(' '));
}
