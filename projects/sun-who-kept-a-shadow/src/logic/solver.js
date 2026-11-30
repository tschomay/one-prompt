// Breadth-first search over puzzle states. Every action (one drag of the sun, one walk of Dot,
// one walk of Ambrose, Gloria's lean) costs 1, so the first solution found is a shortest one in
// the units a player thinks in.

import { apply, ambroseTargets, canLean, dotTargets, isWin, stateKey, sunRange } from './rules.js';

export function actionsFrom(L, s) {
  const out = [];
  if (s.done) return out;
  const [lo, hi] = sunRange(L, s);
  for (let k = lo; k <= hi; k++) if (k !== s.sun) out.push({ type: 'sun', to: k });
  // Eclipse levels: the eclipse stop is reachable only as a single step from a neighbour.
  if (L.eclipseStop >= 0 && Math.abs(L.eclipseStop - s.sun) === 1 && s.dot === L.goal) out.push({ type: 'sun', to: L.eclipseStop });
  for (const t of dotTargets(L, s).keys()) out.push({ type: 'dot', to: t });
  for (const t of ambroseTargets(L, s).keys()) out.push({ type: 'amb', to: t });
  if (canLean(L, s)) out.push({ type: 'lean' });
  return out;
}

/**
 * Shortest action sequence from `start` to a win, or null.
 * Returns { actions, states, explored } (states[i] is the state *after* actions[i]).
 */
export function solve(L, start, { maxStates = 300000 } = {}) {
  if (isWin(L, start)) return { actions: [], states: [], explored: 1 };
  const seen = new Map([[stateKey(start), null]]);
  const q = [start];
  let head = 0;
  while (head < q.length) {
    const s = q[head++];
    for (const a of actionsFrom(L, s)) {
      const r = apply(L, s, a);
      if (!r.ok) continue;
      const k = stateKey(r.state);
      if (seen.has(k)) continue;
      seen.set(k, { from: s, action: a, state: r.state });
      if (isWin(L, r.state)) {
        const actions = [];
        const states = [];
        let node = seen.get(k);
        while (node) {
          actions.push(node.action);
          states.push(node.state);
          node = seen.get(stateKey(node.from));
        }
        return { actions: actions.reverse(), states: states.reverse(), explored: seen.size };
      }
      if (seen.size > maxStates) return null;
      q.push(r.state);
    }
  }
  return null;
}

/** Count every reachable state (for difficulty stats and dead-end detection). */
export function explore(L, start, { maxStates = 300000 } = {}) {
  const seen = new Set([stateKey(start)]);
  const q = [start];
  let head = 0;
  let wins = 0;
  while (head < q.length && seen.size <= maxStates) {
    const s = q[head++];
    if (isWin(L, s)) { wins++; continue; }
    for (const a of actionsFrom(L, s)) {
      const r = apply(L, s, a);
      if (!r.ok) continue;
      const k = stateKey(r.state);
      if (seen.has(k)) continue;
      seen.add(k);
      q.push(r.state);
    }
  }
  return { states: seen.size, wins, capped: seen.size > maxStates };
}
