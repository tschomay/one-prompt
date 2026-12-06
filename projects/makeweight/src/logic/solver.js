// Breadth-first solver, difficulty metrics and a naive greedy agent.
// Used by the hint system (tier 3 = next step of a shortest solution from the player's state),
// the verify script, the design search and the playthrough bot.

import { legalMoves, isGoal, stateKey, cloneState } from './rules.js';

// Shortest solution from `st` as [{e, to}], or null. `limit` caps explored states.
export function solve(lv, st = lv.start, limit = 400000) {
  if (isGoal(lv, st)) return [];
  const k0 = stateKey(st);
  const prev = new Map([[k0, null]]);
  let frontier = [st];
  while (frontier.length) {
    const next = [];
    for (const s of frontier) {
      const ks = stateKey(s);
      for (const m of legalMoves(lv, s)) {
        const k = stateKey(m.next);
        if (prev.has(k)) continue;
        prev.set(k, { k: ks, e: m.e, to: m.to });
        if (isGoal(lv, m.next)) {
          const path = [];
          let cur = k;
          while (prev.get(cur)) { const p = prev.get(cur); path.push({ e: p.e, to: p.to }); cur = p.k; }
          return path.reverse();
        }
        if (prev.size > limit) return undefined; // too big
        next.push(m.next);
      }
    }
    frontier = next;
  }
  return null;
}

// Full exploration: reachable states, shortest solution, dead-end states (no path to goal),
// branching. Dead ends are computed by a reverse search over the explored graph.
export function analyze(lv, limit = 400000) {
  const keys = [];
  const index = new Map();
  const edges = []; // edges[i] = [j...]
  const goalStates = [];
  const add = (s) => {
    const k = stateKey(s);
    if (index.has(k)) return index.get(k);
    const i = keys.length;
    keys.push(k);
    index.set(k, i);
    edges.push(null);
    queue.push(s);
    if (isGoal(lv, s)) goalStates.push(i);
    return i;
  };
  const queue = [];
  add(lv.start);
  const depth = [0];
  let head = 0;
  let solution = -1;
  let moves = 0;
  while (head < queue.length) {
    if (keys.length > limit) return { tooBig: true, states: keys.length };
    const s = queue[head];
    const i = head++;
    const out = [];
    for (const m of legalMoves(lv, s)) {
      const before = keys.length;
      const j = add(m.next);
      if (keys.length > before) depth[j] = depth[i] + 1;
      out.push(j);
      moves++;
    }
    edges[i] = out;
    if (solution < 0 && isGoal(lv, s)) solution = depth[i];
  }
  // reverse reachability from goal states
  const rev = keys.map(() => []);
  edges.forEach((out, i) => out.forEach((j) => rev[j].push(i)));
  const canWin = new Uint8Array(keys.length);
  const stack = [...goalStates];
  for (const g of goalStates) canWin[g] = 1;
  while (stack.length) {
    const j = stack.pop();
    for (const i of rev[j]) if (!canWin[i]) { canWin[i] = 1; stack.push(i); }
  }
  let deadEnds = 0;
  for (let i = 0; i < keys.length; i++) if (!canWin[i]) deadEnds++;
  // dead-end states one move from the start (a careless first move ruins it)
  const firstMoveTraps = edges[0].filter((j) => !canWin[j]).length;
  // how many states on a shortest route are "decision points" with a tempting dead end
  return {
    states: keys.length,
    solution: solution < 0 ? null : solution,
    deadEnds,
    deadEndShare: deadEnds / keys.length,
    firstMoves: edges[0].length,
    firstMoveTraps,
    goals: goalStates.length,
    branching: moves / keys.length,
  };
}

// The naive agent: always takes the move that looks most like progress (lowest heuristic:
// goal things closer to their goal level, goal scales in their goal position), never revisits a
// state, allows a few sideways steps, and gives up at a local minimum. Several tie-break orders.
export function heuristic(lv, st) {
  const nodes = lv.board.nodes;
  const levelOf = (n) => {
    const nd = nodes[n];
    if (nd.kind === 'pan') {
      const sc = lv.board.scales[nd.scale];
      const d = sc.dock[st.pos[sc.i] + 1];
      return nd.side < 0 ? d.ly : d.ry;
    }
    return nd.y;
  };
  const xOf = (n) => {
    const nd = nodes[n];
    if (nd.kind === 'pan') return nd.x;
    if (nd.kind === 'spot') return nd.x;
    return (nd.x0 + nd.x1) / 2;
  };
  let h = 0;
  for (const g of lv.goal.at) {
    const n = st.at[g.e];
    if (g.nodes.includes(n)) continue;
    let best = Infinity;
    for (const t of g.nodes) best = Math.min(best, Math.abs(levelOf(n) - levelOf(t)) * 3 + Math.abs(xOf(n) - xOf(t)) * 0.25);
    h += best + 1;
  }
  for (const g of lv.goal.pos) if (st.pos[g.s] !== g.pos) h += 2;
  for (const g of lv.goal.apart) {
    const sc = lv.board.scales[g.s];
    if (st.at[g.a] !== sc.L && st.at[g.a] !== sc.R) h += 2;
    if (st.at[g.b] !== sc.L && st.at[g.b] !== sc.R) h += 2;
  }
  return h;
}

function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function greedyRun(lv, seed = 0, maxSteps = 200, maxSideways = 12) {
  const rand = mulberry(seed + 1);
  const goalEnts = new Set(lv.goal.at.map((g) => g.e));
  let st = cloneState(lv.start);
  const seen = new Set([stateKey(st)]);
  let h = heuristic(lv, st);
  let sideways = 0;
  for (let step = 0; step < maxSteps; step++) {
    if (isGoal(lv, st)) return { solved: true, steps: step };
    const cands = legalMoves(lv, st)
      .filter((m) => !seen.has(stateKey(m.next)))
      .map((m) => ({ m, h: heuristic(lv, m.next), g: goalEnts.has(m.e) ? 0 : 1, r: seed === 0 ? 0 : rand() }));
    if (!cands.length) return { solved: false, steps: step, why: 'no new moves' };
    cands.sort((a, b) => a.h - b.h || a.g - b.g || a.r - b.r);
    const best = cands[0];
    if (best.h > h) return { solved: false, steps: step, why: 'local minimum' };
    if (best.h === h) { if (++sideways > maxSideways) return { solved: false, steps: step, why: 'plateau' }; }
    else sideways = 0;
    st = best.m.next;
    h = best.h;
    seen.add(stateKey(st));
  }
  return { solved: isGoal(lv, st), steps: maxSteps, why: 'step limit' };
}

export function greedy(lv, runs = 6) {
  const results = [];
  for (let s = 0; s < runs; s++) results.push(greedyRun(lv, s));
  return { solvedRuns: results.filter((r) => r.solved).length, runs, results };
}

// Hint tier 3: the first move of a shortest solution from st, or { deadEnd: true }.
export function nextStep(lv, st) {
  const path = solve(lv, st, 200000);
  if (path === null) return { deadEnd: true };
  if (path === undefined) return { unknown: true };
  if (!path.length) return { done: true };
  return { move: path[0], remaining: path.length };
}
