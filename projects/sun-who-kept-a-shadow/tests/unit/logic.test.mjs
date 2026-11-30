import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLevel } from '../../src/logic/level.js';
import { shadeMap, sunStep, sunMove, apply, dotTargets, ambroseTargets, react, isWin, canLean } from '../../src/logic/rules.js';
import { rayHitsBox, rayHitsCylinder, rayHitsEllipsoid } from '../../src/logic/geometry.js';
import { sunDir } from '../../src/logic/sun.js';
import { solve } from '../../src/logic/solver.js';
import { LEVELS } from '../../src/content/levels.js';

const lv = (id, map, extra = {}) => parseLevel({ id, map, ...extra });

test('ray primitives', () => {
  const up = [0, 1, 0];
  assert.ok(rayHitsBox([0.5, 0, 0.5], up, { x0: 0, x1: 1, y0: 1, y1: 2, z0: 0, z1: 1 }));
  assert.ok(!rayHitsBox([1.5, 0, 0.5], up, { x0: 0, x1: 1, y0: 1, y1: 2, z0: 0, z1: 1 }));
  assert.ok(rayHitsCylinder([0, 0, 0], up, { cx: 0, cz: 0, r: 0.2, y0: 1, y1: 2 }));
  assert.ok(rayHitsEllipsoid([0, 0, 0], up, { cx: 0, cy: 2, cz: 0, rx: 0.5, ry: 0.5, rz: 0.5 }));
  assert.ok(!rayHitsEllipsoid([0, 3, 0], up, { cx: 0, cy: 2, cz: 0, rx: 0.5, ry: 0.5, rz: 0.5 }));
});

test('the sun rises on the left: morning shadows fall to the right', () => {
  const d = sunDir({ sun: 'day' }, 0);
  assert.ok(d[0] < 0 && d[1] > 0);
  const L = lv('t-right', ['G.......', '2.......', 'D.......'].map((r, i) => (i === 2 ? '2D......' : r)));
  const m = shadeMap(L, { ...L.start, sun: 0 });
  assert.equal(m[1 * 8 + 1], 1, 'tile right of the hedge is shaded at dawn');
  const m6 = shadeMap(L, { ...L.start, sun: 6 });
  assert.equal(m6[1 * 8 + 1], 0, 'and lit at dusk');
});

test('the sun cannot move to an hour that would light Dot', () => {
  const L = lv('t-block', ['G.....', '2D....', '......']);
  const r = sunStep(L, { ...L.start, sun: 0 }, 1);
  assert.ok(r.ok);
  const m = sunMove(L, { ...L.start, sun: 0 }, 6);
  assert.ok(!m.reached && m.blocked === 'dot');
  assert.ok(m.state.sun < 3, 'stopped before noon');
});

test('seeds sprout in sunlight and become walls; ice melts and opens paths', () => {
  const L = lv('t-seed', ['G......', '2.s....', '2D.....']);
  const s1 = sunMove(L, { ...L.start }, 2).state;
  assert.equal(s1.grown & 1, 1);
  assert.ok(!dotTargets(L, { ...s1, sun: 0 }).has(1 * 7 + 2), 'sprouted tile is no longer walkable');
  const I = lv('t-ice', ['.......', '4D..i.G', '.......']);
  const r = react(I, { ...I.start, sun: 1 });
  assert.ok(r.events.some((e) => e.type === 'melt'));
});

test('Ambrose walks only in sunlight and never uncovers Dot', () => {
  const L = lv('t-amb', ['......', 'AD....', '......', '.....G']);
  const t = ambroseTargets(L, { ...L.start, sun: 1 });
  for (const i of t.keys()) assert.equal(shadeMap(L, { ...L.start, amb: i, sun: 1 }, { withoutAmbrose: true })[i], 0);
});

test('Gloria leans only when Dot is beside her', () => {
  const L = lv('t-lean', ['......', '..g.G.', '.D....', '4.....'], { lean: { dx: 1, dz: 0 } });
  const s = { ...L.start };
  assert.equal(canLean(L, s), shadeMap(L, { ...s, lean: 1 })[s.dot] === 1);
  assert.ok(!canLean(L, { ...s, dot: 3 * 6 + 5 }));
});

test('every shipped level parses, starts stable, and is solvable', () => {
  assert.equal(LEVELS.length, 19);
  for (const def of LEVELS) {
    const L = parseLevel(def);
    assert.equal(shadeMap(L, L.start)[L.start.dot], 1, `${def.id}: Dot starts in shade`);
    assert.equal(react(L, L.start).events.length, 0, `${def.id}: stable start`);
    const sol = solve(L, L.start);
    assert.ok(sol, `${def.id} is solvable`);
    let s = L.start;
    for (const a of sol.actions) { const r = apply(L, s, a); assert.ok(r.ok, `${def.id}: ${JSON.stringify(a)}`); s = r.state; }
    assert.ok(isWin(L, s), `${def.id}: replaying the solution wins`);
    assert.ok(def.hints?.length === 2 && def.insight, `${def.id}: has an insight and two authored hints`);
  }
});
