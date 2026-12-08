import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, step, choose, grace, GRACE_AFTER_PICK, stateHash, drainEvents, emptyKit, kitOf, SHIELD_HITS, EMBER_POS } from '../../src/logic/sim.js';
import { DEPTHS } from '../../src/logic/depths.js';
import { DT, ENEMY, UPGRADES, ASSIST, PLAYER, xpNeed } from '../../src/logic/config.js';
import { createBot, runDepth } from '../../src/logic/bots.js';

const still = { x: 0, y: 0 };
const run = (sim, n, input = still) => { for (let i = 0; i < n; i++) step(sim, input); return sim; };
const addEnemy = (sim, type, x, y, extra = {}) => {
  const d = ENEMY[type];
  const e = { id: sim.nid++, type, x, y, vx: 0, vy: 0, r: d.r, hp: d.hp, hpMax: d.hp, shield: !!d.shield, calm: 0, ph: 0, st: 0, tm: 0, dx: 0, dy: 0, orbCd: 0, flash: 0, ang: 0, dead: false, age: 0, ...extra };
  sim.enemies.push(e); return e;
};
const quiet = (depth = 3, o = {}) => { const s = createSim({ depth, seed: 5, ...o }); s.spawn.credit = -1e9; s.def = { ...s.def, surges: [], urchins: 0 }; return s; };

test('the sim is deterministic: same seed and inputs give the same state hash', () => {
  const a = createSim({ depth: 5, seed: 42 }), b = createSim({ depth: 5, seed: 42 }), c = createSim({ depth: 5, seed: 43 });
  const bot = (sim) => ({ x: Math.sin(sim.tick / 20), y: Math.cos(sim.tick / 31) });
  for (let i = 0; i < 900; i++) { step(a, bot(a)); step(b, bot(b)); step(c, bot(c)); }
  assert.equal(stateHash(a), stateHash(b));
  assert.notEqual(stateHash(a), stateHash(c));
});

test('every depth has the fields the sim, renderer and linter need', () => {
  assert.equal(DEPTHS.length, 12);
  DEPTHS.forEach((d, i) => {
    assert.equal(d.n, i + 1);
    assert.ok(['survive', 'mama', 'chorus', 'hearth'].includes(d.mode));
    assert.ok(d.roster.length && d.roster.every(([t]) => ENEMY[t]), `roster of ${d.id}`);
    assert.ok(d.dur > 0 && d.hpMult > 0 && d.rate.length === 2 && d.palette && d.props && d.name);
    for (const s of d.surges) assert.ok(ENEMY[s.type] && s.t < d.dur, `surge in ${d.id}`);
  });
  assert.equal(DEPTHS.filter((d) => d.mode === 'mama' || d.mode === 'chorus').length, 2);
  assert.equal(DEPTHS[11].mode, 'hearth');
});

test('standing still charges the pulse only from the unlock depth, and the pulse calms and shoves', () => {
  const early = quiet(2); run(early, 120);
  assert.equal(early.p.charge, 0, 'no pulse before depth 3');
  const s = quiet(3); s.p.fireT = 99;
  run(s, Math.ceil((s.stats.chargeTime - 0.35) / DT));
  const e = addEnemy(s, 'drifter', 2, 0, { hp: 99, hpMax: 99 });   // arrives just in time to be pushed
  run(s, Math.ceil(0.7 / DT));
  assert.equal(s.counters.pulses, 1);
  assert.ok(e.calm > 0, 'enemy in range is calmed');
  assert.ok(e.x > 2 || e.vx > 0, 'enemy was pushed away');
  const evs = drainEvents(s); assert.ok(evs.some((v) => v.type === 'pulse'));
});

test('moving drains the charge; the pulse does not fire while swimming', () => {
  const s = quiet(3);
  run(s, 30); assert.ok(s.p.charge > 0.1);
  run(s, 60, { x: 1, y: 0 }); assert.equal(s.p.charge, 0);
  assert.equal(s.counters.pulses, 0);
});

test('glass shells absorb bolts, then crack; a pulse breaks them at once', () => {
  const s = quiet(5);
  const e = addEnemy(s, 'glasshell', 3, 0, { hp: 50, hpMax: 50 });
  run(s, 60);
  assert.ok(s.counters.clinks >= 1);
  assert.ok(e.hp === 50 || !e.shield, 'no damage while the glass holds');
  const need = SHIELD_HITS; run(s, 200);
  assert.ok(!e.shield || s.counters.clinks >= need - 1);
  const t = quiet(5); const f = addEnemy(t, 'glasshell', 2.4, 0, { hp: 50, hpMax: 50 });
  run(t, Math.ceil((t.stats.chargeTime + 0.3) / DT)); assert.equal(f.shield, false);
});

test('a level-up pauses the sim until the player chooses; the choice is applied', () => {
  const s = quiet(1); s.xp = xpNeed(0) + 1; run(s, 2);
  assert.ok(s.offer && s.offer.length === 3 && new Set(s.offer).size === 3, 'three distinct offers');
  const t = s.tick; step(s, still); assert.equal(s.tick, t, 'sim paused');
  const id = s.offer[0]; choose(s, 0);
  assert.equal(s.build[id], 1); assert.equal(s.offer, null); assert.equal(s.level, 1);
  step(s, still); assert.equal(s.tick, t + 1);
});

test('Glow pick raises max pips and heals; offers never include maxed or locked upgrades', () => {
  const s = quiet(2); s.build = { spread: 4, rate: 5, power: 3, pierce: 3, orbit: 4, swim: 4, magnet: 3 };
  for (let i = 0; i < 20; i++) { s.xp = 999; s.offer = null; run(s, 1); if (s.offer) { assert.ok(s.offer.every((id) => id === 'glow'), `only glow left, got ${s.offer}`); choose(s, 0); } }
  assert.equal(s.build.glow, 3); assert.equal(s.stats.maxPips, PLAYER.pips + 3);
  assert.ok(!UPGRADES.find((u) => u.id === 'pulse' && s.stats.pulseOn), 'pulse upgrade is locked before depth 3');
});

test('assist slows the enemy world, not Plink', () => {
  const dist = (assist) => { const s = quiet(1, { assist }); const e = addEnemy(s, 'drifter', 8, 0, { hp: 99, hpMax: 99 }); s.p.fireT = 99; run(s, 60); return { en: 8 - e.x, pl: s.p.x }; };
  const off = dist('off'), chill = dist('chill');
  assert.ok(chill.en < off.en * 0.75, `enemy moved ${chill.en.toFixed(2)} vs ${off.en.toFixed(2)}`);
  const sw = (assist) => { const s = quiet(1, { assist }); s.p.fireT = 99; run(s, 30, { x: 1, y: 0 }); return s.p.x; };
  assert.ok(Math.abs(sw('off') - sw('chill')) < 1e-6, 'Plink swims equally fast');
  assert.ok(createSim({ depth: 1, assist: 'chill' }).stats.maxPips > createSim({ depth: 1 }).stats.maxPips);
});

test('contact hurts once per iframe window; zero pips ends the run', () => {
  const s = quiet(1); s.p.fireT = 99;
  addEnemy(s, 'drifter', 0.3, 0, { hp: 99, hpMax: 99 });
  run(s, 3); assert.equal(s.p.pips, PLAYER.pips - 1);
  run(s, Math.floor(PLAYER.iframes / DT) - 4); assert.equal(s.p.pips, PLAYER.pips - 1, 'still invulnerable');
  s.p.pips = 1; s.p.iframes = 0; run(s, 3); assert.equal(s.result, 'dead');
  const t = s.tick; step(s, still); assert.equal(s.tick, t, 'a finished sim does not advance');
});

test('a fast bolt cannot tunnel through a small enemy', () => {
  const s = quiet(1);
  const e = addEnemy(s, 'swarmlet', 4, 0, { hp: 1, hpMax: 1 });
  run(s, 25); assert.ok(e.dead || s.counters.kills >= 1, 'bolt connected');
});

test('Hearth: an ember lights only when Plink is near AND still; three embers clear the finale', () => {
  const s = quiet(12); s.p.fireT = 99; const em = s.embers[0];
  s.p.x = em.x + 5; s.p.y = em.y; run(s, 80); assert.equal(em.p, 0, 'far away: nothing');
  s.p.x = em.x + 0.5; s.p.y = em.y; run(s, 30, { x: 0.6, y: 0 }); assert.ok(em.p < 0.05, 'swimming: nothing');
  for (const e of s.embers) { s.p.x = e.x + 0.3; s.p.y = e.y; s.p.vx = s.p.vy = 0; let n = 0; while (!e.lit && n++ < 400) { s.p.x = e.x + 0.3; s.p.y = e.y; step(s, still); } assert.ok(e.lit, `ember ${e.i} lit`); }
  run(s, 100); assert.equal(s.result, 'clear');
  assert.equal(EMBER_POS.length, 3);
});

test('Mama Bloom: the depth clears only when she is gone', () => {
  const s = createSim({ depth: 4, seed: 9 }); run(s, 30); assert.equal(s.result, null);
  const m = s.enemies.find((e) => e.type === 'mama'); assert.ok(m);
  m.hp = 0; m.dead = false; s.p.fireT = 0; s.enemies.forEach((e) => { if (e !== m) e.dead = true; });
  // damage through the real path: park a bolt on her
  s.bolts.push({ id: 1, x: m.x, y: m.y, vx: 0, vy: 0, life: 1, dmg: 5, pierce: 0, hit: null }); run(s, 3);
  assert.equal(s.result, 'clear');
});

test('a skilled bot clears depths 1-3 from scratch; standing still does not clear depth 5', () => {
  let kit = emptyKit();
  for (let d = 1; d <= 3; d++) { const r = runDepth({ depth: d, kit, bot: createBot('kiter', d), seed: d * 7 }); assert.equal(r.result, 'clear', `depth ${d}`); kit = r.kit; }
  const bad = runDepth({ depth: 5, kit, bot: createBot('still', 1), seed: 3 });
  assert.equal(bad.result, 'dead');
});

test('kits carry the build between depths and a snapshot restores a retry', () => {
  const sim = createSim({ depth: 1, seed: 1 }); sim.xp = 50; run(sim, 1); choose(sim, 0);
  const kit = kitOf(sim); const next = createSim({ depth: 2, seed: 2, kit });
  assert.deepEqual(next.build, sim.build); assert.equal(next.level, sim.level);
  next.build.spread = 99; assert.notEqual(kit.build.spread, 99, 'kit is copied, not shared');
});

test('after choosing a card (or resuming) Plink gets a short grace, and a swarm on top costs nothing in that window', () => {
  const sim = createSim({ depth: 1, seed: 3 }); sim.xp = 50; run(sim, 1); assert.ok(sim.offer);
  addEnemy(sim, 'drifter', sim.p.x, sim.p.y); addEnemy(sim, 'drifter', sim.p.x + 0.1, sim.p.y);
  choose(sim, 0);
  assert.ok(sim.p.iframes >= GRACE_AFTER_PICK - 1e-9, 'i-frames after the pick');
  const pips = sim.p.pips; run(sim, Math.floor((GRACE_AFTER_PICK - 0.2) / DT));
  assert.equal(sim.p.pips, pips, 'no Glow lost inside the grace window');
  const s2 = createSim({ depth: 1, seed: 4 }); grace(s2, 1); assert.ok(s2.p.iframes >= 1);
  grace(s2, 0.2); assert.ok(s2.p.iframes >= 1, 'grace never shortens a longer window');
});
