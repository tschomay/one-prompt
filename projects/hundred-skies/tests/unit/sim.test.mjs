// node --test tests/unit/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, step, fire, addBeam, spawnEnemy, starsFor, choose, emptyKit, kitOf, cloneKit, beamHarmEnd } from '../../src/logic/sim.js';
import { getStage, stageMeta, ACTS } from '../../src/logic/stages.js';
import { KINDS } from '../../src/logic/kinds.js';
import { BOSSES } from '../../src/logic/bosses.js';
import { makeBot, runSkySync, bestPick } from '../../src/logic/bots.js';
import { ASSIST, LIFE, UPGRADE_BY_ID, xpNeed, derive } from '../../src/logic/config.js';

// A quiet test sky: one far-off spawn keeps it from ending, nothing else happens.
const quiet = (extra = {}) => ({ id: 1, act: 0, slot: 1, type: 'stage', pressure: 1, hpMult: 1, waves: [{ group: [{ kind: 'pinwheel', delay: 9999 }] }], ...extra });
function settle(sim, x, y, frames = 40) { for (let i = 0; i < frames; i++) step(sim, { x, y }); }
function run(sim, frames, inp = null) { const ev = []; for (let i = 0; i < frames && !sim.done; i++) { step(sim, typeof inp === 'function' ? inp(i) : inp); ev.push(...sim.events); } return ev; }

test('all 100 skies generate, with finite pressure, an HP scale and waves', () => {
  for (let id = 1; id <= 100; id++) {
    const st = getStage(id);
    assert.ok(Number.isFinite(st.pressure) && st.pressure > 0, `sky ${id} pressure`);
    assert.ok(Number.isFinite(st.hpMult) && st.hpMult >= 1, `sky ${id} hpMult`);
    assert.ok(st.waves.length >= 1, `sky ${id} waves`);
    for (const w of st.waves) for (const g of w.group) assert.ok(KINDS[g.kind], `sky ${id}: unknown kind ${g.kind}`);
    const m = stageMeta(id);
    if (m.slot === 10) assert.equal(st.boss, ACTS[m.act].boss);
    if (m.slot === 5) assert.equal(st.boss, ACTS[m.act].mid);
  }
  // enemies get tougher act by act
  assert.ok(getStage(91).hpMult > getStage(1).hpMult * 3);
});

test('skies are the same sky every time (generated from the id, not the run)', () => {
  assert.deepEqual(JSON.stringify(getStage(37)), JSON.stringify(getStage(37)));
});

test('the sim is deterministic for a seed, fittings included', () => {
  const go = () => {
    const r = runSkySync(createSim, step, { stageId: 44, seed: 9, bot: 'human', kit: emptyKit(4), maxT: 60 });
    const s = r.sim;
    return [s.t, s.ship.x, s.ship.y, s.bullets.n, s.kills, s.hits, s.level, JSON.stringify(s.build)].join(',');
  };
  assert.equal(go(), go());
});

test('bullets are harmless for their first moment (no point-blank spawns)', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  settle(sim, 180, 300, 90);
  fire(sim, 180, 300, 0, 0, { life: 0.15 });
  run(sim, 12, { x: 180, y: 300 });
  assert.equal(sim.hits, 0);
});

test('a bullet on the core costs a plate; the envelope is not the core', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  settle(sim, 180, 200, 150);   // past the opening breath
  const h0 = sim.ship.hearts;
  fire(sim, 180 + sim.ship.hitR + 6, 200, Math.PI / 2, 0, { life: 0.3 });   // beside the core, on the envelope
  run(sim, 30, { x: 180, y: 200 });
  assert.equal(sim.ship.hearts, h0, 'a near miss is free');
  fire(sim, 180, 260, -Math.PI / 2, 200, {});
  run(sim, 40, { x: 180, y: 200 });
  assert.equal(sim.ship.hearts, h0 - 1);
});

test('the gun finds the fleet by itself; kills drop cogs that fly to the ship', () => {
  const sim = createSim({ stage: quiet(), seed: 3 });
  const e = spawnEnemy(sim, 'puff', { x: 180, y: 420 });
  e.update = () => {};
  const ev = run(sim, 600, (i) => (i < 300 ? { x: 180, y: 150 } : { x: 180 + Math.sin(i / 20) * 60, y: 180 + (i - 300) * 0.6 }));
  assert.ok(ev.some((x) => x.type === 'fire'), 'it fired');
  assert.ok(ev.some((x) => x.type === 'kill'), 'it killed');
  assert.ok(sim.xp + sim.level > 0 || ev.some((x) => x.type === 'cog'), 'cogs were picked up');
});

test('a level stops the sky for three cards; picking one fits it and the sky goes on', () => {
  const sim = createSim({ stage: quiet(), seed: 5 });
  sim.xp = xpNeed(0);
  step(sim, null);
  assert.ok(sim.offer && sim.offer.length === 3, 'three cards');
  assert.equal(new Set(sim.offer).size, 3, 'all different');
  const t = sim.t;
  step(sim, null); step(sim, null);
  assert.equal(sim.t, t, 'the sky waits');
  const id = choose(sim, bestPick(sim));
  assert.equal(sim.build[id], 1);
  assert.equal(sim.offer, null);
  step(sim, null);
  assert.ok(sim.t > t);
});

test('fittings change the ship: barrels, gears, plates', () => {
  const base = derive({}, ASSIST.off, false), more = derive({ barrels: 2, gears: 2, plate: 1, boiler: 2 }, ASSIST.off, false);
  assert.ok(more.barrels > base.barrels);
  assert.ok(more.interval < base.interval);
  assert.equal(more.hearts, base.hearts + 1);
  assert.ok(more.radius > base.radius && more.charge < base.charge);
  for (const u of Object.values(UPGRADE_BY_ID)) assert.ok(u.max >= 3 && u.name && u.blurb && u.icon);
});

test('an act starts with a free fitting per act flown; the kit carries on to the next sky', () => {
  const sim = createSim({ stageId: 41, seed: 1, kit: emptyKit(4) });
  let n = 0;
  while (sim.offer) { choose(sim, 0); n++; }
  assert.equal(n, 4);
  const kit = kitOf(sim);
  assert.equal(Object.values(kit.build).reduce((a, b) => a + b, 0), 4);
  const next = createSim({ stageId: 42, seed: 1, kit: cloneKit(kit) });
  assert.equal(next.offer, null, 'no free cards mid-act');
  assert.deepEqual(next.build, kit.build);
});

test('holding still builds steam; the burst clears bullets nearby; moving lets it drain', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  settle(sim, 180, 200, 30);
  run(sim, 40, { x: 180, y: 200 });
  assert.ok(sim.ship.charge > 0.1, 'charging while still');
  const c = sim.ship.charge;
  run(sim, 20, (i) => ({ x: 120 + (i % 2) * 120, y: 200 }));
  assert.ok(sim.ship.charge < c, 'drains while moving');
  const at = sim.ship;
  for (let i = 0; i < 12; i++) fire(sim, at.x + Math.cos(i) * 50, at.y + 30 + Math.sin(i) * 30, 0, 0, { life: 30 });
  const ev = run(sim, 60 * 4, { x: at.x, y: at.y });
  assert.ok(ev.some((e) => e.type === 'burst'), 'it whistled');
  assert.ok(sim.bullets.n < 6, `bullets cleared (${sim.bullets.n} left)`);
  // a parked ship gets one burst: the boiler is cold until the Kettle flies to stoke it
  const before = sim.bursts;
  run(sim, 60 * 6, { x: at.x, y: at.y });
  assert.equal(sim.bursts, before, 'no second burst without flying');
  run(sim, 30, (i) => ({ x: 120 + (i % 2) * 120, y: 200 }));
  assert.equal(sim.ship.stoke, 0, 'stoked by flying');
  run(sim, 60 * 3, { x: 180, y: 200 });
  assert.ok(sim.bursts > before, 'whistles again once stoked');
});

test('a grappling cable is sharp only near its owner', () => {
  const sim = createSim({ stage: quiet(), seed: 1 });
  const owner = spawnEnemy(sim, 'rival', { x: 180, y: 600 });
  owner.update = () => {};
  const bm = addBeam(sim, 180, 600, 180, 60, { tele: 0, life: 99, w: 3, kind: 'string', owner });
  bm.t = 1;
  const [, hy] = beamHarmEnd(bm);
  assert.ok(hy > 400, 'the sharp stretch is at the top');
  settle(sim, 180, 150, 200);
  assert.equal(sim.hits, 0, 'the plain part lower down is safe');
});

test('Kind Wind: more plates, smaller core, fewer bullets, same speed of the world', () => {
  const a = createSim({ stageId: 30, seed: 1, assist: 'off' });
  const b = createSim({ stageId: 30, seed: 1, assist: 'kind' });
  assert.equal(b.ship.hearts, a.ship.hearts + ASSIST.kind.hearts);
  assert.equal(a.ship.hearts, LIFE.hearts);
  assert.ok(b.ship.hitR < a.ship.hitR);
  assert.ok(b.dens < a.dens);
  run(a, 600); run(b, 600);
  assert.equal(a.t, b.t);
});

test('every enemy kind and boss runs 20 s without NaN', () => {
  for (const kind of Object.keys(KINDS)) {
    const sim = createSim({ stage: quiet(), seed: 2 });
    const e = spawnEnemy(sim, kind, { x: 180, hy: 480, side: 1, y: KINDS[kind].boss ? undefined : 520 });
    run(sim, 1200, (i) => ({ x: 60 + (i % 240), y: 140 }));
    assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y), `${kind} position`);
    for (let i = 0; i < sim.bullets.n; i++) assert.ok(Number.isFinite(sim.bullets.x[i]) && Number.isFinite(sim.bullets.y[i]), `${kind} bullets`);
  }
  assert.equal(Object.keys(BOSSES).length, 20);
});

test('the skilled bot clears a boss; a clean sky earns stars', () => {
  const r = runSkySync(createSim, step, { stageId: 10, seed: 4, bot: 'skilled', kit: emptyKit(9) });
  assert.equal(r.won, true);
  const s = runSkySync(createSim, step, { stageId: 1, seed: 4, bot: 'skilled' });
  assert.ok(s.won);
  assert.ok(starsFor(s.sim) >= 2);
});

test('sitting still does not clear a sky', () => {
  const r = runSkySync(createSim, step, { stageId: 23, seed: 4, bot: 'still', kit: emptyKit(4) });
  assert.equal(r.won, false);
});

test('the ending: a whistle beside the mooring mast ties the Kettle up', () => {
  const stage = { id: 101, act: 9, slot: 10, type: 'ending', pressure: 1, waves: [{ group: [{ kind: 'mooring' }] }] };
  const sim = createSim({ stage, seed: 1 });
  sim.ship.inv = 1e9;
  run(sim, 240, { x: 180, y: 120 });   // the mast rises
  assert.ok(!sim.done, 'flying past does not end it');
  const m = sim.enemies.find((e) => e.kind === 'mooring');
  const ev = run(sim, 60 * 8, () => ({ x: m.x, y: m.y - 30 }));
  assert.ok(ev.some((e) => e.type === 'moored'));
  assert.ok(sim.won);
});
