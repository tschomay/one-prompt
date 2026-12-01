// The rules of Makeweight, as one pure module (no DOM, no three.js).
//
// ONE verb: move one thing (a creature, a crate, a jug) to a place it can reach.
// Then every scale settles:
//   - the heavier pan sinks one terrace, the lighter pan rises one terrace;
//   - equal weights bring the scale to rest LEVEL (both pans at the middle terrace);
//   - porcelain cracks on a rough ride, so a scale will not swing with a creature aboard if the
//     two pans differ by more than its gentle limit (usually 1). Then the move is refused.
// Plus, introduced chapter by chapter:
//   - cargo can only be moved while the creatures in the same place together weigh at least as
//     much as it (a team lift);
//   - jugs fill under a spout and empty at a drain (weight you can pour);
//   - the feud: an Upper and a Lower creature will not share a pan.
// Always: ladders are for small folk. Big creatures (size 2: seal, goat, pig) and cargo can't use them.
//
// State is plain arrays so the solver can hash it cheaply:
//   at[e]    node index of entity e
//   pos[s]   -1 left pan down · 0 level · +1 right pan down
//   water[e] 1 when jug e is full (0 for everything else)

import { parseBoard } from './board.js';

export function compileLevel(def) {
  const board = parseBoard(def);
  const ents = def.entities.map((e, i) => ({
    i,
    id: e.id,
    kind: e.kind || 'creature', // creature | cargo | jug
    w: e.w,
    size: e.size ?? 1,
    side: e.side || null, // 'upper' | 'lower' | null
    cap: e.cap ?? 0, // jug water weight when full
    name: e.name || e.id,
    look: e.look || e.id,
  }));
  const entIndex = new Map(ents.map((e) => [e.id, e.i]));
  const start = {
    at: def.entities.map((e) => board.resolve(e.at)),
    pos: (def.scales || []).map(() => 0),
    water: def.entities.map((e) => (e.full ? 1 : 0)),
  };
  const goal = {
    at: (def.goal.at || []).map((g) => ({ e: entIndex.get(g.e), nodes: g.in.map((w) => board.resolve(w)) })),
    pos: (def.goal.pos || []).map((g) => ({ s: board.scales.findIndex((s) => s.id === g.s), pos: g.pos })),
    // "these two creatures are in opposite pans of scale s"
    apart: (def.goal.apart || []).map((g) => ({ s: board.scales.findIndex((s) => s.id === g.s), a: entIndex.get(g.a), b: entIndex.get(g.b) })),
  };
  for (const g of goal.at) if (g.e === undefined) throw new Error(`goal names unknown entity in ${def.id}`);
  const lv = { def, id: def.id, board, ents, entIndex, start, goal, feud: !!def.feud, handler: def.handler || 'team' };
  // A scale starts wherever its pans' contents put it, unless the level says otherwise.
  board.scales.forEach((sc, i) => {
    const c = panContents(lv, start, i);
    start.pos[i] = def.scales[i].pos ?? (c.wL > c.wR ? -1 : c.wR > c.wL ? 1 : 0);
  });
  const v = validateStart(lv);
  if (v) throw new Error(`${def.id}: ${v}`);
  return lv;
}

export const cloneState = (s) => ({ at: s.at.slice(), pos: s.pos.slice(), water: s.water.slice() });
export const stateKey = (s) => s.at.join(',') + '|' + s.pos.join(',') + '|' + s.water.join('');

export function weightOf(lv, st, e) {
  const E = lv.ents[e];
  return E.w + (E.kind === 'jug' && st.water[e] ? E.cap : 0);
}

export function panContents(lv, st, s) {
  const sc = lv.board.scales[s];
  const out = { L: [], R: [], wL: 0, wR: 0, sizeL: 0, sizeR: 0 };
  for (let e = 0; e < lv.ents.length; e++) {
    const n = st.at[e];
    if (n === sc.L) { out.L.push(e); out.wL += weightOf(lv, st, e); out.sizeL += lv.ents[e].size; }
    else if (n === sc.R) { out.R.push(e); out.wR += weightOf(lv, st, e); out.sizeR += lv.ents[e].size; }
  }
  return out;
}

// Which nodes are connected right now (component id per node). `big` = without ladders.
export function components(lv, st, big = false) {
  const { nodes, scales } = lv.board;
  const { groupOf, nGroups } = big ? lv.board.big : lv.board.small;
  const parent = Array.from({ length: nGroups + nodes.length }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  const key = (n) => (groupOf[n] >= 0 ? groupOf[n] : nGroups + n);
  for (const sc of scales) {
    const d = sc.dock[st.pos[sc.i] + 1];
    for (const n of d.L) union(key(sc.L), key(n));
    for (const n of d.R) union(key(sc.R), key(n));
  }
  return nodes.map((_, n) => find(key(n)));
}

const isCreature = (lv, e) => lv.ents[e].kind === 'creature';

// Settle every scale after a move. Returns { ok, swings, rough } where rough names the refusing scale.
function settle(lv, st) {
  const swings = [];
  for (const sc of lv.board.scales) {
    const c = panContents(lv, st, sc.i);
    const target = c.wL > c.wR ? -1 : c.wR > c.wL ? 1 : 0;
    const from = st.pos[sc.i];
    if (target === from) continue;
    const delta = Math.abs(c.wL - c.wR);
    const riders = [...c.L, ...c.R].filter((e) => isCreature(lv, e));
    if (riders.length && delta > sc.gentle) {
      return { ok: false, rough: { scale: sc.i, delta, riders, target, from } };
    }
    swings.push({ scale: sc.i, from, to: target, delta, riders, cargo: [...c.L, ...c.R].filter((e) => !isCreature(lv, e)) });
  }
  for (const sw of swings) st.pos[sw.scale] = sw.to;
  return { ok: true, swings };
}

// Attempt a move. Never mutates `st`. Returns { ok, reason, next, swings, poured }.
// `comp` may be passed in (components of st) to save work in the solver.
export function tryMove(lv, st, e, to, comp = null) {
  const E = lv.ents[e];
  const from = st.at[e];
  if (from === to) return { ok: false, reason: 'same' };
  comp = comp || { small: components(lv, st, false), big: components(lv, st, true) };
  const usesLadders = E.kind === 'creature' && E.size < 2;
  const my = usesLadders ? comp.small : comp.big;
  if (my[from] !== my[to]) return { ok: false, reason: lv.board.ladderEdges.length && comp.small[from] === comp.small[to] ? 'no_ladders' : 'unreachable' };
  if (E.kind !== 'creature') {
    // Cargo needs lifting: the creatures here, together, must weigh at least as much as it.
    const w = weightOf(lv, st, e);
    let team = 0;
    let any = false;
    for (let c = 0; c < lv.ents.length; c++) {
      if (!isCreature(lv, c) || comp.big[st.at[c]] !== comp.big[from]) continue;
      any = true;
      team += lv.ents[c].w;
    }
    if (!any) return { ok: false, reason: 'nobody', weight: w };
    if (lv.handler !== 'any' && team < w) return { ok: false, reason: 'too_heavy', weight: w, team };
  }
  const node = lv.board.nodes[to];
  if (node.kind === 'pan') {
    const sc = lv.board.scales[node.scale];
    const c = panContents(lv, st, node.scale);
    const used = node.side < 0 ? c.sizeL : c.sizeR;
    if (used + E.size > sc.cap) return { ok: false, reason: 'pan_full' };
    if (lv.feud && E.kind === 'creature' && E.side) {
      const mates = node.side < 0 ? c.L : c.R;
      const clash = mates.find((m) => lv.ents[m].kind === 'creature' && lv.ents[m].side && lv.ents[m].side !== E.side);
      if (clash !== undefined) return { ok: false, reason: 'feud', with: clash };
    }
  }
  const next = cloneState(st);
  next.at[e] = to;
  let poured = null;
  if (E.kind === 'jug' && node.kind === 'spot') {
    if (node.role === 'spout' && !next.water[e]) { next.water[e] = 1; poured = 'fill'; }
    else if (node.role === 'drain' && next.water[e]) { next.water[e] = 0; poured = 'empty'; }
  }
  const s = settle(lv, next);
  if (!s.ok) return { ok: false, reason: 'rough', rough: s.rough };
  return { ok: true, next, swings: s.swings, poured };
}

// Every legal move from st: [{ e, to, next }]
export function legalMoves(lv, st) {
  const small = components(lv, st, false);
  const big = lv.board.ladderEdges.length ? components(lv, st, true) : small;
  const comp = { small, big };
  const out = [];
  const n = lv.board.nodes.length;
  for (let e = 0; e < lv.ents.length; e++) {
    const E = lv.ents[e];
    const my = E.kind === 'creature' && E.size < 2 ? small : big;
    const c0 = my[st.at[e]];
    for (let to = 0; to < n; to++) {
      if (to === st.at[e] || my[to] !== c0) continue;
      const r = tryMove(lv, st, e, to, comp);
      if (r.ok) out.push({ e, to, next: r.next });
    }
  }
  return out;
}

export function isGoal(lv, st) {
  for (const g of lv.goal.at) if (!g.nodes.includes(st.at[g.e])) return false;
  for (const g of lv.goal.pos) if (st.pos[g.s] !== g.pos) return false;
  for (const g of lv.goal.apart) {
    const sc = lv.board.scales[g.s];
    const a = st.at[g.a];
    const b = st.at[g.b];
    if (!((a === sc.L && b === sc.R) || (a === sc.R && b === sc.L))) return false;
  }
  return true;
}

// The start state must be settled (no scale would swing) and legal (pan sizes, feud).
function validateStart(lv) {
  const st = cloneState(lv.start);
  for (const sc of lv.board.scales) {
    const c = panContents(lv, st, sc.i);
    const target = c.wL > c.wR ? -1 : c.wR > c.wL ? 1 : 0;
    if (target !== st.pos[sc.i]) return `scale ${sc.id} starts at ${st.pos[sc.i]} but its pans say ${target}`;
    if (c.sizeL > sc.cap || c.sizeR > sc.cap) return `scale ${sc.id} starts overfull`;
  }
  return null;
}

// What the player sees when they pick something up: every place it could go, with a verdict.
export function destinations(lv, st, e) {
  const comp = { small: components(lv, st, false), big: components(lv, st, true) };
  const E = lv.ents[e];
  const my = E.kind === 'creature' && E.size < 2 ? comp.small : comp.big;
  const out = [];
  for (let to = 0; to < lv.board.nodes.length; to++) {
    if (to === st.at[e] || my[to] !== my[st.at[e]]) continue;
    const r = tryMove(lv, st, e, to, comp);
    out.push({ to, ok: r.ok, reason: r.reason, rough: r.rough, swings: r.swings, next: r.next, poured: r.poured });
  }
  return out;
}
