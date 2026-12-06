// The Night Ledger rules: pure, no DOM, no three.js. Shared by the game, hints, solver,
// verify script, unit tests and the playthrough bot.

// The hotel: three floors, three rooms each, seen as a cut-away from the front.
// floor 0 = ground, col 0 = left (as seen from the snow outside).
export const ROOMS = [
  { id: 'lodge', name: "Porter's Lodge", floor: 0, col: 0, tags: ['stove'] },
  { id: 'lobby', name: 'Lobby', floor: 0, col: 1, tags: ['fireplace'] },
  { id: 'kitchen', name: 'Kitchen', floor: 0, col: 2, tags: ['stove'] },
  { id: 'library', name: 'Library', floor: 1, col: 0, tags: ['fireplace'] },
  { id: 'music', name: 'Music Room', floor: 1, col: 1, tags: ['window'] },
  { id: 'blue', name: 'Blue Room', floor: 1, col: 2, tags: ['window'] },
  { id: 'observatory', name: 'Observatory', floor: 2, col: 0, tags: ['window', 'cold'] },
  { id: 'suite', name: 'Summit Suite', floor: 2, col: 1, tags: ['fireplace', 'window'] },
  { id: 'attic', name: 'Linen Attic', floor: 2, col: 2, tags: ['cold'] },
];
export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const FLOOR_NAMES = ['ground floor', 'middle floor', 'top floor'];

export const SUSPECTS = {
  hopwood: { name: 'Mrs Hopwood', short: 'Hopwood', kind: 'hare' },
  vesper: { name: 'Lady Vesper', short: 'Vesper', kind: 'fox' },
  quill: { name: 'Dr Quill', short: 'Quill', kind: 'crow' },
  brock: { name: 'Mr Brock', short: 'Brock', kind: 'badger' },
  brunhilde: { name: 'Brunhilde', short: 'Brunhilde', kind: 'St Bernard' },
  tobias: { name: 'Tobias', short: 'Tobias', kind: 'marmot' },
};

// Room tags can depend on the case (a power cut darkens rooms; fires keep some lit).
export function roomHasTag(c, roomId, tag) {
  const r = ROOM[roomId];
  if (tag === 'dark') return !!(c.dark && c.dark.includes(roomId));
  if (tag === 'lit') return !(c.dark && c.dark.includes(roomId));
  return r.tags.includes(tag);
}

// Which guests a predicate mentions (for partial evaluation).
export function predGuests(p) {
  switch (p.t) {
    case 'in': case 'notIn': case 'floor': case 'notFloor': case 'tag': case 'notTag': return [p.g];
    case 'above': case 'below': case 'higher': case 'sameFloor': case 'diffFloor': case 'nextDoor': case 'sameCol': case 'notNextDoor':
      return [p.a, p.b];
    case 'empty': case 'occupied': return null; // depends on everyone
    case 'or': case 'and': {
      const s = new Set();
      for (const q of p.of) { const g = predGuests(q); if (g === null) return null; g.forEach((x) => s.add(x)); }
      return [...s];
    }
    case 'not': return predGuests(p.of);
    default: throw new Error('unknown predicate ' + p.t);
  }
}

// Evaluate a predicate on a complete arrangement (guest -> roomId).
export function evalPred(c, p, arr) {
  const R = (g) => ROOM[arr[g]];
  switch (p.t) {
    case 'in': return arr[p.g] === p.r;
    case 'notIn': return arr[p.g] !== p.r;
    case 'floor': return R(p.g).floor === p.f;
    case 'notFloor': return R(p.g).floor !== p.f;
    case 'tag': return roomHasTag(c, arr[p.g], p.tag);
    case 'notTag': return !roomHasTag(c, arr[p.g], p.tag);
    case 'above': return R(p.a).col === R(p.b).col && R(p.a).floor === R(p.b).floor + 1;
    case 'below': return R(p.a).col === R(p.b).col && R(p.a).floor === R(p.b).floor - 1;
    case 'higher': return R(p.a).floor > R(p.b).floor;
    case 'sameFloor': return R(p.a).floor === R(p.b).floor;
    case 'diffFloor': return R(p.a).floor !== R(p.b).floor;
    case 'nextDoor': return R(p.a).floor === R(p.b).floor && Math.abs(R(p.a).col - R(p.b).col) === 1;
    case 'notNextDoor': return !(R(p.a).floor === R(p.b).floor && Math.abs(R(p.a).col - R(p.b).col) === 1);
    case 'sameCol': return R(p.a).col === R(p.b).col;
    case 'empty': return !Object.values(arr).includes(p.r);
    case 'occupied': return Object.values(arr).includes(p.r);
    case 'or': return p.of.some((q) => evalPred(c, q, arr));
    case 'and': return p.of.every((q) => evalPred(c, q, arr));
    case 'not': return !evalPred(c, p.of, arr);
    default: throw new Error('unknown predicate ' + p.t);
  }
}

export const culpritOf = (c, arr) => Object.keys(arr).find((g) => arr[g] === c.crimeRoom) || null;

// A clue holds when its predicate is true — unless it is testimony from the culprit in a
// case with a liar, in which case it holds when the predicate is FALSE.
export function clueHolds(c, clue, arr) {
  const v = evalPred(c, clue.pred, arr);
  if (c.liar && clue.speaker && culpritOf(c, arr) === clue.speaker) return !v;
  return v;
}

// Live three-state status for the UI on a PARTIAL arrangement: 'ok' | 'bad' | 'pending'.
export function clueStatus(c, clue, partial) {
  const placed = Object.keys(partial).filter((g) => partial[g]);
  const full = placed.length === c.suspects.length;
  const gs = predGuests(clue.pred);
  const needed = gs === null ? null : gs;
  let ready = full || (needed !== null && needed.every((g) => partial[g]));
  // A liar's testimony can't be judged until we know who the culprit is.
  if (ready && c.liar && clue.speaker && !full) {
    const occ = Object.keys(partial).find((g) => partial[g] === c.crimeRoom);
    if (!occ) ready = false;
  }
  if (!ready) {
    // 'empty r' is already broken the moment someone stands in r.
    if (clue.pred.t === 'empty' && Object.values(partial).includes(clue.pred.r)) return 'bad';
    return 'pending';
  }
  const arr = {};
  for (const g of placed) arr[g] = partial[g];
  return clueHolds(c, clue, arr) ? 'ok' : 'bad';
}

export function isSolved(c, arr) {
  if (c.suspects.some((g) => !arr[g])) return false;
  if (!culpritOf(c, arr)) return false;
  return c.clues.every((cl) => clueHolds(c, cl, arr));
}
