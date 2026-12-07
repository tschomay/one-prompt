// Best in Show — solver and naive agent. Pure; shared by hints, the verifier and tests.
import { startState, legalMoves, applyMove, stateKey, isWon, canPlant, KINDS, PLANTS } from './rules.js';

// Breadth-first search over states for the SHORTEST winning move list (plantings + day ends).
// Returns { moves, states } where moves is null when no win is reachable within the budget.
// `budget` caps the number of distinct states expanded (keeps hint lookups fast on phones).
export function solve(chapter, from, { budget = 400000 } = {}) {
  const start = from;
  if (isWon(start)) return { moves: [], states: 1, exhausted: false };
  const startKey = stateKey(start);
  const seen = new Map([[startKey, { parent: null, move: null, state: start }]]);
  const queue = [startKey];
  let head = 0;
  while (head < queue.length) {
    if (seen.size > budget) return { moves: null, states: seen.size, exhausted: true };
    const key = queue[head++];
    const node = seen.get(key);
    for (const m of legalMoves(chapter, node.state)) {
      const next = applyMove(chapter, node.state, m);
      const k = stateKey(next);
      if (seen.has(k)) continue;
      seen.set(k, { parent: key, move: m, state: next });
      if (isWon(next)) {
        return { moves: reconstruct(seen, k), states: seen.size, exhausted: false };
      }
      queue.push(k);
    }
  }
  return { moves: null, states: seen.size, exhausted: false };
}

// Depth-first search for ANY winning move list, for boards too big to search breadth-first.
// Plantings are tried before day ends; visited states are never re-expanded. Returns moves or null.
export function solveAny(chapter, from, { maxDepth = 40, budget = 2_000_000 } = {}) {
  const seen = new Set();
  const path = [];
  let nodes = 0;
  function dfs(s, depth) {
    if (isWon(s)) return true;
    if (depth >= maxDepth || nodes > budget) return false;
    const k = stateKey(s);
    if (seen.has(k)) return false;
    seen.add(k);
    nodes++;
    const moves = legalMoves(chapter, s);
    // Day ends last; plantings of kinds the exhibits name first; then reading order.
    const prio = (k) => {
      const i = chapter.exhibits.findIndex((e) => e.kind === k);
      return i < 0 ? 99 : i;
    };
    moves.sort((a, b) => (a.type === 'end') - (b.type === 'end') || prio(a.kind) - prio(b.kind) || (a.cell ?? 0) - (b.cell ?? 0));
    for (const m of moves) {
      path.push(m);
      if (dfs(applyMove(chapter, s, m), depth + 1)) return true;
      path.pop();
    }
    return false;
  }
  const ok = dfs(from, 0);
  return { moves: ok ? path.slice() : null, nodes, exhausted: !ok && nodes > budget };
}

function reconstruct(seen, key) {
  const out = [];
  let k = key;
  while (seen.get(k).parent !== null) {
    out.push(seen.get(k).move);
    k = seen.get(k).parent;
  }
  return out.reverse();
}

// Naive agent: the player who reads the exhibit list and plants what it names, in reading order,
// next free plot, ignoring neighbours entirely. Used to prove a chapter is not solved by reading
// the list. Returns the moves it chose until the chapter is won or it runs out of ideas.
export function naivePlay(chapter, from = startState(chapter), maxMoves = 60) {
  let s = from;
  const moves = [];
  for (let step = 0; step < maxMoves && !isWon(s) && !s.lost; step++) {
    const m = naiveMove(chapter, s);
    if (!m) break;
    moves.push(m);
    s = applyMove(chapter, s, m);
  }
  return { moves, won: isWon(s), state: s };
}

export function naiveMove(chapter, s) {
  const legal = legalMoves(chapter, s);
  const ends = legal.find((m) => m.type === 'end');
  const plants = legal.filter((m) => m.type === 'plant');
  if (s.actions > 0 && plants.length) {
    // Want the kind of the first unshown exhibit, if it has packets; else anything. Reading order.
    const idx = s.shown.findIndex((b) => !b);
    const want = idx >= 0 ? chapter.exhibits[idx].kind : null;
    const wanted = plants.filter((m) => m.kind === want && canPlant(chapter, s, m.cell, m.kind).ok);
    const pick = (wanted.length ? wanted : plants).slice().sort((a, b) => a.cell - b.cell)[0];
    if (pick) return pick;
  }
  return ends;
}

// Describe a move for hints and logs, using the names the screen shows.
export function describeMove(m) {
  if (m.type === 'end') return 'End the day';
  return `Plant ${PLANTS[m.kind].name} in plot ${m.cell}`;
}

export { KINDS };
