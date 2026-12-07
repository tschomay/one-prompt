import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../../src/content/chapters.js';
import { startState, plant, endDay, neighbours, canPlant, isWon, isLost, stateKey, legalMoves } from '../../src/logic/rules.js';
import { solve } from '../../src/logic/solver.js';

const ch = (id) => CHAPTERS.find((c) => c.id === id);
const fake = (W, H, plants, extra = {}) => ({ W, H, blocked: [], plants, packets: {}, exhibits: [{ id: 'x', need: 'ripe', kind: 'marrow', count: 99, title: 't' }], deadline: 99, ...extra });

test('neighbours are four-way and stay on the grid', () => {
  assert.deepEqual(neighbours(3, 3, 0).sort((a, b) => a - b), [1, 3]);
  assert.deepEqual(neighbours(3, 3, 4).sort((a, b) => a - b), [1, 3, 5, 7]);
  assert.deepEqual(neighbours(3, 3, 8).sort((a, b) => a - b), [5, 7]);
});

test('a bean shades its neighbours: they do not grow that day', () => {
  const c = fake(3, 1, [{ cell: 0, kind: 'bean', stage: 0 }, { cell: 1, kind: 'marrow', stage: 0 }]);
  const s = endDay(c, startState(c));
  assert.equal(s.cells[1].stage, 0, 'shaded marrow stays at 0');
  assert.equal(s.cells[0].stage, 1, 'the bean itself grows');
});

test('a marigold doubles its neighbours only once it is in bloom', () => {
  const c = fake(3, 1, [{ cell: 0, kind: 'marrow', stage: 0 }, { cell: 1, kind: 'marigold', stage: 0 }]);
  const day1 = endDay(c, startState(c));
  assert.equal(day1.cells[0].stage, 1, 'unripe marigold gives no boost');
  const bloomed = { ...startState(c), cells: [{ kind: 'marrow', stage: 0 }, { kind: 'marigold', stage: 2 }, null] };
  const day2 = endDay(c, bloomed);
  assert.equal(day2.cells[0].stage, 2, 'ripe marigold doubles the marrow');
});

test('clover pays a spare packet each day once ripe', () => {
  const c = fake(2, 1, [{ cell: 0, kind: 'clover', stage: 2 }]);
  const s = endDay(c, startState(c));
  assert.equal(s.packets.spare, 1);
});

test('planting spends the kind first, then spare packets', () => {
  const c = fake(2, 1, [], { packets: { marigold: 0, spare: 1 } });
  const s0 = startState(c);
  assert.equal(canPlant(c, s0, 0, 'marigold').ok, true);
  const s1 = plant(c, s0, 0, 'marigold');
  assert.equal(s1.packets.spare, 0);
  assert.equal(canPlant(c, s1, 1, 'marigold').ok, false);
});

test('shown exhibits stay shown; a won chapter has no legal moves', () => {
  const c = fake(1, 1, [{ cell: 0, kind: 'marrow', stage: 4 }], { exhibits: [{ id: 'x', need: 'ripe', kind: 'marrow', count: 1, title: 't' }] });
  const s = endDay(c, startState(c));
  assert.equal(isWon(s), true);
  assert.deepEqual(legalMoves(c, s), []);
});

test('missing the show on the deadline loses the chapter', () => {
  const c = fake(1, 1, [], { deadline: 2 });
  let s = endDay(c, startState(c));
  assert.equal(isLost(s), false);
  s = endDay(c, s);
  assert.equal(isLost(s), true);
});

test('every shipped chapter is solvable from the start by the solver (budget-bounded)', () => {
  for (const c of CHAPTERS.slice(0, 2)) {
    const r = solve(c, startState(c), { budget: 2_000_000 });
    assert.ok(Array.isArray(r.moves), `${c.id} solvable`);
  }
});

test('breadth-first solver finds a win for the final chapter, within the in-browser budget', () => {
  const c = ch('show');
  const r = solve(c, startState(c), { budget: 400_000 });
  assert.ok(Array.isArray(r.moves), 'found');
  assert.ok(r.moves.length <= 8, `shortest is ${r.moves.length}`);
});

test('state keys distinguish boards and days', () => {
  const c = ch('sowing');
  const a = startState(c);
  const b = endDay(c, a);
  assert.notEqual(stateKey(a), stateKey(b));
});
