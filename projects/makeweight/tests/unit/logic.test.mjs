import test from 'node:test';
import assert from 'node:assert/strict';
import { compileLevel, tryMove, legalMoves, isGoal, cloneState } from '../../src/logic/rules.js';
import { solve, nextStep, greedy, analyze } from '../../src/logic/solver.js';

// one hanging scale: pans at x=1 and x=5; terraces top and bottom; no middle
const base = (entities, extra = {}) => compileLevel({
  id: 't', gentle: 1, handler: 'team',
  map: ['=|===|=', '.|...|.', '=|===|='],
  scales: [{ id: 's', l: 1, r: 5, y: 1 }],
  props: [{ id: 'top', x: 6, y: 2, place: true }],
  entities, goal: { at: [] }, ...extra,
});
const id = (lv, n) => lv.board.nodeIndex.get(n);

test('heavier pan sinks; equal comes level', () => {
  const lv = base([{ id: 'a', w: 2, at: 'pan:s:L' }, { id: 'b', w: 3, at: [3, 2] }]);
  assert.equal(lv.start.pos[0], -1, 'left holds 2 → left down');
  const r = tryMove(lv, lv.start, 1, id(lv, 'pan:s:R'));
  assert.ok(r.ok);
  assert.equal(r.next.pos[0], 1, '3 beats 2 → right down');
  const lv2 = base([{ id: 'a', w: 2, at: 'pan:s:L' }, { id: 'b', w: 2, at: [3, 2] }]);
  const r2 = tryMove(lv2, lv2.start, 1, id(lv2, 'pan:s:R'));
  assert.ok(r2.ok);
  assert.equal(r2.next.pos[0], 0, 'equal → level');
});

test('gentle rides: a swing bigger than 1 with a creature aboard is refused; cargo slams freely', () => {
  const lv = base([{ id: 'a', w: 1, at: 'pan:s:L' }, { id: 'b', w: 3, at: [3, 2] }]);
  const r = tryMove(lv, lv.start, 1, id(lv, 'pan:s:R'));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'rough');
  assert.equal(r.rough.delta, 2);
  const lv2 = base([{ id: 'c', kind: 'cargo', w: 1, at: 'pan:s:L' }, { id: 'b', w: 4, at: [3, 2] }, { id: 'k', kind: 'cargo', w: 3, at: [4, 2] }]);
  const r2 = tryMove(lv2, lv2.start, 2, id(lv2, 'pan:s:R'));
  assert.ok(r2.ok, 'cargo-only swing of 2 is fine');
});

test('team lift: cargo needs the creatures beside it to weigh at least as much', () => {
  const near = { props: [{ id: 'top', x: 4, y: 2, place: true }] };
  const lv = base([{ id: 'w', w: 1, at: [3, 2] }, { id: 'sack', kind: 'cargo', w: 2, at: [3, 2] }, { id: 't', w: 3, at: [0, 0] }], near);
  const r = tryMove(lv, lv.start, 1, id(lv, 'spot:top'));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'too_heavy');
  const lv2 = base([{ id: 'w', w: 1, at: [3, 2] }, { id: 'sack', kind: 'cargo', w: 2, at: [3, 2] }, { id: 'g', w: 1, at: [4, 2] }], near);
  assert.ok(tryMove(lv2, lv2.start, 1, id(lv2, 'spot:top')).ok, 'one and one lift two');
});

test('ladders are for small folk', () => {
  const lv = compileLevel({ id: 'l', map: ['==', 'H='], scales: [], entities: [{ id: 'whit', w: 1, at: [0, 0] }, { id: 'seal', w: 7, size: 2, at: [0, 0] }], goal: { at: [] } });
  const top = lv.board.segAt.get('0,1');
  assert.ok(tryMove(lv, lv.start, 0, top).ok);
  const r = tryMove(lv, lv.start, 1, top);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'no_ladders');
});

test('jugs fill at spouts and empty at drains', () => {
  const lv = compileLevel({ id: 'j', map: ['====='], scales: [], spouts: [{ id: 'sp', x: 1, y: 0 }], drains: [{ id: 'dr', x: 3, y: 0 }], entities: [{ id: 'w', w: 1, at: [0, 0] }, { id: 'jug', kind: 'jug', w: 1, cap: 3, at: [0, 0] }], goal: { at: [] } });
  const r = tryMove(lv, lv.start, 1, lv.board.spotIndex.get('sp'));
  assert.ok(r.ok);
  assert.equal(r.next.water[1], 1);
  const r2 = tryMove(lv, r.next, 1, lv.board.spotIndex.get('dr'));
  assert.equal(r2.ok, false, 'a full jug weighs 4: one wren cannot lift it');
});

test('the feud: Uppers and Lowers will not share a pan, but opposite pans are fine', () => {
  const lv = base([{ id: 'n', w: 8, size: 2, side: 'upper', at: 'pan:s:L' }, { id: 'b', w: 7, size: 2, side: 'lower', at: [0, 0] }], { feud: true });
  const r = tryMove(lv, lv.start, 1, id(lv, 'pan:s:L'));
  assert.equal(r.reason, 'feud');
});

test('solver finds the classic: whit rides up when tare comes down', () => {
  const lv = compileLevel({ id: 'c', map: ['=|...|==', '.|...|..', '=|===|=='], scales: [{ id: 's1', l: 1, r: 5, y: 1 }], props: [{ id: 'ledger', x: 7, y: 2, place: true }],
    entities: [{ id: 'whit', w: 1, at: [6, 0] }, { id: 'tare', w: 3, at: [0, 2] }, { id: 'parcel', kind: 'cargo', w: 1, at: 'pan:s1:R' }], goal: { at: [{ e: 'whit', in: ['ledger'] }] } });
  const p = solve(lv);
  assert.equal(p.length, 3);
  let st = lv.start;
  for (const m of p) { const r = tryMove(lv, st, m.e, m.to); assert.ok(r.ok); st = r.next; }
  assert.ok(isGoal(lv, st));
  const h = nextStep(lv, lv.start);
  assert.equal(h.remaining, 3);
});

test('dead ends are detected (level with nowhere to step off)', () => {
  const lv = base([{ id: 'a', w: 2, at: 'pan:s:L' }, { id: 'b', w: 2, at: [3, 2] }], { props: [{ id: 'top', x: 0, y: 0, place: true }], goal: { at: [{ e: 'b', in: ['top'] }] } });
  const r = tryMove(lv, lv.start, 1, id(lv, 'pan:s:R'));
  assert.equal(r.next.pos[0], 0);
  assert.equal(nextStep(lv, r.next).deadEnd, true, 'b is stranded mid-air at level');
});
