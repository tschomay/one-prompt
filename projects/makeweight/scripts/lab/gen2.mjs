// Reach-based generator: random start → BFS → pick the goal place whose distance is in band.
import { compileLevel, legalMoves, stateKey } from '../../src/logic/rules.js';
import { parseBoard } from '../../src/logic/board.js';
import { evaluate } from './gen.mjs';
import { rng } from './gen.mjs';
const pick = (r, a) => a[Math.floor(r() * a.length)];

function randomMap(r, sk) {
  const { W, H, scales } = sk;
  const shaft = new Set();
  for (const s of scales) for (const x of [s.l, s.r]) for (let dy = -1; dy <= 1; dy++) shaft.add(`${x},${s.y + dy}`);
  const rows = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      if (shaft.has(`${x},${y}`)) { row += '|'; continue; }
      let p = sk.density ?? 0.5;
      if (shaft.has(`${x - 1},${y}`) || shaft.has(`${x + 1},${y}`)) p += 0.3;
      if (scales.some((s) => s.y === y && x > s.l && x < s.r)) p = sk.base ?? 0.55;
      row += r() < p ? '=' : '.';
    }
    rows.push(row);
  }
  const nL = sk.nLadders ?? (r() < 0.6 ? 1 + Math.floor(r() * 2) : 0);
  for (let k = 0; k < nL; k++) {
    for (let t = 0; t < 30; t++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * (H - 1));
      if (rows[y][x] === '=' && (rows[y + 1][x] === '=' || rows[y + 1][x] === 'H')) { rows[y] = rows[y].slice(0, x) + 'H' + rows[y].slice(x + 1); break; }
    }
  }
  return rows.reverse();
}

// BFS distances: for each state, depth; returns map nodeIndexSet->min depth for goal ents together
function reach(lv, goalEnts, limit) {
  const seen = new Map([[stateKey(lv.start), 0]]);
  let frontier = [lv.start];
  const best = new Map(); // node -> depth (all goal ents on that node)
  let depth = 0;
  while (frontier.length) {
    for (const s of frontier) {
      const n0 = s.at[goalEnts[0]];
      if (goalEnts.every((e) => s.at[e] === n0) && !best.has(n0)) best.set(n0, depth);
    }
    const next = [];
    for (const s of frontier) {
      for (const m of legalMoves(lv, s)) {
        const k = stateKey(m.next);
        if (seen.has(k)) continue;
        seen.set(k, depth + 1);
        if (seen.size > limit) return { tooBig: true };
        next.push(m.next);
      }
    }
    frontier = next;
    depth++;
  }
  return { best, states: seen.size };
}

export function generate2(spec, { iters = 3000, seed = 1, limit = 20000, keep = 8, seconds = 0 } = {}) {
  const t0 = Date.now();
  const r = rng(seed);
  const best = [];
  let tried = 0;
  for (let it = 0; it < iters; it++) {
    if (seconds && Date.now() - t0 > seconds * 1000) break;
    const sk = pick(r, spec.skeletons);
    const def = { id: spec.id, gentle: spec.gentle ?? 1, handler: spec.handler || 'team', feud: !!spec.feud, map: randomMap(r, sk), scales: sk.scales.map((s) => ({ ...s })), props: [], spouts: [], drains: [], entities: [] };
    let board;
    try { board = parseBoard(def); } catch { continue; }
    const segs = board.nodes.filter((n) => n.kind === 'seg');
    const pans = board.nodes.filter((n) => n.kind === 'pan').map((n) => n.id);
    if (segs.length < 3) continue;
    const used = new Set();
    const cellIn = (n) => { const x = n.x0 + Math.floor(r() * (n.x1 - n.x0 + 1)); return [x, n.y]; };
    let ok = true;
    for (let k = 0; k < (spec.spouts || 0); k++) { const s = pick(r, segs.filter((n) => n.y >= board.H - 2)); if (!s) { ok = false; break; } const c = cellIn(s); if (used.has(c + '')) { ok = false; break; } used.add(c + ''); def.spouts.push({ id: `spout${k + 1}`, x: c[0], y: c[1] }); }
    for (let k = 0; k < (spec.drains || 0); k++) { const s = pick(r, segs.filter((n) => n.y <= 1)); if (!s) { ok = false; break; } const c = cellIn(s); if (used.has(c + '')) { ok = false; break; } used.add(c + ''); def.drains.push({ id: `drain${k + 1}`, x: c[0], y: c[1] }); }
    if (!ok) continue;
    for (const e of spec.entities) {
      const w = Array.isArray(e.w) ? pick(r, e.w) : e.w;
      let at;
      const segOk = segs.filter((n) => (e.minY === undefined || n.y >= e.minY) && (e.maxY === undefined || n.y <= e.maxY));
      if (e.where === 'pan' || (e.where !== 'seg' && r() < (spec.panP ?? 0.35))) at = pick(r, pans);
      else { if (!segOk.length) { ok = false; break; } at = [pick(r, segOk).x0, 0]; const s = segOk.find((n) => n.x0 === at[0]) || pick(r, segOk); at = cellIn(s); }
      def.entities.push({ id: e.id, kind: e.kind, w, size: e.size, side: e.side, cap: e.cap, full: e.full, at });
    }
    if (!ok) continue;
    let lv;
    try { lv = compileLevel({ ...def, goal: { at: [] } }); } catch { continue; }
    tried++;
    const goalEnts = spec.goal.map((id) => lv.entIndex.get(id));
    const R = reach(lv, goalEnts, limit);
    if (R.tooBig) continue;
    // candidate goal segments in band, at allowed heights
    const startNode = lv.board.nodes[lv.start.at[goalEnts[0]]];
    const startY = startNode.kind === 'pan' ? null : startNode.y;
    const dirOk = (y) => !spec.dir || startY === null || (spec.dir === 'up' ? y > startY : y < startY);
    const cands = [...R.best.entries()].filter(([n, d]) => lv.board.nodes[n].kind === 'seg' && d >= spec.minLen && d <= spec.maxLen && dirOk(lv.board.nodes[n].y) && (!spec.goalY || spec.goalY(lv.board.nodes[n].y, lv.board.H)));
    if (!cands.length) continue;
    cands.sort((a, b) => b[1] - a[1]);
    const [n] = cands[Math.floor(r() * Math.min(2, cands.length))];
    const seg = lv.board.nodes[n];
    // place the goal spot at an end of the segment (doors, boats, gates sit at edges)
    let xs = [seg.x0, seg.x1].filter((x) => !used.has([x, seg.y] + ''));
    if (spec.edge) xs = xs.filter((x) => x === 0 || x === lv.board.W - 1);
    if (!xs.length) continue;
    const gx = pick(r, xs);
    def.props.push({ id: spec.goalProp, x: gx, y: seg.y, place: true });
    def.goal = { at: spec.goal.map((id) => ({ e: id, in: [spec.goalProp] })) };
    const res = evaluate(spec, def, limit);
    if (!res.ok) continue;
    const key = JSON.stringify([def.map, def.entities.map((e) => [e.at, e.w]), def.props]);
    if (best.some((b) => b.key === key)) continue;
    res.key = key;
    best.push(res);
    best.sort((x, y) => y.score - x.score);
    if (best.length > keep) best.pop();
  }
  return { best, tried };
}
