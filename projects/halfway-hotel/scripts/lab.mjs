// Design lab: given a case skeleton (suspects, rooms, crime room, the TRUE arrangement, optional
// liar testimony), search for a clue set that makes the truth the unique solution and scores
// best on the difficulty metrics. Prints predicates; the clue TEXT is then written by hand in
// src/content/cases.js around those predicates.
//   node scripts/lab.mjs <caseId> [iterations]
import { ROOMS, ROOM, evalPred, roomHasTag } from '../src/logic/rules.js';
import { analyse, solutions, necessity, minCluesForCulprit, naiveFailRate, caseRooms } from '../src/logic/solver.js';
import { SKELETONS } from './skeletons.mjs';

const id = process.argv[2];
const iters = +(process.argv[3] || 300);
const sk = SKELETONS[id];
if (!sk) { console.error('cases:', Object.keys(SKELETONS).join(', ')); process.exit(1); }
const T = sk.truth;
const rooms = sk.rooms || ROOMS.map((r) => r.id);
const G = sk.suspects;

function pool() {
  const P = [];
  const c = sk;
  for (const g of G) {
    P.push({ t: 'in', g, r: T[g], w: 0.15 });
    for (const r of rooms) if (r !== T[g]) P.push({ t: 'notIn', g, r, w: 0.25 });
    for (let f = 0; f < 3; f++) P.push(ROOM[T[g]].floor === f ? { t: 'floor', g, f, w: 0.6 } : { t: 'notFloor', g, f, w: 0.5 });
    for (const tag of sk.tags || ['fireplace', 'window', 'cold', 'stove']) {
      P.push(roomHasTag(c, T[g], tag) ? { t: 'tag', g, tag, w: 1 } : { t: 'notTag', g, tag, w: 0.7 });
    }
    for (const h of G) {
      if (h === g) continue;
      for (const t of ['above', 'higher', 'sameFloor', 'diffFloor', 'nextDoor', 'sameCol', 'notNextDoor']) {
        if ((t === 'sameFloor' || t === 'diffFloor' || t === 'nextDoor' || t === 'sameCol' || t === 'notNextDoor') && g > h) continue;
        const p = { t, a: g, b: h, w: t === 'diffFloor' || t === 'notNextDoor' ? 0.5 : 1.4 };
        if (evalPred(c, p, T)) P.push(p);
      }
    }
  }
  for (const r of rooms) if (!Object.values(T).includes(r)) P.push({ t: 'empty', r, w: 0.8 });
  return P;
}

let seed = +(process.env.SEED || 1234567);
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const P = pool();
const fixed = (sk.fixed || []).map((p, i) => ({ id: 'f' + i, ...p }));

function build() {
  // weighted shuffle
  const order = P.map((p) => ({ p, k: Math.pow(rnd(), 1 / p.w) })).sort((a, b) => b.k - a.k).map((x) => x.p);
  let clues = [...fixed];
  const caseOf = (cl) => ({ ...sk, clues: cl });
  let A = analyse(caseOf(order.map((p, i) => ({ id: 'p' + i, pred: strip(p) })).concat(clues)));
  // A has bitsets for every pool clue + fixed; pick greedily by index.
  const nPool = order.length;
  const idxFixed = clues.map((_, i) => nPool + i);
  let chosen = [...idxFixed];
  let count = solutions(null, A, chosen).length;
  for (let i = 0; i < nPool && count > 1; i++) {
    const n2 = solutions(null, A, [...chosen, i]).length;
    if (n2 < count && n2 >= 1) { chosen.push(i); count = n2; }
  }
  if (count !== 1) return null;
  // prune redundant pool clues (keep fixed ones)
  for (const i of [...chosen]) {
    if (idxFixed.includes(i)) continue;
    const rest = chosen.filter((j) => j !== i);
    if (solutions(null, A, rest).length === 1) chosen = rest;
  }
  const all = order.map((p, i) => ({ id: 'p' + i, pred: strip(p) })).concat(clues);
  return chosen.map((i) => all[i]);
}
const strip = (p) => { const { w, ...rest } = p; return rest; };

let best = null;
for (let it = 0; it < iters; it++) {
  const cl = build();
  if (!cl) continue;
  if (sk.maxClues && cl.length > sk.maxClues) continue;
  if (sk.minClues && cl.length < sk.minClues) continue;
  const c = { ...sk, clues: cl };
  const A = analyse(c);
  const mc = minCluesForCulprit(c, A);
  const nf = naiveFailRate(c, 40);
  const direct = cl.filter((x) => x.pred.t === 'in').length;
  const nec = necessity(c, A);
  const redundantFixed = cl.filter((x, i) => x.id.startsWith('f') && !nec[i]).length;
  const score = -redundantFixed * 6 + mc * 3 + nf * 4 - direct * 2 - Math.abs(cl.length - (sk.idealClues || 6)) * 0.8;
  if (!best || score > best.score) best = { score, cl, mc, nf, redundantFixed };
}
if (!best) { console.log('no unique set found'); process.exit(1); }
console.log(`case ${id}: ${best.cl.length} clues · minCluesForCulprit ${best.mc} · naiveFail ${best.nf.toFixed(2)} · redundant testimony ${best.redundantFixed}`);
for (const c of best.cl) console.log('  ' + JSON.stringify(c.pred));
