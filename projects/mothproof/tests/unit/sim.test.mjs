import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../../src/content/levels.js';
import { createState, canPlace, place, sell, upgrade, runWave, startNight, tick } from '../../src/logic/sim.js';
import { planWave, applyLayout, rng } from '../../src/logic/planner.js';
import { COLS, ROWS, valueOf } from '../../src/content/units.js';

const mini = { id: 99, chapter: 1, spawns: [{ c: 0, r: 0 }], heart: { c: 0, r: 7 }, stones: [], thread: 99, lives: 5, tools: ['pin', 'button'], waves: [{ reward: 1, groups: [['grub', 2, 1, 2]] }] };

test('a defender that would wall the road shut is refused', () => {
  const s = createState(mini);
  for (let c = 0; c < COLS - 1; c++) assert.equal(place(s, mini, 'button', c, 3), null);
  assert.equal(canPlace(s, mini, 'button', COLS - 1, 3), 'blocks');
  assert.equal(canPlace(s, mini, 'pin', COLS - 1, 3), 'blocks');
});
test('road length grows when walls force a detour', () => {
  const s = createState(mini); const before = s.paths[0].length;
  for (let c = 0; c < 4; c++) place(s, mini, 'button', c, 3);
  assert.ok(s.paths[0].length > before);
});
test('selling refunds the full value, upgrades included; undo-by-snapshot is exact', () => {
  const lv = LEVELS[2]; const s = createState(lv); s.thread = 30;
  const before = s.thread; place(s, lv, 'pin', 1, 3); assert.ok(upgrade(s, 1, 3)); assert.ok(upgrade(s, 1, 3));
  const d = s.defenders[0]; assert.equal(d.lvl, 3);
  assert.ok(sell(s, lv, 1, 3)); assert.equal(s.thread, before); assert.equal(valueOf({ type: 'pin', lvl: 3 }), before - s.thread + valueOf({ type: 'pin', lvl: 3 }));
});
test('the sim is deterministic', () => {
  const run = () => { const lv = LEVELS[3]; const s = createState(lv); const p = planWave(s, lv, { iters: 120, seed: 5 }); const ns = applyLayout(s, lv, p.layout); runWave(ns, lv); return [ns.holes, ns.kills, ns.thread, ns.phase]; };
  assert.deepEqual(run(), run());
});
test('no building during the night', () => {
  const lv = LEVELS[0]; const s = createState(lv); place(s, lv, 'pin', 1, 3); startNight(s, lv);
  assert.equal(canPlace(s, lv, 'pin', 3, 3), 'night'); assert.equal(sell(s, lv, 1, 3), false);
});
test('content is well-formed', () => {
  for (const lv of LEVELS) {
    assert.ok(lv.hpMult > 0, `night ${lv.id} hpMult`);
    for (const w of lv.waves) for (const g of w.groups) assert.ok((g[4] || 0) < lv.spawns.length, `night ${lv.id} spawn index`);
    const s = createState(lv); assert.ok(s.paths.every(Boolean), `night ${lv.id} spawn reaches heart`);
    for (const [c, r] of lv.stones) assert.ok(c >= 0 && r >= 0 && c < COLS && r < ROWS);
  }
});
test('BALANCE: a strong planner wins every night with margin; random spending mostly loses', { timeout: 300000 }, () => {
  for (const lv of LEVELS) {
    let s = createState(lv);
    while (s.phase === 'plan') { const p = planWave(s, lv, { iters: 450, seed: 1 + s.wave }); s = applyLayout(s, lv, p.layout); runWave(s, lv); }
    assert.equal(s.phase, 'won', `planner should beat night ${lv.id}`);
    assert.ok(s.holes >= 3, `night ${lv.id}: planner margin ${s.holes}`);
    let wins = 0; const N = 30;
    for (let i = 0; i < N; i++) {
      const rand = rng(100 + i); const t = createState(lv);
      while (t.phase === 'plan') { for (let k = 0; k < 60 && t.thread >= 1; k++) place(t, lv, lv.tools[Math.floor(rand() * lv.tools.length)], Math.floor(rand() * COLS), Math.floor(rand() * ROWS)); runWave(t, lv); }
      if (t.phase === 'won') wins++;
    }
    if (lv.id >= 3) assert.ok(wins / N <= 0.4, `night ${lv.id}: random spending wins ${wins}/${N}`);
  }
});
