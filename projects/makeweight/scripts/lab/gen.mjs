// Generate whole puzzle designs: scale skeleton + random terraces + placements + goal spot,
// scored by the solver. Output: the best few designs per spec as level defs.
import { compileLevel } from '../../src/logic/rules.js';
import { analyze, greedy, solve } from '../../src/logic/solver.js';
import { parseBoard } from '../../src/logic/board.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];

// Build a random map around a skeleton of scales.
function randomMap(r, sk) {
  const { W, H, scales } = sk;
  const shaft = new Set();
  for (const s of scales) for (const x of [s.l, s.r]) for (let dy = -1; dy <= 1; dy++) shaft.add(`${x},${s.y + dy}`);
  const rows = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      if (shaft.has(`${x},${y}`)) { row += '|'; continue; }
      // terraces are likelier next to shafts and on even rows; bases between pans sometimes
      let p = sk.density ?? 0.55;
      const nearShaft = shaft.has(`${x - 1},${y}`) || shaft.has(`${x + 1},${y}`);
      if (nearShaft) p += 0.25;
      const isBase = scales.some((s) => s.y === y && x > s.l && x < s.r);
      if (isBase) p = sk.base ?? 0.5;
      row += r() < p ? '=' : '.';
    }
    rows.push(row);
  }
  // occasional ladder
  if (sk.ladders && r() < sk.ladders) {
    for (let t = 0; t < 20; t++) {
      const x = Math.floor(r() * W);
      const y = Math.floor(r() * (H - 1));
      if (rows[y][x] === '=' && rows[y + 1][x] === '=') { rows[y] = rows[y].slice(0, x) + 'H' + rows[y].slice(x + 1); break; }
    }
  }
  // rows[] is bottom-up; maps are written top-down
  return rows.reverse();
}

export function generate(spec, { iters = 3000, seed = 1, limit = 40000, keep = 6 } = {}) {
  const r = rng(seed);
  const best = [];
  const pool = [];
  let tried = 0, solvable = 0;
  for (const sd of spec.seeds || []) {
    const res = evaluate(spec, sd, limit);
    if (res.solvable) pool.push({ ...res, proxy: res.proxy ?? 0, key: 'seed' + pool.length });
    if (res.ok) pushBest(best, res, keep);
  }
  for (let it = 0; it < iters; it++) {
    const sk = pick(r, spec.skeletons);
    const map = randomMap(r, sk);
    const def = { id: spec.id, gentle: spec.gentle ?? 1, handler: spec.handler || 'team', feud: !!spec.feud, map, scales: sk.scales.map((s) => ({ ...s })), props: [], spouts: [], drains: [], entities: [] };
    let board;
    try { board = parseBoard(def); } catch { continue; }
    const segs = board.nodes.filter((n) => n.kind === 'seg');
    const pans = board.nodes.filter((n) => n.kind === 'pan').map((n) => n.id);
    if (segs.length < (spec.minSegs || 3)) continue;
    const cellsOf = (n) => { const c = []; for (let x = n.x0; x <= n.x1; x++) c.push([x, n.y]); return c; };
    const usedSpot = new Set();
    const placeSpot = (filterFn) => {
      const cands = segs.flatMap(cellsOf).filter(([x, y]) => !usedSpot.has(`${x},${y}`) && (!filterFn || filterFn(x, y)));
      if (!cands.length) return null;
      const c = pick(r, cands);
      usedSpot.add(`${c[0]},${c[1]}`);
      return c;
    };
    // spouts / drains (chapter 3+)
    let ok = true;
    for (let k = 0; k < (spec.spouts || 0); k++) { const c = placeSpot((x, y) => y >= board.H - 2); if (!c) ok = false; else def.spouts.push({ id: `spout${k + 1}`, x: c[0], y: c[1] }); }
    for (let k = 0; k < (spec.drains || 0); k++) { const c = placeSpot((x, y) => y <= 1); if (!c) ok = false; else def.drains.push({ id: `drain${k + 1}`, x: c[0], y: c[1] }); }
    if (!ok) continue;
    // entities
    for (const e of spec.entities) {
      const w = Array.isArray(e.w) ? pick(r, e.w) : e.w;
      let at;
      const where = e.where || 'any';
      if (where === 'pan') at = pick(r, pans);
      else if (where === 'seg' || r() < 0.7) { const s = pick(r, segs.filter((n) => !e.minY || n.y >= e.minY).filter((n) => e.maxY === undefined || n.y <= e.maxY)); if (!s) { ok = false; break; } at = [s.x0, s.y]; }
      else at = pick(r, pans);
      def.entities.push({ id: e.id, kind: e.kind, w, size: e.size, side: e.side, cap: e.cap, full: e.full, at });
    }
    if (!ok) continue;
    // bias: most scales start with something in a pan, so they're tilted and docked somewhere
    for (const sc of def.scales) {
      if (r() < (spec.panBias ?? 0.75)) {
        const movable = def.entities.filter((e) => !spec.goal.includes(e.id) || r() < 0.2);
        if (movable.length) pick(r, movable).at = `pan:${sc.id}:${r() < 0.5 ? 'L' : 'R'}`;
      }
    }
    // goal spot: a terrace cell on another level from the goal entities' start
    const g0 = def.entities.find((e) => e.id === spec.goal[0]);
    const startY = typeof g0.at === 'string' ? null : g0.at[1];
    const gc = placeSpot((x, y) => (spec.goalY ? spec.goalY(y, board.H) : true) && y !== startY && (x === 0 || x === board.W - 1 || r() < 0.3));
    if (!gc) continue;
    def.props.push({ id: spec.goalProp, x: gc[0], y: gc[1], place: true });
    def.goal = { at: spec.goal.map((id) => ({ e: id, in: [spec.goalProp] })) };
    tried++;
    const res = evaluate(spec, def, limit);
    if (res.solvable) { solvable++; pushBest(pool, res, 30, 'proxy'); }
    if (res.ok) pushBest(best, res, keep);
  }
  // hill-climb: mutate good designs (in band) and promising ones (solvable, nearest the band)
  const mutIters = spec.mutIters ?? iters;
  for (let it = 0; it < mutIters && (pool.length || best.length); it++) {
    const src = best.length && r() < 0.6 ? best : pool.length ? pool : best;
    let def = pick(r, src).def;
    const nMut = 1 + Math.floor(r() * 3);
    for (let k = 0; k < nMut && def; k++) def = mutate(r, spec, def);
    if (!def) continue;
    const res = evaluate(spec, def, limit);
    if (res.solvable) pushBest(pool, res, 30, 'proxy');
    if (res.ok) pushBest(best, res, keep);
  }
  return { best, tried, solvable };
}

function pushBest(best, res, keep, field = 'score') {
  const key = JSON.stringify([res.def.map, res.def.entities.map((e) => [e.at, e.w]), res.def.props, res.def.spouts, res.def.drains]);
  if (best.some((b) => b.key === key)) return;
  res.key = key;
  best.push(res);
  best.sort((x, y) => y[field] - x[field]);
  if (best.length > keep) best.pop();
}

export function evaluate(spec, def, limit = 40000) {
  let lv, a;
  try { lv = compileLevel(def); a = analyze(lv, limit); } catch { return { ok: false }; }
  if (a.tooBig || a.solution == null) return { ok: false };
  const dist = a.solution < spec.minLen ? spec.minLen - a.solution : a.solution > spec.maxLen ? a.solution - spec.maxLen : 0;
  const maxStates = spec.maxStates || 20000;
  const proxy = Math.min(a.solution, spec.maxLen) * 1.5 + Math.log2(Math.min(a.states, maxStates)) + Math.min(a.deadEndShare, 0.7) * 10 - dist * 4 - (a.states > maxStates ? 10 : 0);
  const out = { ok: false, solvable: true, def, a, proxy };
  if (dist > 0) return out;
  if (a.states > maxStates) return out;
  const g = greedy(lv, 6);
  if (spec.tier !== 'opener' && g.solvedRuns > 0) return out;
  if (spec.filter && !spec.filter(lv, a)) return out;
  const segs = lv.board.nodes.filter((n) => n.kind === 'seg').length;
  const score = a.solution * 1.5 + Math.log2(a.states) * 2 + Math.min(a.deadEndShare, 0.7) * 15 + Math.min(a.firstMoveTraps, 3) * 3 - segs * 0.3 + (spec.tier === 'opener' ? -g.solvedRuns : 0) + (spec.bonus ? spec.bonus(lv, a) : 0);
  return { ok: true, solvable: true, def, a, g, score, proxy: proxy + 20 };
}

function mutate(r, spec, base) {
  const def = JSON.parse(JSON.stringify(base));
  const op = r();
  const H = def.map.length;
  const W = def.map[0].length;
  if (op < 0.4) {
    // flip a terrace cell (not a shaft, not under a spot/prop)
    for (let t = 0; t < 10; t++) {
      const x = Math.floor(r() * W), row = Math.floor(r() * H);
      const y = H - 1 - row;
      const c = def.map[row][x];
      if (c === '|') continue;
      const occupied = [...def.props, ...(def.spouts || []), ...(def.drains || [])].some((q) => q.x === x && q.y === y) || def.entities.some((e) => Array.isArray(e.at) && e.at[0] === x && e.at[1] === y);
      if (occupied) continue;
      def.map[row] = def.map[row].slice(0, x) + (c === '=' ? '.' : '=') + def.map[row].slice(x + 1);
      return def;
    }
    return null;
  }
  let board;
  try { board = parseBoard(def); } catch { return null; }
  const segs = board.nodes.filter((n) => n.kind === 'seg');
  const pans = board.nodes.filter((n) => n.kind === 'pan').map((n) => n.id);
  const randCell = () => { const s = pick(r, segs); return [s.x0 + Math.floor(r() * (s.x1 - s.x0 + 1)), s.y]; };
  if (op < 0.75) {
    const i = Math.floor(r() * def.entities.length);
    const es = spec.entities[i];
    if (es.where === 'seg' || r() < 0.6) { const c = randCell(); if (es.minY && c[1] < es.minY) return null; if (es.maxY !== undefined && c[1] > es.maxY) return null; def.entities[i].at = c; }
    else def.entities[i].at = pick(r, pans);
    return def;
  }
  if (op < 0.85) {
    const i = Math.floor(r() * def.entities.length);
    const es = spec.entities[i];
    if (!Array.isArray(es.w)) return null;
    def.entities[i].w = pick(r, es.w);
    return def;
  }
  // move the goal prop (or a spout/drain)
  const c = randCell();
  if (spec.goalY && !spec.goalY(c[1], H)) return null;
  const list = [...def.props, ...(def.spouts || []), ...(def.drains || [])];
  if (list.some((q) => q.x === c[0] && q.y === c[1])) return null;
  const q = pick(r, list);
  if (q.id.startsWith('spout') && c[1] < H - 2) return null;
  if (q.id.startsWith('drain') && c[1] > 1) return null;
  q.x = c[0]; q.y = c[1];
  return def;
}

export function render(res) {
  const lv = compileLevel(res.def);
  const p = solve(lv);
  const b = lv.board;
  const lines = [];
  const ents = res.def.entities;
  const H = b.H;
  for (let y = H - 1; y >= 0; y--) {
    let row = '';
    for (let x = 0; x < b.W; x++) {
      const sp = [...res.def.props, ...(res.def.spouts || []), ...(res.def.drains || [])].find((q) => q.x === x && q.y === y);
      const en = ents.find((e) => Array.isArray(e.at) && e.at[0] === x && e.at[1] === y);
      row += sp ? (sp.id.startsWith('spout') ? 'S' : sp.id.startsWith('drain') ? 'D' : 'G') : en ? en.id[0].toUpperCase() : b.cell(x, y);
    }
    lines.push(`    '${b.cell(0, y) !== undefined ? res.def.map[H - 1 - y] : ''}',   ${row}  y${y}`);
  }
  return `score ${res.score.toFixed(1)} | len ${res.a.solution} states ${res.a.states} dead ${(res.a.deadEndShare * 100).toFixed(0)}% traps1 ${res.a.firstMoveTraps}/${res.a.firstMoves}\n${lines.join('\n')}\n    scales ${JSON.stringify(res.def.scales)}\n    ents ${ents.map((e) => `${e.id}=${e.w}@${typeof e.at === 'string' ? e.at : e.at.join(',')}`).join(' ')} goal ${JSON.stringify(res.def.props.map((q) => [q.id, q.x, q.y]))} spouts ${JSON.stringify(res.def.spouts)} drains ${JSON.stringify(res.def.drains)}\n    sol: ${p.map((m) => `${lv.ents[m.e].id}→${b.nodes[m.to].id.replace('seg:', '').replace('spot:', '@')}`).join(' ')}`;
}
