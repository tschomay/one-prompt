// Exhaustive solver + difficulty metrics for a case. Arrangements are injective maps of the
// case's suspects into its rooms (9P6 = 60,480 at most), so brute force is exact and fast.
import { ROOMS, clueHolds, culpritOf, clueStatus } from './rules.js';

export function caseRooms(c) {
  return c.rooms || ROOMS.map((r) => r.id);
}

export function* arrangements(c) {
  const rooms = caseRooms(c);
  const gs = c.suspects;
  const used = new Array(rooms.length).fill(false);
  const arr = {};
  function* rec(i) {
    if (i === gs.length) { yield { ...arr }; return; }
    for (let k = 0; k < rooms.length; k++) {
      if (used[k]) continue;
      used[k] = true; arr[gs[i]] = rooms[k];
      yield* rec(i + 1);
      used[k] = false;
    }
    delete arr[gs[i]];
  }
  yield* rec(0);
}

// Precompute: every arrangement that has an occupied crime room, and a bitset per clue.
export function analyse(c) {
  const all = [];
  for (const a of arrangements(c)) if (culpritOf(c, a)) all.push(a);
  const n = all.length;
  const words = Math.ceil(n / 32);
  const bits = c.clues.map((cl) => {
    const b = new Uint32Array(words);
    for (let i = 0; i < n; i++) if (clueHolds(c, cl, all[i])) b[i >>> 5] |= 1 << (i & 31);
    return b;
  });
  return { all, n, words, bits };
}

function andSet(A, idxs) {
  const out = new Uint32Array(A.words).fill(0xffffffff);
  const tail = A.n & 31;
  if (tail) out[A.words - 1] = ((1 << tail) >>> 0) - 1;
  for (const i of idxs) { const b = A.bits[i]; for (let w = 0; w < A.words; w++) out[w] &= b[w]; }
  return out;
}
function members(A, set) {
  const out = [];
  for (let w = 0; w < A.words; w++) { let x = set[w]; while (x) { const t = x & -x; const bit = 31 - Math.clz32(t); out.push(w * 32 + bit); x ^= t; } }
  return out;
}

export function solutions(c, A = analyse(c), idxs = c.clues.map((_, i) => i)) {
  return members(A, andSet(A, idxs)).map((i) => A.all[i]);
}

// Smallest number of clues whose combination already fixes WHO the culprit is.
export function minCluesForCulprit(c, A = analyse(c)) {
  const k = c.clues.length;
  let best = Infinity;
  for (let mask = 1; mask < 1 << k; mask++) {
    const size = popcount(mask);
    if (size >= best) continue;
    const idxs = []; for (let i = 0; i < k; i++) if (mask & (1 << i)) idxs.push(i);
    const sols = members(A, andSet(A, idxs));
    if (!sols.length) continue;
    const who = culpritOf(c, A.all[sols[0]]);
    if (sols.every((s) => culpritOf(c, A.all[s]) === who)) best = size;
  }
  return best;
}
const popcount = (x) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };

// Which clues are necessary for uniqueness (removing it leaves > 1 solution).
export function necessity(c, A = analyse(c)) {
  return c.clues.map((_, i) => {
    const idxs = c.clues.map((_, j) => j).filter((j) => j !== i);
    return members(A, andSet(A, idxs)).length > 1;
  });
}

// A naive player: takes suspects in order, puts each in the first free room that doesn't
// make any clue go ✗ right now (using the same live statuses the UI shows), never backtracks.
export function naiveAgent(c, order = c.suspects, roomOrder = caseRooms(c)) {
  const partial = {};
  for (const g of order) {
    let placed = false;
    for (const r of roomOrder) {
      if (Object.values(partial).includes(r)) continue;
      partial[g] = r;
      if (c.clues.every((cl) => clueStatus(c, cl, partial) !== 'bad')) { placed = true; break; }
      delete partial[g];
    }
    if (!placed) return false;
  }
  return c.clues.every((cl) => clueStatus(c, cl, partial) === 'ok');
}

export function naiveFailRate(c, trials = 60, seed = 7) {
  let s = seed; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let fails = 0;
  for (let t = 0; t < trials; t++) {
    const ok = t === 0 ? naiveAgent(c) : naiveAgent(c, shuffle(c.suspects), shuffle(caseRooms(c)));
    if (!ok) fails++;
  }
  return fails / trials;
}

export function metrics(c) {
  const A = analyse(c);
  const sols = solutions(c, A);
  const nec = necessity(c, A);
  return {
    space: A.n,
    solutions: sols.length,
    solution: sols[0] || null,
    culprit: sols[0] ? culpritOf(c, sols[0]) : null,
    necessary: nec.filter(Boolean).length,
    redundant: c.clues.filter((_, i) => !nec[i]).map((cl) => cl.id),
    minCluesForCulprit: minCluesForCulprit(c, A),
    naiveFail: naiveFailRate(c),
  };
}

// Tier-3 hint: the first suspect (in case order) who is not where the unique solution puts
// them, with the room they belong in. Null when solved.
export function nextStep(c, partial, solution) {
  for (const g of c.suspects) if (partial[g] !== solution[g]) return { guest: g, room: solution[g] };
  return null;
}
