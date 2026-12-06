import test from 'node:test';
import assert from 'node:assert/strict';
import { evalPred, clueStatus, clueHolds, isSolved, culpritOf } from '../../src/logic/rules.js';
import { metrics, nextStep, solutions } from '../../src/logic/solver.js';
import { CASES, CASE } from '../../src/content/cases.js';
import { cardText } from '../../src/logic/cardtext.js';

const c0 = { suspects: ['a', 'b'], crimeRoom: 'lobby', clues: [] };
test('spatial predicates', () => {
  const arr = { a: 'music', b: 'lobby' };
  assert.equal(evalPred(c0, { t: 'above', a: 'a', b: 'b' }, arr), true);
  assert.equal(evalPred(c0, { t: 'higher', a: 'b', b: 'a' }, arr), false);
  assert.equal(evalPred(c0, { t: 'sameCol', a: 'a', b: 'b' }, arr), true);
  assert.equal(evalPred(c0, { t: 'nextDoor', a: 'a', b: 'b' }, arr), false);
  assert.equal(evalPred(c0, { t: 'empty', r: 'kitchen' }, arr), true);
  assert.equal(evalPred({ dark: ['music'] }, { t: 'tag', g: 'a', tag: 'dark' }, arr), true);
});
test('liar: the culprit’s statement must be false', () => {
  const c = { ...c0, liar: true, clues: [{ speaker: 'a', pred: { t: 'floor', g: 'a', f: 0 } }] };
  assert.equal(clueHolds(c, c.clues[0], { a: 'lobby', b: 'music' }), false); // a culprit, statement true → bad
  assert.equal(clueHolds(c, c.clues[0], { a: 'kitchen', b: 'lobby' }), true); // a innocent, true
  assert.equal(culpritOf(c, { a: 'kitchen', b: 'lobby' }), 'b');
});
test('live status is pending until the referenced guests are placed', () => {
  const c = CASE.cake;
  const cl = c.clues.find((x) => x.id === 'cake-page');
  assert.equal(clueStatus(c, cl, { brunhilde: 'kitchen' }), 'pending');
  assert.equal(clueStatus(c, cl, { brunhilde: 'kitchen', vesper: 'lodge' }), 'bad');
  assert.equal(clueStatus(c, cl, { brunhilde: 'kitchen', vesper: 'library' }), 'ok');
  const empty = c.clues.find((x) => x.id === 'cake-pillow');
  assert.equal(clueStatus(c, empty, { quill: 'blue' }), 'bad');
});
test('every case: unique solution = the story truth, solvable via hints', () => {
  for (const c of CASES) {
    const s = solutions(c);
    assert.equal(s.length, 1, c.id);
    assert.deepEqual(s[0], Object.fromEntries(c.suspects.map((g) => [g, c.truth[g]])), c.id);
    assert.ok(isSolved(c, c.truth), c.id);
    // following tier-3 hints from an empty board reaches the solution
    const p = {};
    for (let i = 0; i < 10; i++) { const st = nextStep(c, p, c.truth); if (!st) break; for (const g in p) if (p[g] === st.room) delete p[g]; p[st.guest] = st.room; }
    assert.ok(isSolved(c, p), c.id + ' hint path');
  }
});
test('card text exists for every clue', () => {
  for (const c of CASES) for (const cl of c.clues) assert.ok(!cardText(cl.pred).startsWith('{'), cl.id);
});
