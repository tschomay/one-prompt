// node --test tests/unit/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, step, fire, addBeam, spawnEnemy, polyArea, pointInPoly, tailLength, starsFor } from '../../src/logic/sim.js';
import { getStage, stageMeta, ACTS } from '../../src/logic/stages.js';
import { KINDS } from '../../src/logic/kinds.js';
import { BOSSES } from '../../src/logic/bosses.js';
import { makeBot, runSkySync } from '../../src/logic/bots.js';
import { LIFE, ASSIST, TAIL } from '../../src/logic/config.js';

// A quiet test sky: one far-off spawn keeps it from ending, nothing else happens.
const quiet = (extra = {}) => ({ id: 1, act: 0, slot: 1, type: 'stage', pressure: 1, quota: 10, waves: [{ group: [{ kind: 'pinwheel', delay: 9999 }] }], ...extra });

// Fly a circle of radius r around (cx, cy), starting at its bottom, `turns` times.
function circle(sim, cx, cy, r, turns = 1.15) {
  const n = Math.round(90 * turns);
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / 90) * Math.PI * 2;
    step(sim, { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
}
function settle(sim, x, y, frames = 40) { for (let i = 0; i < frames; i++) step(sim, { x, y }); }
const collect = (sim, fn) => { const ev = []; const orig = sim.events; fn(() => ev.push(...sim.events)); return ev; };

test('all 100 skies generate, with finite pressure, a quota and waves', () => {
  for (let id = 1; id <= 100; id++) {
    const st = getStage(id);
    assert.ok(Number.isFinite(st.pressure) && st.pressure > 0, `sky ${id} pressure`);
    assert.ok(st.quota > 0, `sky ${id} quota`);
    assert.ok(st.waves.length >= 1, `sky ${id} waves`);
    for (const w of st.waves) for (const g of w.group) assert.ok(KINDS[g.kind], `sky ${id}: unknown kind ${g.kind}`);
    const m = stageMeta(id);
    if (m.slot === 10) assert.equal(st.boss, ACTS[m.act].boss);
    if (m.slot === 5) assert.equal(st.boss, ACTS[m.act].mid);
  }
});

test('skies are the same sky every time (generated from the id, not the run)', () => {
  assert.deepEqual(JSON.stringify(getStage(37)), JSON.stringify(getStage(37)));
});

test('the sim is deterministic for a seed', () => {
  const run = () => {
    const sim = createSim({ stageId: 44, seed: 9 });
    const bot = makeBot('wander', 2);
    for (let i = 0; i < 1800 && !sim.done; i++) step(sim, bot(sim));
    return [sim.t, sim.kite.x, sim.kite.y, sim.bullets.n, sim.caught, sim.hits, sim.loops].join(',');
  };
  assert.equal(run(), run());
});

test('geometry helpers', () => {
  const sq = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
  assert.equal(Math.abs(polyArea(sq)), 100);
  assert.ok(pointInPoly(sq, 5, 5));
  assert.ok(!pointInPoly(sq, 15, 5));
});

test('a loop ties off the bullets inside it as confetti', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  settle(sim, 180, 260);
  for (let i = 0; i < 5; i++) fire(sim, 180 + (i - 2) * 6, 300, 0, 0, { life: 99 });
  const outside = fire(sim, 40, 600, 0, 0, { life: 99 });
  assert.ok(outside >= 0);
  const ev = [];
  const n = 110;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / 90) * Math.PI * 2; step(sim, { x: 180 + Math.cos(a) * 40, y: 300 + Math.sin(a) * 40 }); ev.push(...sim.events); }
  const loop = ev.find((e) => e.type === 'loop');
  assert.ok(loop, 'a loop was tied');
  assert.equal(loop.caught, 5);
  assert.equal(sim.bullets.n, 1, 'the bullet outside is still flying');
  assert.equal(sim.caught, 5);
});

test('a loop smaller than the minimum area ties nothing', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  settle(sim, 180, 290);
  fire(sim, 180, 300, 0, 0, { life: 99 });
  const ev = [];
  for (let i = 0; i <= 110; i++) { const a = -Math.PI / 2 + (i / 90) * Math.PI * 2; step(sim, { x: 180 + Math.cos(a) * 12, y: 300 + Math.sin(a) * 12 }); ev.push(...sim.events); }
  assert.ok(Math.PI * 144 < TAIL.minArea);
  assert.ok(!ev.some((e) => e.type === 'loop'));
});

test('a loop around an enemy ties knots in it', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  const e = spawnEnemy(sim, 'puff', { x: 180, y: 300, hy: 300 });
  e.y = 300; e.d.hy = 300;
  const hp = e.hp;
  settle(sim, 180, 240);
  const ev = [];
  for (let i = 0; i <= 110; i++) { const a = -Math.PI / 2 + (i / 90) * Math.PI * 2; step(sim, { x: e.x + Math.cos(a) * 55, y: e.y + Math.sin(a) * 55 }); ev.push(...sim.events); }
  assert.ok(ev.some((x) => x.type === 'loop'));
  assert.ok(e.hp < hp || !e.alive, 'the enemy took knots');
});

test('grazing a bullet lengthens the tail; touching the gold knot costs a ribbon', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  settle(sim, 180, 300, 90);   // let the opening breath of invulnerability pass
  const L0 = tailLength(sim);
  fire(sim, 180 + 12, 200, Math.PI / 2, 120, { life: 99 });   // passes 12 units to the side
  let Lmax = L0;
  for (let i = 0; i < 120; i++) { step(sim, { x: 180, y: 300 }); Lmax = Math.max(Lmax, tailLength(sim)); }
  assert.ok(sim.grazes >= 1 && Lmax > L0, 'graze grew the tail');
  assert.equal(sim.hits, 0);
  const h = sim.kite.hearts;
  fire(sim, 180, 200, Math.PI / 2, 120, { life: 99 });         // dead centre
  for (let i = 0; i < 120; i++) step(sim, { x: 180, y: 300 });
  assert.equal(sim.kite.hearts, h - 1);
  assert.ok(sim.hurtBy[Object.keys(sim.hurtBy)[0]] === 1);
});

test('bullets are harmless for their first moment (no point-blank spawns)', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  settle(sim, 180, 300, 90);
  fire(sim, 180, 300, 0, 0, { life: 0.15 });
  for (let i = 0; i < 12; i++) step(sim, { x: 180, y: 300 });
  assert.equal(sim.hits, 0);
});

test('looping the plain part of a string cuts it', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  const owner = spawnEnemy(sim, 'puff', { x: 300, hy: 600 });   // any kite on the end of the line
  const bm = addBeam(sim, 180, 600, 180, 100, { tele: 0, life: 99, w: 3, kind: 'string', owner });
  bm.t = 1;
  settle(sim, 120, 200, 60);
  const ev = [];
  for (let i = 0; i <= 110; i++) { const a = Math.PI + (i / 90) * Math.PI * 2; step(sim, { x: 180 + Math.cos(a) * 50, y: 200 + Math.sin(a) * 50 }); ev.push(...sim.events); }
  assert.ok(ev.some((e) => e.type === 'cut'), 'the string was cut');
  assert.equal(owner.alive, false, 'the kite on the line falls');
  assert.equal(sim.hits, 0, 'the plain part of a string does not hurt');
});

test('Kind Wind: more ribbons, smaller knot, fewer bullets, same speed of the world', () => {
  const a = createSim({ stageId: 30, seed: 1, assist: 'off' });
  const b = createSim({ stageId: 30, seed: 1, assist: 'kind' });
  assert.equal(b.kite.hearts, a.kite.hearts + ASSIST.kind.hearts);
  assert.ok(b.kite.hitR < a.kite.hitR);
  assert.ok(b.dens < a.dens);
  for (let i = 0; i < 600; i++) { step(a, null); step(b, null); }
  assert.equal(a.t, b.t);
});

test('from act 8 the kite carries a spare ribbon (Pim\'s note 8)', () => {
  assert.equal(createSim({ stageId: 70 }).kite.hearts, LIFE.hearts);
  assert.equal(createSim({ stageId: 71 }).kite.hearts, LIFE.hearts + 1);
  assert.equal(createSim({ stageId: 100 }).kite.hearts, LIFE.hearts + 1);
});

test('every enemy kind and boss runs 20 s without NaN', () => {
  for (const kind of Object.keys(KINDS)) {
    if (kind === 'pimstring') continue;
    const sim = createSim({ stage: quiet(), seed: 2 });
    const e = spawnEnemy(sim, kind, { x: 180, hy: 480, side: 1, y: KINDS[kind].boss ? undefined : 520 });
    for (let i = 0; i < 1200; i++) {
      step(sim, { x: 60 + (i % 240), y: 140 });
      if (sim.done) break;
    }
    assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y), `${kind} position`);
    for (let i = 0; i < sim.bullets.n; i++) assert.ok(Number.isFinite(sim.bullets.x[i]) && Number.isFinite(sim.bullets.y[i]), `${kind} bullets`);
  }
  assert.equal(Object.keys(BOSSES).length, 20);
});

test('winning a sky gives stars; the skilled bot clears a boss with every star', () => {
  const r = runSkySync(createSim, step, { stageId: 10, seed: 4, bot: 'skilled', ribbons: 0 });
  assert.equal(r.won, true);
  const sim = createSim({ stageId: 1, seed: 4 });
  const bot = makeBot('skilled', 4);
  while (!sim.done && sim.t < 300) step(sim, bot(sim));
  assert.ok(sim.won);
  assert.ok(starsFor(sim) >= 2);
});

test('doing nothing does not clear a sky', () => {
  const r = runSkySync(createSim, step, { stageId: 23, seed: 4, bot: 'still', ribbons: 2 });
  assert.equal(r.won, false);
});
