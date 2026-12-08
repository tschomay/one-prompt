// The Fathom simulation: pure, deterministic, fixed-step. No DOM, no Three.js.
// Everything the game, the bots, the balance script and the unit tests know about the rules lives here.
import {
  DT, ARENA_R, SPAWN_R, PLAYER, ENEMY, UPGRADES, UPGRADE_BY_ID, xpNeed, derive, PULSE_UNLOCK_DEPTH,
} from './config.js';
import { makeRng, hashSeed } from './rng.js';
import { DEPTHS } from './depths.js';

const TAU = Math.PI * 2;
export const SHIELD_HITS = 5;   // bolts a Glasshell's glass absorbs before it cracks open (a pulse or spark breaks it at once)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const EMBER_POS = [90, 210, 330].map((deg) => ({ x: Math.cos((deg * Math.PI) / 180) * 7.2, y: Math.sin((deg * Math.PI) / 180) * 7.2 }));

/** kit = { build: {id: level}, level, xp } carried between depths (and snapshotted for retries). */
export function emptyKit() { return { build: {}, level: 0, xp: 0 }; }
export function cloneKit(k) { return { build: { ...k.build }, level: k.level, xp: k.xp }; }

export function createSim({ depth = 1, seed = 1, kit = null, assist = 'off', help = 0, record = true } = {}) {
  const def = DEPTHS[depth - 1];
  const k = kit ? cloneKit(kit) : emptyKit();
  const sim = {
    depth, def, seed, assistId: assist, help, record,
    rng: makeRng(hashSeed(seed, depth, 7)),
    t: 0, tick: 0, nid: 1,
    build: k.build, level: k.level, xp: k.xp,
    stats: null,
    p: {
      x: 0, y: 0, vx: 0, vy: 0, heading: Math.PI / 2, pips: 0, iframes: 0, charge: 0, still: false, stillT: 0,
      fireT: 0.3, orbA: 0, aimX: 0, aimY: 1, moving: false,
    },
    enemies: [], bolts: [], shots: [], motes: [], sweeps: [], embers: [], singers: 0,
    offer: null, events: [], result: null,
    spawn: { credit: 0, si: 0, next: null, boss: false, urchins: false, sweepT: 4.5, mamaT: 2.5, mamaRing: 5, flowWarn: -1 },
    flow: { x: 0, y: 0, a: 0 },
    counters: { kills: 0, hits: 0, motes: 0, picks: 0, pulses: 0, hurts: 0, clinks: 0, shielded: 0, by: {} },
    lastHurtT: -99, doneT: 0,
  };
  refreshStats(sim);
  sim.p.pips = sim.stats.maxPips;
  if (def.mode === 'hearth') sim.embers = EMBER_POS.map((e, i) => ({ i, x: e.x, y: e.y, p: 0, lit: false }));
  return sim;
}

function refreshStats(sim) {
  const s = derive(sim.build, sim.assistId, sim.depth);
  if (sim.help >= 3) { s.bolts += 1; s.maxPips += 2; s.fireInterval *= 0.85; s.chargeTime *= 0.8; }
  sim.stats = s;
  sim.p.pips = Math.min(sim.p.pips, s.maxPips);
}

/** Calm Seas can be switched mid-dive from the pause menu; the numbers are re-derived, nothing else changes. */
export function setAssist(sim, id) { sim.assistId = id; refreshStats(sim); }

function emit(sim, ev) { if (sim.record) sim.events.push(ev); }
export function drainEvents(sim) { const e = sim.events; sim.events = []; return e; }
export function kitOf(sim) { return { build: { ...sim.build }, level: sim.level, xp: sim.xp }; }

// ───────────────────────── upgrades ─────────────────────────

function makeOffer(sim) {
  const pool = [];
  for (const u of UPGRADES) {
    const lv = sim.build[u.id] || 0;
    if (lv >= u.max) continue;
    if (u.needsPulse && !sim.stats.pulseOn) continue;
    let w = 1;
    if (u.offense && sim.level < 8) w *= 1.7;
    if (u.id === 'glow' && sim.p.pips < sim.stats.maxPips) w *= 1.6;
    pool.push({ id: u.id, w, off: !!u.offense });
  }
  const out = [];
  while (out.length < 3 && pool.length) {
    let tot = 0; for (const c of pool) tot += c.w;
    let r = sim.rng.next() * tot, idx = 0;
    for (let i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) { idx = i; break; } }
    out.push(pool[idx]); pool.splice(idx, 1);
  }
  if (sim.level < 5 && out.length && !out.some((c) => c.off)) {
    const offs = UPGRADES.filter((u) => u.offense && (sim.build[u.id] || 0) < u.max && !out.some((c) => c.id === u.id));
    if (offs.length) out[out.length - 1] = { id: offs[Math.floor(sim.rng.next() * offs.length)].id };
  }
  return out.map((c) => c.id);
}

export const GRACE_AFTER_PICK = 1.2;
/** A short invulnerable moment (used after Resume). Not part of the dive's rules otherwise. */
export function grace(sim, secs = 1) { if (sim && sim.p) sim.p.iframes = Math.max(sim.p.iframes, secs); }

export function choose(sim, idx) {
  if (!sim.offer) return false;
  const id = sim.offer[clamp(idx | 0, 0, sim.offer.length - 1)];
  sim.build[id] = (sim.build[id] || 0) + 1;
  refreshStats(sim);
  if (id === 'glow') sim.p.pips = Math.min(sim.stats.maxPips, sim.p.pips + 1);
  sim.offer = null;
  sim.p.iframes = Math.max(sim.p.iframes, GRACE_AFTER_PICK); // a breath after the cards, so the swarm on top of Plink does not cost a Glow
  sim.counters.picks++;
  emit(sim, { type: 'pick', id, level: sim.build[id] });
  return id;
}

// ───────────────────────── spawning ─────────────────────────

function newEnemy(sim, type, x, y) {
  const d = ENEMY[type];
  let hp;
  if (d.boss) hp = Math.round(d.hp * (sim.def.bossHp || 1));
  else if (type === 'swarmlet') hp = Math.max(1, Math.round(sim.def.hpMult * 0.4));
  else hp = Math.max(1, Math.round(d.hp * sim.def.hpMult));
  const e = {
    id: sim.nid++, type, x, y, vx: 0, vy: 0, r: d.r, hp, hpMax: hp, shield: !!d.shield,
    calm: 0, ph: sim.rng.next() * TAU, st: 0, tm: 0, dx: 0, dy: 0, orbCd: 0, flash: 0, ang: 0, dead: false, age: 0,
  };
  if (type === 'darter') { e.tm = sim.rng.range(0, 2); }
  if (type === 'spitter') { e.tm = sim.rng.range(0.8, ENEMY.spitter.fire); }
  sim.enemies.push(e);
  return e;
}

function aliveCount(sim) { let n = 0; for (const e of sim.enemies) if (!e.dead && !ENEMY[e.type].boss) n++; return n; }

function spawnPoint(sim, ang, dist) {
  const p = sim.p;
  let x = p.x + Math.cos(ang) * dist, y = p.y + Math.sin(ang) * dist;
  const m = Math.hypot(x, y), lim = ARENA_R - 0.6;
  if (m > lim) { x *= lim / m; y *= lim / m; }
  return { x, y, d: Math.hypot(x - p.x, y - p.y) };
}

function spawnGroup(sim, type, n, pattern) {
  const rng = sim.rng;
  const base = rng.next() * TAU;
  const cx = sim.p.x, cy = sim.p.y;
  for (let i = 0; i < n; i++) {
    let ang, dist = SPAWN_R + rng.range(0, 1.2), ox = 0, oy = 0;
    if (pattern === 'ring') ang = base + (i / n) * TAU;
    else if (pattern === 'burst') { ang = base + rng.range(-0.25, 0.25); dist += rng.range(0, 1.5); }
    else if (pattern === 'line' || pattern === 'wave') {
      ang = base; const off = (i - (n - 1) / 2) * (type === 'swarmlet' ? 0.55 : 1.4);
      ox = -Math.sin(base) * off; oy = Math.cos(base) * off;
    } else ang = base + rng.range(0, TAU);
    let x = cx + Math.cos(ang) * dist + ox, y = cy + Math.sin(ang) * dist + oy;
    const m = Math.hypot(x, y), lim = ARENA_R - 0.5;
    if (m > lim) { x *= lim / m; y *= lim / m; }
    if (Math.hypot(x - cx, y - cy) < 6.5) continue; // never spawn on top of Plink
    const e = newEnemy(sim, type, x, y);
    if (type === 'swarmlet') e.vx = e.vy = 0;
  }
}

function spawnOne(sim, type) {
  for (let tries = 0; tries < 6; tries++) {
    const pt = spawnPoint(sim, sim.rng.next() * TAU, SPAWN_R + sim.rng.range(0, 1.5));
    if (pt.d >= 7.5 || tries === 5) { if (pt.d < 6) return; return newEnemy(sim, type, pt.x, pt.y); }
  }
}

function pickNext(sim) {
  const roster = sim.def.roster; let tot = 0; for (const r of roster) tot += r[1];
  let r = sim.rng.next() * tot;
  for (const [type, w] of roster) { r -= w; if (r <= 0) return type; }
  return roster[0][0];
}

function spawnTick(sim, dte) {
  const d = sim.def, sp = sim.spawn, t = sim.t;
  while (sp.si < d.surges.length && d.surges[sp.si].t <= t) {
    const s = d.surges[sp.si++];
    spawnGroup(sim, s.type, s.n, s.pattern);
    emit(sim, { type: 'surge', what: s.type, n: s.n });
  }
  if (d.urchins && !sp.urchins) {
    sp.urchins = true;
    const rng = sim.rng;
    for (let i = 0; i < d.urchins; i++) {
      const a = (i / d.urchins) * TAU + rng.range(-0.3, 0.3), rr = rng.range(4.5, 11);
      newEnemy(sim, 'urchin', Math.cos(a) * rr, Math.sin(a) * rr);
    }
  }
  if (d.mode === 'mama' && !sp.boss) {
    sp.boss = true;
    const m = newEnemy(sim, 'mama', 0, -SPAWN_R + 1);
    m.y = -ARENA_R + 3; m.x = 0;
    emit(sim, { type: 'boss', what: 'mama', id: m.id });
  }
  if (d.mode === 'chorus' && !sp.boss) {
    sp.boss = true;
    for (let i = 0; i < 3; i++) {
      const s = newEnemy(sim, 'singer', 0, 0);
      s.ang = (i / 3) * TAU + Math.PI / 2; s.tm = 1.6 + i * 1.1;
      s.x = Math.cos(s.ang) * 6.6; s.y = Math.sin(s.ang) * 6.6;
      sim.singers++;
    }
    emit(sim, { type: 'boss', what: 'chorus' });
  }
  // budget spawning
  let lit = 0; for (const em of sim.embers) if (em.lit) lit++;
  const frac = d.mode === 'survive' ? clamp(t / d.dur, 0, 1) : clamp(t / d.dur, 0, 1);
  const rate = (d.rate[0] + (d.rate[1] - d.rate[0]) * frac) * (d.rateScale || 1) * Math.pow(0.65, lit);
  sp.credit = Math.min(sp.credit + rate * dte, 6);
  if (!sp.next) sp.next = pickNext(sim);
  const type = sp.next;
  const isFry = type === 'swarmlet';
  const n = isFry ? 7 + Math.floor(sim.rng.next() * 7) : 1;
  const cost = ENEMY[type].cost * n;
  if (sp.credit >= cost && aliveCount(sim) < Math.min(150, d.cap * Math.max(1, d.rateScale || 1)) && (d.mode !== 'survive' || t < d.dur - 2)) {
    sp.credit -= cost;
    if (isFry) spawnGroup(sim, 'swarmlet', n, 'burst'); else spawnOne(sim, type);
    sp.next = null;
  }
}

// ───────────────────────── step ─────────────────────────

function snap(sim) {
  const p = sim.p; p.px = p.x; p.py = p.y; p.pvx = p.vx; p.pvy = p.vy;
  for (const e of sim.enemies) { e.px = e.x; e.py = e.y; }
  for (const b of sim.bolts) { b.px = b.x; b.py = b.y; }
  for (const s of sim.shots) { s.px = s.x; s.py = s.y; }
  for (const m of sim.motes) { m.px = m.x; m.py = m.y; }
}

export function step(sim, input) {
  if (sim.result || sim.offer) return sim;
  if (sim.record) snap(sim);   // previous positions, for the renderer's interpolation only
  const p = sim.p, st = sim.stats, def = sim.def;
  const dte = DT * st.assist.enemyTime;
  sim.t += DT; sim.tick++;

  // ── Plink steers and holds still ──
  let ix = input.x || 0, iy = input.y || 0;
  let m = Math.hypot(ix, iy);
  if (m > 1) { ix /= m; iy /= m; m = 1; }
  const moving = m > PLAYER.deadzone;
  if (!moving) { ix = 0; iy = 0; }
  p.moving = moving;
  const k = 1 - Math.exp(-PLAYER.accel * DT);
  p.vx += (ix * st.speed - p.vx) * k;
  p.vy += (iy * st.speed - p.vy) * k;
  updateFlow(sim);
  p.x += (p.vx + sim.flow.x) * DT; p.y += (p.vy + sim.flow.y) * DT;
  const pm = Math.hypot(p.x, p.y), plim = ARENA_R - PLAYER.radius;
  if (pm > plim) {
    const nx = p.x / pm, ny = p.y / pm; p.x = nx * plim; p.y = ny * plim;
    const vo = p.vx * nx + p.vy * ny; if (vo > 0) { p.vx -= nx * vo; p.vy -= ny * vo; }
  }
  if (Math.hypot(p.vx, p.vy) > 0.4) p.heading = Math.atan2(p.vy, p.vx);
  const wasStill = p.still;
  p.stillT = moving ? 0 : p.stillT + DT;
  p.still = p.stillT >= PLAYER.stillDelay;
  if (p.still !== wasStill) emit(sim, { type: 'still', on: p.still });
  if (p.iframes > 0) p.iframes -= DT;

  // ── Soothe pulse: stand still to charge ──
  if (st.pulseOn) {
    if (p.still) {
      p.charge += DT / st.chargeTime;
      if (p.charge >= 1) { doPulse(sim); p.charge = 0; }
    } else p.charge = Math.max(0, p.charge - DT * 1.6);
  }

  spawnTick(sim, dte);
  updateEnemies(sim, dte);
  separate(sim);
  updateShots(sim, dte);
  updateFire(sim);
  updateBolts(sim);
  updateOrbit(sim);
  updateMotes(sim);
  updateSweeps(sim, dte);
  updateEmbers(sim);
  contact(sim);

  // cull
  if (sim.enemies.some((e) => e.dead)) sim.enemies = sim.enemies.filter((e) => !e.dead);

  checkClear(sim);

  // level-up offer
  if (!sim.result && !sim.offer && sim.xp >= xpNeed(sim.level)) {
    sim.xp -= xpNeed(sim.level); sim.level++;
    sim.offer = makeOffer(sim);
    if (!sim.offer.length) sim.offer = null;
    else emit(sim, { type: 'levelup', level: sim.level });
  }
  return sim;
}

function updateFlow(sim) {
  const fl = sim.def.flow; const f = sim.flow;
  if (!fl) { f.x = f.y = 0; f.a = 0; return; }
  let ax = 0, ay = 0, a = 0;
  for (let i = 0; i < fl.length; i++) {
    const w = fl[i];
    if (sim.t >= w.t0 - 1.8 && sim.t < w.t0 && sim.spawn.flowWarn !== i) { sim.spawn.flowWarn = i; emit(sim, { type: 'flowWarn', angle: w.angle }); }
    const amp = w.amp * smooth(w.t0, w.t0 + 1.2, sim.t) * (1 - smooth(w.t1 - 1.2, w.t1, sim.t));
    if (amp > 0.001) { ax += Math.cos(w.angle) * amp; ay += Math.sin(w.angle) * amp; a = Math.max(a, amp); }
  }
  f.x = ax; f.y = ay; f.a = a;
}

function steer(e, tx, ty, speed, accel, dte) {
  const k = 1 - Math.exp(-accel * dte);
  e.vx += (tx * speed - e.vx) * k; e.vy += (ty * speed - e.vy) * k;
}

function updateEnemies(sim, dte) {
  const p = sim.p, tele = sim.stats.assist.telegraph;
  const fl = sim.flow;
  for (const e of sim.enemies) {
    if (e.dead) continue;
    const d = ENEMY[e.type];
    e.age += dte; if (e.flash > 0) e.flash -= dte * 4; if (e.orbCd > 0) e.orbCd -= DT;
    const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1e-6;
    const ux = dx / dist, uy = dy / dist;
    if (e.calm > 0) {
      e.calm -= dte;
      const f = Math.exp(-1.6 * dte); e.vx *= f; e.vy *= f;
      e.x += e.vx * dte; e.y += e.vy * dte;
      if (e.type === 'darter') { e.st = 0; e.tm = 0.6; }
      continue;
    }
    switch (e.type) {
      case 'drifter': case 'glasshell': {
        const wob = 1 + 0.18 * Math.sin(e.ph + sim.t * 2.4);
        steer(e, ux, uy, d.speed * wob, 3, dte);
        break;
      }
      case 'bloomer': steer(e, ux, uy, d.speed, 2, dte); break;
      case 'swarmlet': {
        const side = Math.sin(e.ph + sim.t * 5) * 0.7;
        steer(e, ux - uy * side, uy + ux * side, d.speed, 5, dte);
        break;
      }
      case 'darter': {
        if (e.st === 0) {
          steer(e, ux, uy, d.speed, 3, dte);
          if (dist < 5.4 && e.age > 0.5) { e.st = 1; e.tm = d.aim * tele; e.dx = ux; e.dy = uy; emit(sim, { type: 'aim', id: e.id, x: e.x, y: e.y, dx: ux, dy: uy, dur: e.tm }); }
        }
        else if (e.st === 1) { e.vx *= Math.exp(-6 * dte); e.vy *= Math.exp(-6 * dte); e.tm -= dte; e.flash = 1; if (e.tm <= 0) { e.st = 2; e.tm = d.dashT; e.vx = e.dx * d.dash; e.vy = e.dy * d.dash; emit(sim, { type: 'dash', id: e.id, x: e.x, y: e.y }); } }
        else if (e.st === 2) { e.tm -= dte; if (e.tm <= 0) { e.st = 3; e.tm = d.rest; } }
        else { e.vx *= Math.exp(-3 * dte); e.vy *= Math.exp(-3 * dte); steer(e, ux, uy, 0.5, 2, dte); e.tm -= dte; if (e.tm <= 0) { e.st = 0; e.tm = 0; e.age = 0; } }
        break;
      }
      case 'spitter': case 'singer': {
        if (e.type === 'spitter') {
          let rx = 0, ry = 0;
          if (dist < 5.5) { rx = -ux; ry = -uy; } else if (dist > 8) { rx = ux; ry = uy; } else { const s = e.id % 2 ? 1 : -1; rx = -uy * s * 0.6; ry = ux * s * 0.6; }
          steer(e, rx, ry, d.speed, 2.5, dte);
        } else {
          e.ang += 0.3 * dte; const tx = Math.cos(e.ang) * 6.6, ty = Math.sin(e.ang) * 6.6;
          e.vx = (tx - e.x) / Math.max(dte, 1e-3) * 0.2; e.vy = (ty - e.y) / Math.max(dte, 1e-3) * 0.2;
        }
        e.tm -= dte;
        if (e.tm < 0.5) e.flash = 1;
        if (e.tm <= 0) {
          const fan = e.type === 'singer' ? (e.hp < e.hpMax * 0.5 ? 5 : 3) : 1;
          for (let i = 0; i < fan; i++) {
            const a = Math.atan2(uy, ux) + (i - (fan - 1) / 2) * 0.34;
            sim.shots.push({ id: sim.nid++, x: e.x, y: e.y, vx: Math.cos(a) * d.orbSpeed, vy: Math.sin(a) * d.orbSpeed, r: 0.27, life: 7 });
          }
          emit(sim, { type: 'spit', x: e.x, y: e.y });
          e.tm = d.fire * (sim.def.fireMul || 1) * sim.rng.range(0.9, 1.15);
        }
        break;
      }
      case 'mama': {
        steer(e, ux, uy, d.speed, 1.5, dte);
        sim.spawn.mamaT -= dte;
        if (sim.spawn.mamaT <= 0) {
          for (let i = 0; i < 2; i++) { const a = sim.rng.next() * TAU; const c = newEnemy(sim, 'drifter', e.x + Math.cos(a) * 1.8, e.y + Math.sin(a) * 1.8); c.vx = Math.cos(a) * 2; c.vy = Math.sin(a) * 2; }
          emit(sim, { type: 'mamaSpawn', x: e.x, y: e.y });
          sim.spawn.mamaT = (e.hp < e.hpMax * 0.5 ? 3.4 : 4.6) * (sim.def.mamaMul || 1);
        }
        if (e.hp < e.hpMax * 0.5) {
          if (!e.rage) { e.rage = true; emit(sim, { type: 'bossPhase', what: 'mama' }); }
          sim.spawn.mamaRing -= dte;
          if (sim.spawn.mamaRing <= 0) {
            sim.spawn.mamaRing = 6.5; e.flash = 1;
            for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + e.age; sim.shots.push({ id: sim.nid++, x: e.x, y: e.y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, r: 0.27, life: 7 }); }
            emit(sim, { type: 'spit', x: e.x, y: e.y });
          }
        }
        break;
      }
      case 'urchin': break;
      default: break;
    }
    if (d.speed > 0 || e.type === 'singer') {
      e.x += (e.vx + (d.boss ? 0 : fl.x * 0.7)) * dte; e.y += (e.vy + (d.boss ? 0 : fl.y * 0.7)) * dte;
    }
    const em = Math.hypot(e.x, e.y), lim = ARENA_R - e.r * 0.5;
    if (em > lim && e.type !== 'singer') { e.x *= lim / em; e.y *= lim / em; }
  }
}

// Soft crowd separation so a swarm spreads into a ring instead of stacking into one blob.
function separate(sim) {
  const list = sim.enemies; const n = list.length; if (n < 2) return;
  const cell = 1.6, grid = new Map();
  for (let i = 0; i < n; i++) {
    const e = list[i]; if (e.dead) continue;
    const key = (Math.floor(e.x / cell) + 64) * 256 + (Math.floor(e.y / cell) + 64);
    const a = grid.get(key); if (a) a.push(i); else grid.set(key, [i]);
  }
  for (let i = 0; i < n; i++) {
    const e = list[i]; if (e.dead || e.type === 'urchin' || e.type === 'singer') continue;
    const cx = Math.floor(e.x / cell) + 64, cy = Math.floor(e.y / cell) + 64;
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
      const a = grid.get(gx * 256 + gy); if (!a) continue;
      for (const j of a) {
        if (j <= i) continue;
        const o = list[j]; if (o.dead || o.type === 'singer') continue;
        const dx = o.x - e.x, dy = o.y - e.y, rr = (e.r + o.r) * 0.85;
        const d2 = dx * dx + dy * dy; if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 1e-4, push = (rr - d) * 0.22 / d;
        if (o.type !== 'urchin') { o.x += dx * push; o.y += dy * push; }
        e.x -= dx * push * (o.type === 'urchin' ? 2 : 1); e.y -= dy * push * (o.type === 'urchin' ? 2 : 1);
      }
    }
  }
}

function updateShots(sim, dte) {
  const s = sim.shots;
  for (const o of s) { o.x += o.vx * dte; o.y += o.vy * dte; o.life -= dte; if (Math.hypot(o.x, o.y) > ARENA_R + 1.5) o.life = 0; }
  if (s.some((o) => o.life <= 0)) sim.shots = s.filter((o) => o.life > 0);
}

function nearestTarget(sim) {
  const p = sim.p; let best = null, bd = PLAYER.range * PLAYER.range, bestAny = null, bad = bd;
  for (const e of sim.enemies) {
    if (e.dead) continue;
    const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d2 < bad) { bad = d2; bestAny = e; }
    if (!(e.shield && e.calm <= 0) && d2 < bd) { bd = d2; best = e; }
  }
  return best || bestAny;
}

function updateFire(sim) {
  const p = sim.p, st = sim.stats;
  p.fireT -= DT;
  if (p.fireT > 0) return;
  const tgt = nearestTarget(sim);
  if (!tgt) { p.fireT = 0.04; return; }
  const base = Math.atan2(tgt.y - p.y, tgt.x - p.x);
  p.aimX = Math.cos(base); p.aimY = Math.sin(base);
  const n = st.bolts;
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * PLAYER.boltSpread;
    sim.bolts.push({ id: sim.nid++, x: p.x + Math.cos(a) * 0.4, y: p.y + Math.sin(a) * 0.4, vx: Math.cos(a) * PLAYER.boltSpeed, vy: Math.sin(a) * PLAYER.boltSpeed, life: PLAYER.boltLife, dmg: st.dmg, pierce: st.pierce, hit: null });
  }
  emit(sim, { type: 'fire', x: p.x, y: p.y, a: base, n });
  p.fireT = st.fireInterval;
}

function hitEnemy(sim, e, dmg, x, y) {
  e.hp -= dmg; e.flash = 1; sim.counters.hits++;
  emit(sim, { type: 'hit', x, y, id: e.id });
  if (e.hp <= 0) killEnemy(sim, e);
}

function killEnemy(sim, e) {
  if (e.dead) return;
  e.dead = true; sim.counters.kills++;
  const d = ENEMY[e.type];
  emit(sim, { type: 'kill', what: e.type, x: e.x, y: e.y, boss: !!d.boss, r: e.r, id: e.id });
  if (e.type === 'singer') sim.singers--;
  const nm = d.boss ? 6 : 1;
  for (let i = 0; i < nm; i++) {
    const a = sim.rng.next() * TAU, r = d.boss ? sim.rng.range(0.3, 1.5) : 0;
    sim.motes.push({ id: sim.nid++, x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, v: d.xp / nm, age: 0, vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.2 });
  }
  if (e.type === 'bloomer') {
    for (let i = 0; i < d.splits; i++) {
      const a = (i / d.splits) * TAU + sim.rng.next();
      const c = newEnemy(sim, 'drifter', e.x + Math.cos(a) * 0.6, e.y + Math.sin(a) * 0.6);
      c.vx = Math.cos(a) * 2.6; c.vy = Math.sin(a) * 2.6; c.calm = 0.35;
    }
    emit(sim, { type: 'split', x: e.x, y: e.y });
  }
  if (e.type === 'mama') { for (const o of sim.enemies) if (!o.dead && o !== e) { o.dead = true; sim.motes.push({ id: sim.nid++, x: o.x, y: o.y, v: 0.5, age: 0, vx: 0, vy: 0 }); } sim.shots = []; }
}

function updateBolts(sim) {
  const bolts = sim.bolts, en = sim.enemies;
  for (const b of bolts) {
    if (b.life <= 0) continue;
    const sx = b.x, sy = b.y;
    b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT;
    if (Math.hypot(b.x, b.y) > ARENA_R + 1) { b.life = 0; continue; }
    for (const e of en) {
      if (e.dead) continue;
      const rr = e.r + 0.2;
      // swept: closest point of the segment (sx,sy)-(b.x,b.y) to the enemy
      const vx = b.x - sx, vy = b.y - sy, l2 = vx * vx + vy * vy || 1e-6;
      let t = ((e.x - sx) * vx + (e.y - sy) * vy) / l2; t = clamp(t, 0, 1);
      const cx = sx + vx * t, cy = sy + vy * t;
      if ((e.x - cx) ** 2 + (e.y - cy) ** 2 > rr * rr) continue;
      if (b.hit && b.hit.includes(e.id)) continue;
      if (e.shield && e.calm <= 0) {
        sim.counters.clinks++; e.cracks = (e.cracks || 0) + 1; e.flash = 1; b.life = 0;
        if (e.cracks >= SHIELD_HITS) { e.shield = false; emit(sim, { type: 'shieldBreak', x: e.x, y: e.y }); } else emit(sim, { type: 'clink', x: cx, y: cy, cracks: e.cracks });
        break;
      }
      hitEnemy(sim, e, b.dmg, cx, cy);
      if (b.pierce > 0) { b.pierce--; (b.hit || (b.hit = [])).push(e.id); } else { b.life = 0; break; }
    }
  }
  if (bolts.some((b) => b.life <= 0)) sim.bolts = bolts.filter((b) => b.life > 0);
}

function updateOrbit(sim) {
  const p = sim.p, n = sim.stats.orbs; if (!n) return;
  p.orbA += PLAYER.orbitSpeed * DT;
  for (let i = 0; i < n; i++) {
    const a = p.orbA + (i / n) * TAU, ox = p.x + Math.cos(a) * PLAYER.orbitR, oy = p.y + Math.sin(a) * PLAYER.orbitR;
    for (const e of sim.enemies) {
      if (e.dead || e.orbCd > 0) continue;
      const rr = e.r + 0.28;
      if ((e.x - ox) ** 2 + (e.y - oy) ** 2 < rr * rr) {
        e.orbCd = PLAYER.orbitCd;
        if (e.shield) { e.shield = false; emit(sim, { type: 'shieldBreak', x: e.x, y: e.y }); }
        hitEnemy(sim, e, 1 + Math.floor(sim.stats.dmg / 3), ox, oy);
      }
    }
    for (const s of sim.shots) if (s.life > 0 && (s.x - ox) ** 2 + (s.y - oy) ** 2 < 0.5) { s.life = 0; emit(sim, { type: 'shotPop', x: s.x, y: s.y }); }
  }
}

function updateMotes(sim) {
  const p = sim.p, st = sim.stats; const R = st.magnet;
  for (const m of sim.motes) {
    m.age += DT;
    const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
    if (d < R) { const s = 5 + (1 - d / R) * 9; m.vx += (dx / (d || 1) * s - m.vx) * 0.35; m.vy += (dy / (d || 1) * s - m.vy) * 0.35; }
    else { m.vx *= 0.9; m.vy *= 0.9; }
    m.x += m.vx * DT; m.y += m.vy * DT;
    if (d < PLAYER.pickupR) { m.age = 99; sim.xp += m.v; sim.counters.motes++; emit(sim, { type: 'mote', x: m.x, y: m.y, v: m.v }); }
  }
  if (sim.motes.some((m) => m.age > 18)) sim.motes = sim.motes.filter((m) => m.age <= 18);
}

function doPulse(sim) {
  const p = sim.p, st = sim.stats;
  sim.counters.pulses++;
  emit(sim, { type: 'pulse', x: p.x, y: p.y, r: st.pulseRadius });
  for (const e of sim.enemies) {
    if (e.dead) continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
    if (d > st.pulseRadius + e.r) continue;
    const boss = ENEMY[e.type].boss;
    const k = (st.pulseKnock * (1.25 - 0.7 * (d / st.pulseRadius))) * (boss ? 0.2 : 1);
    if (e.type !== 'urchin') { e.vx += (dx / (d || 1)) * k * 2.2; e.vy += (dy / (d || 1)) * k * 2.2; }
    e.calm = boss ? st.pulseCalm * 0.35 : st.pulseCalm;
    if (e.shield) { e.shield = false; emit(sim, { type: 'shieldBreak', x: e.x, y: e.y }); }
    e.st = 0; e.tm = Math.max(e.tm, 0.4);
    hitEnemy(sim, e, 1, e.x, e.y);
  }
  for (const s of sim.shots) if (Math.hypot(s.x - p.x, s.y - p.y) < st.pulseRadius + 0.5) { s.life = 0; }
}

function hurt(sim, src) {
  const p = sim.p;
  if (p.iframes > 0 || sim.result) return;
  p.pips--; p.iframes = sim.stats.iframes; sim.counters.hurts++; sim.lastHurtT = sim.t; sim.counters.by[src] = (sim.counters.by[src] || 0) + 1;
  p.charge = 0;
  for (const em of sim.embers) if (!em.lit) em.p *= 0.4;
  emit(sim, { type: 'hurt', x: p.x, y: p.y, src, pips: p.pips });
  if (p.pips <= 0) { sim.result = 'dead'; emit(sim, { type: 'dead' }); }
}

function contact(sim) {
  const p = sim.p, pr = PLAYER.radius * 0.85;
  if (p.iframes > 0) return;
  for (const e of sim.enemies) {
    if (e.dead || e.calm > 0) continue;
    const rr = e.r + pr;
    if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < rr * rr) {
      hurt(sim, e.type);
      if (e.type !== 'urchin' && !ENEMY[e.type].boss) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; e.vx += (dx / d) * 4; e.vy += (dy / d) * 4; }
      return;
    }
  }
  for (const s of sim.shots) {
    const rr = s.r + pr;
    if (s.life > 0 && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < rr * rr) { s.life = 0; hurt(sim, 'orb'); return; }
  }
  for (const w of sim.sweeps) {
    if (w.state !== 2) continue;
    const dist = Math.abs((p.x - w.x) * -Math.sin(w.a) + (p.y - w.y) * Math.cos(w.a));
    if (dist < w.w / 2 + 0.15) { hurt(sim, 'sweep'); return; }
  }
}

function updateSweeps(sim, dte) {
  if (sim.def.mode !== 'hearth') return;
  const sp = sim.spawn, p = sim.p;
  let lit = 0; for (const em of sim.embers) if (em.lit) lit++;
  sp.sweepT -= dte;
  if (sp.sweepT <= 0 && lit < 3) {
    sp.sweepT = sim.def.sweepEvery * (1 - 0.12 * lit) * sim.rng.range(0.85, 1.15);
    // a band through a point near Plink
    const a = sim.rng.next() * Math.PI;
    sim.sweeps.push({ id: sim.nid++, x: p.x + sim.rng.range(-1.6, 1.6), y: p.y + sim.rng.range(-1.6, 1.6), a, w: 2.3, state: 1, tm: 2.0 * sim.stats.assist.telegraph });
    emit(sim, { type: 'sweepWarn', a });
  }
  for (const w of sim.sweeps) {
    w.tm -= dte;
    if (w.tm <= 0) {
      if (w.state === 1) { w.state = 2; w.tm = 0.55; emit(sim, { type: 'sweepGo', a: w.a }); }
      else if (w.state === 2) { w.state = 3; }
    }
  }
  if (sim.sweeps.some((w) => w.state === 3)) sim.sweeps = sim.sweeps.filter((w) => w.state !== 3);
}

function updateEmbers(sim) {
  if (!sim.embers.length) return;
  const p = sim.p, st = sim.stats;
  const lightT = 3.0 * st.assist.charge * (sim.help >= 3 ? 0.8 : 1);
  for (const em of sim.embers) {
    if (em.lit) continue;
    const near = Math.hypot(p.x - em.x, p.y - em.y) < 2.1;
    em.near = near;
    if (near && p.still) em.p += DT / lightT; else em.p = Math.max(0, em.p - DT * 0.5);
    if (em.p >= 1) {
      em.p = 1; em.lit = true;
      for (const e of sim.enemies) { if (!e.dead) { e.calm = Math.max(e.calm, 5); e.shield = false; } }
      sim.shots = [];
      emit(sim, { type: 'ember', i: em.i, x: em.x, y: em.y });
    }
  }
}

function checkClear(sim) {
  if (sim.result) return;
  const d = sim.def;
  let clear = false;
  if (d.mode === 'survive') clear = sim.t >= d.dur;
  else if (d.mode === 'mama') clear = sim.spawn.boss && !sim.enemies.some((e) => e.type === 'mama' && !e.dead);
  else if (d.mode === 'chorus') clear = sim.spawn.boss && sim.singers <= 0;
  else if (d.mode === 'hearth') { if (sim.embers.every((e) => e.lit)) { sim.doneT += DT; clear = sim.doneT > 2.2; } }
  if (clear) {
    sim.result = 'clear';
    for (const e of sim.enemies) if (!e.dead) { sim.motes.push({ id: sim.nid++, x: e.x, y: e.y, v: 0, age: 0, vx: 0, vy: 0 }); }
    emit(sim, { type: 'clear' });
  }
}

// ───────────────────────── queries ─────────────────────────

export function remaining(sim) {
  const d = sim.def;
  if (d.mode === 'survive') return Math.max(0, d.dur - sim.t);
  return null;
}

/** progress 0..1 for the HUD bar: time for survive depths; boss health or embers for the rest. */
export function progress(sim) {
  const d = sim.def;
  if (d.mode === 'survive') return clamp(sim.t / d.dur, 0, 1);
  if (d.mode === 'mama') { const m = sim.enemies.find((e) => e.type === 'mama'); return m ? 1 - m.hp / m.hpMax : (sim.spawn.boss ? 1 : 0); }
  if (d.mode === 'chorus') { let hp = 0, mx = 0; for (const e of sim.enemies) if (e.type === 'singer') { hp += Math.max(0, e.hp); mx += e.hpMax; } return mx ? 1 - hp / mx : (sim.spawn.boss ? 1 : 0); }
  if (d.mode === 'hearth') { let s = 0; for (const e of sim.embers) s += e.lit ? 1 : e.p; return s / sim.embers.length; }
  return 0;
}

/** A compact hash of the state: used by tests to prove determinism. */
export function stateHash(sim) {
  let h = 2166136261 >>> 0;
  const mix = (v) => { h ^= Math.round(v * 1000) | 0; h = Math.imul(h, 16777619) >>> 0; };
  mix(sim.tick); mix(sim.p.x); mix(sim.p.y); mix(sim.p.pips); mix(sim.xp); mix(sim.level);
  for (const e of sim.enemies) { mix(e.x); mix(e.y); mix(e.hp); }
  for (const b of sim.bolts) { mix(b.x); mix(b.y); }
  return h;
}

export { UPGRADE_BY_ID, PULSE_UNLOCK_DEPTH };
