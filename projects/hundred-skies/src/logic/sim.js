// The simulation: pure, deterministic, fixed step (60 Hz), no DOM. The renderer only reads it.
// The player's airship is `sim.ship`. Its guns fire on their own at the nearest thing in the sky; holding still
// builds a steam burst; wrecks drop cogs that level the ship up, and each level pauses the sky (`sim.offer`) for a
// choice of three fittings. The fittings, level and cogs carry from sky to sky within an act (a "kit").
import { W, H, DT, SHIP, GUN, STEAM, COGS, LOOT, LIFE, ASSIST, MAX_BULLETS, BULLET_ARM, HP_PER_KNOT, UPGRADES, xpNeed, derive } from './config.js';
import { makeRng } from './rng.js';
import { KINDS } from './kinds.js';
import { getStage } from './stages.js';

const TAU = Math.PI * 2;

// ---------- bullets (structure of arrays, swap-remove) ----------
export function makeBullets(cap = MAX_BULLETS) {
  const f = () => new Float32Array(cap);
  return {
    cap, n: 0,
    x: f(), y: f(), vx: f(), vy: f(), acc: f(), turn: f(), grav: f(), home: f(), r: f(), age: f(),
    life: f(), splitT: f(), splitN: new Uint8Array(cap), splitS: f(), splitK: new Uint8Array(cap),
    kind: new Uint8Array(cap), col: new Uint8Array(cap), bounce: new Uint8Array(cap), flags: new Uint8Array(cap),
    maxS: f(),
  };
}
const BFIELDS = ['x', 'y', 'vx', 'vy', 'acc', 'turn', 'grav', 'home', 'r', 'age', 'life', 'splitT', 'splitN', 'splitS', 'splitK', 'kind', 'col', 'bounce', 'flags', 'maxS'];
function removeBullet(b, i) {
  const last = b.n - 1;
  if (i !== last) for (const k of BFIELDS) b[k][i] = b[k][last];
  b.n--;
}
// clear every enemy bullet, returning a sample of where they were (for the renderer's puffs)
function clearBullets(sim, max = 300) {
  const b = sim.bullets, out = [];
  for (let i = 0; i < b.n && out.length < max; i++) out.push(b.x[i], b.y[i], b.col[i]);
  b.n = 0;
  return out;
}

// Bullet kinds (shape on screen, default radius). Shape tells friend from foe; colour tells the source.
export const BK = { ball: 0, drop: 1, peg: 2, hail: 3, spark: 4, big: 5, mote: 6, seed: 7 };
export const BK_R = [5, 4.5, 4, 5.5, 3.5, 9, 5, 4];

// ---------- kits ----------
// What carries from sky to sky within an act. `free` is fittings still to choose (the workshop's refit at the
// start of an act: one per act already flown).
export function emptyKit(free = 0) { return { build: {}, level: 0, xp: 0, free }; }
export function cloneKit(k) { return { build: { ...k.build }, level: k.level, xp: k.xp, free: k.free || 0 }; }
export function kitOf(sim) { return { build: { ...sim.build }, level: sim.level, xp: sim.xp, free: 0 }; }

// ---------- create ----------
export function createSim(opts = {}) {
  const stage = opts.stage || getStage(opts.stageId ?? 1);
  const assist = ASSIST[opts.assist || 'off'];
  const knob = opts.pressure ?? stage.pressure;
  const kit = opts.kit ? cloneKit(opts.kit) : emptyKit();
  const sim = {
    stage, assist, seed: opts.seed ?? 1, rng: makeRng((opts.seed ?? 1) * 7919 + stage.id * 104729),
    t: 0, frame: 0,
    p: knob, dens: assist.density, hpMult: opts.hpMult ?? stage.hpMult ?? 1,
    pc: 0.3 + 0.7 * knob, ps: 0.72 + 0.28 * knob, pr: 0.5 + 0.5 * knob,
    boost: !!opts.boost,
    build: kit.build, level: kit.level, xp: kit.xp, free: kit.free || 0, stats: null, offer: null,
    ship: {
      x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0,
      hitR: SHIP.hitR * assist.hitR,
      inv: LIFE.breath, hearts: 0, maxHearts: 0,
      fireT: 0.3, aim: Math.PI / 2, still: false, stillT: 0, charge: 0, stoke: 0, cogA: 0,
    },
    bolts: [], loot: [],
    bullets: makeBullets(),
    enemies: [], beams: [], events: [],
    wind: 0,
    waveIdx: 0, waveT: 0, waveDelay: 0.6, spawnQ: [],
    score: 0, hits: 0, kills: 0, escaped: 0, mustKills: 0, bursts: 0, picks: 0, cogsGot: 0,
    hurtBy: {},
    boss: null,
    done: false, won: false, lost: false, endT: 0,
    nextId: 1,
  };
  refreshStats(sim);
  sim.ship.hearts = sim.ship.maxHearts;
  if (sim.free > 0) sim.offer = makeOffer(sim);
  return sim;
}

function refreshStats(sim) {
  const s = derive(sim.build, sim.assist, sim.boost);
  sim.stats = s;
  sim.ship.maxHearts = s.hearts;
  sim.ship.hearts = Math.min(sim.ship.hearts, s.hearts);
}

// ---------- fittings ----------
// Three distinct offers, weighted toward guns early. Deterministic from the sim's rng.
export function makeOffer(sim) {
  const pool = [];
  for (const u of UPGRADES) {
    const lv = sim.build[u.id] || 0;
    if (lv >= u.max) continue;
    let w = 1;
    if (u.offense && sim.level < 6) w *= 1.7;
    if (u.id === 'plate' && sim.ship.hearts < sim.ship.maxHearts) w *= 1.6;
    pool.push({ id: u.id, w, off: !!u.offense });
  }
  const out = [];
  while (out.length < 3 && pool.length) {
    let tot = 0; for (const c of pool) tot += c.w;
    let r = sim.rng() * tot, idx = 0;
    for (let i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) { idx = i; break; } }
    out.push(pool[idx]); pool.splice(idx, 1);
  }
  if (sim.level < 4 && out.length && !out.some((c) => c.off)) {
    const offs = UPGRADES.filter((u) => u.offense && (sim.build[u.id] || 0) < u.max && !out.some((c) => c.id === u.id));
    if (offs.length) out[out.length - 1] = { id: offs[Math.floor(sim.rng() * offs.length)].id };
  }
  return out.length ? out.map((c) => c.id) : null;
}

export function choose(sim, idx) {
  if (!sim.offer) return null;
  const id = sim.offer[Math.max(0, Math.min(sim.offer.length - 1, idx | 0))];
  sim.build[id] = (sim.build[id] || 0) + 1;
  refreshStats(sim);
  if (id === 'plate') sim.ship.hearts = Math.min(sim.ship.maxHearts, sim.ship.hearts + 1);
  sim.offer = null;
  sim.picks++;
  sim.ship.inv = Math.max(sim.ship.inv, LIFE.breath);   // a breath after the cards
  sim.events.push({ type: 'pick', id, level: sim.build[id] });
  if (sim.free > 0) { sim.free--; if (sim.free > 0) sim.offer = makeOffer(sim); }
  return id;
}

// ---------- firing API used by kinds and bosses ----------
export function fire(sim, x, y, ang, speed, o = {}) {
  const b = sim.bullets;
  if (b.n >= b.cap) return -1;
  const i = b.n++;
  const kind = o.kind ?? BK.ball;
  b.x[i] = x; b.y[i] = y;
  b.vx[i] = Math.cos(ang) * speed; b.vy[i] = Math.sin(ang) * speed;
  b.acc[i] = o.acc || 0; b.turn[i] = o.turn || 0; b.grav[i] = o.grav || 0; b.home[i] = o.home || 0;
  b.r[i] = o.r ?? BK_R[kind]; b.age[i] = 0; b.life[i] = o.life || 14;
  b.splitT[i] = o.splitT || 0; b.splitN[i] = o.splitN || 0; b.splitS[i] = o.splitS || 0; b.splitK[i] = o.splitK ?? BK.ball;
  b.kind[i] = kind; b.col[i] = o.col ?? 0; b.bounce[i] = o.bounce || 0; b.flags[i] = 0;
  b.maxS[i] = o.maxS || 420;
  return i;
}

// A beam: a line hazard with a harmless telegraph first. Owners may move its ends every step.
export function addBeam(sim, x1, y1, x2, y2, o = {}) {
  const beam = { x1, y1, x2, y2, w: o.w ?? 10, tele: o.tele ?? 1.0, life: o.life ?? 0.6, t: 0, col: o.col ?? 0, owner: o.owner || null, kind: o.kind || 'bolt' };
  sim.beams.push(beam);
  return beam;
}

export function spawnEnemy(sim, kind, spec = {}) {
  const K = KINDS[kind];
  if (!K) throw new Error('unknown enemy kind ' + kind);
  const e = {
    id: sim.nextId++, kind, x: spec.x ?? W / 2, y: spec.y ?? H + 30, vx: 0, vy: 0,
    hp: 1, maxHp: 1, r: K.r, t: 0, alive: true, must: K.must !== false, boss: !!K.boss,
    pts: null, cd: 0, phase: 0, spec, d: {}, leaving: false, flash: 0, ang: 0, bite: 0,
  };
  K.init(e, sim, spec);
  e.knots = e.hp;   // authored toughness; HP is knots × bolt hits per knot × the sky's multiplier
  e.hp = e.hp * HP_PER_KNOT * sim.hpMult * (K.boss ? (sim.stage.bossHp || 1) : 1);
  e.maxHp = e.hp;
  sim.enemies.push(e);
  if (e.boss) sim.boss = e;
  sim.events.push({ type: 'spawn', kind, id: e.id, boss: e.boss });
  return e;
}

export function aimAngle(sim, x, y) {
  return Math.atan2(sim.ship.y - y, sim.ship.x - x);
}

function segDist2(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1e-9;
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = x1 + dx * t - px, ey = y1 + dy * t - py;
  return ex * ex + ey * ey;
}

// ---------- hitting enemies ----------
const onScreen = (x, y, m = 0) => x > -m && x < W + m && y > -m && y < H + m;
// The points a bolt can hit on an enemy: its body, or a boss's weak points.
function hitPoints(e) {
  if (!e.pts) return [[e.x, e.y, e.r]];
  return e.pts.map(([dx, dy]) => [e.x + dx, e.y + dy, dx === 0 && dy === 0 ? Math.max(GUN.ptR, e.r * 0.8) : GUN.ptR]);
}
export function canShoot(e) { return e.alive && !e.untouchable && !e.ending; }

export function damage(sim, e, n) {
  if (!e.alive || e.untouchable) return;
  e.hp -= n;
  e.flash = 0.12;
  const K = KINDS[e.kind];
  if (K.onHurt) K.onHurt(e, sim, n);
  if (e.hp <= 0) killEnemy(sim, e, true);
}

export function killEnemy(sim, e, byPlayer) {
  if (!e.alive) return;
  e.alive = false;
  const K = KINDS[e.kind];
  if (byPlayer) {
    sim.kills++;
    if (e.must) sim.mustKills++;
    sim.score += e.boss ? 5000 : Math.round(30 * e.knots);
    dropLoot(sim, e);
  } else if (!e.ending) sim.escaped++;
  if (K.onDeath) K.onDeath(e, sim, byPlayer);
  sim.events.push({ type: byPlayer ? 'kill' : 'leave', kind: e.kind, x: e.x, y: e.y, boss: e.boss, id: e.id, r: e.r });
  if (e.boss && byPlayer) {
    // a downed boss's bullets all go up in steam
    const puffs = clearBullets(sim);
    sim.beams.length = 0;
    sim.events.push({ type: 'bossdown', puffs, x: e.x, y: e.y });
  }
}

function dropLoot(sim, e) {
  const n = e.boss ? 12 : Math.min(6, 1 + Math.floor(e.knots / 2));
  const v = e.boss ? 2 + Math.floor(sim.stage.act / 3) : 1;
  for (let i = 0; i < n; i++) {
    const a = sim.rng() * TAU, s = 20 + sim.rng() * (e.boss ? 90 : 40);
    sim.loot.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, v, age: 0 });
  }
}

// ---------- the ship ----------
function hurt(sim, cause) {
  const k = sim.ship;
  if (k.inv > 0 || sim.done) return;
  k.hearts--;
  sim.hits++;
  sim.hurtBy[cause] = (sim.hurtBy[cause] || 0) + 1;
  k.inv = LIFE.invuln;
  k.charge = 0;
  sim.mercy = true;   // applied after this step's bullet pass
  sim.events.push({ type: 'hit', x: k.x, y: k.y, cause, hearts: k.hearts });
  if (k.hearts <= 0) {
    sim.done = true; sim.lost = true; sim.endT = sim.t;
    sim.events.push({ type: 'lost' });
  }
}

// Body contact with something that is not an enemy centre (a serpent's segment).
export function touch(sim, x, y, r, cause) {
  const k = sim.ship;
  const rr = k.hitR + r;
  const dx = x - k.x, dy = y - k.y;
  if (dx * dx + dy * dy < rr * rr) hurt(sim, cause);
}

function moveShip(sim, inp) {
  const k = sim.ship;
  const ox = k.x, oy = k.y;
  if (inp) {
    const tx = Math.min(W - SHIP.margin, Math.max(SHIP.margin, inp.x));
    const ty = Math.min(H - SHIP.margin, Math.max(SHIP.margin, inp.y));
    const dx = tx - k.x, dy = ty - k.y;
    const d = Math.hypot(dx, dy);
    const s = SHIP.speed * DT;
    if (d <= s) { k.x = tx; k.y = ty; } else { k.x += (dx / d) * s; k.y += (dy / d) * s; }
  }
  // wind pushes the ship (act 8 skies); the thumb can fight it
  if (sim.wind) k.x += sim.wind * DT;
  // Kind Wind: a gentle push away from bullets about to hit
  if (sim.assist.nudge > 0) {
    const b = sim.bullets;
    let px = 0, py = 0;
    for (let i = 0; i < b.n; i++) {
      const dx = k.x - b.x[i], dy = k.y - b.y[i];
      const d2 = dx * dx + dy * dy;
      if (d2 > 34 * 34 || d2 < 1e-4) continue;
      if (b.vx[i] * dx + b.vy[i] * dy <= 0) continue;   // only bullets moving toward the ship
      const d = Math.sqrt(d2);
      const w = (34 - d) / 34;
      px += (dx / d) * w; py += (dy / d) * w;
    }
    const m = Math.hypot(px, py);
    if (m > 0) { const s = Math.min(1, m) * 150 * DT * sim.assist.nudge; k.x += (px / m) * s; k.y += (py / m) * s; }
  }
  k.x = Math.min(W - SHIP.margin, Math.max(SHIP.margin, k.x));
  k.y = Math.min(H - SHIP.margin, Math.max(SHIP.margin, k.y));
  k.vx = (k.x - ox) / DT; k.vy = (k.y - oy) / DT;
  if (k.stoke > 0) k.stoke = Math.max(0, k.stoke - Math.hypot(k.x - ox, k.y - oy));
  // still = the thumb is resting (no target, or a target the ship has already reached)
  const resting = !inp || Math.hypot(k.x - ox, k.y - oy) < 0.35;
  k.stillT = resting ? k.stillT + DT : 0;
  const was = k.still;
  k.still = k.stillT >= STEAM.stillDelay;
  if (k.still !== was) sim.events.push({ type: 'still', on: k.still });
}

// ---------- the guns ----------
// Aim at the nearest thing that can be shot: a boss's nearest weak point, else the nearest enemy on screen.
export function pickAim(sim) {
  const k = sim.ship;
  let best = null, bd = 1e12;
  for (const e of sim.enemies) {
    if (!canShoot(e)) continue;
    for (const [x, y] of hitPoints(e)) {
      if (!onScreen(x, y, -6)) continue;
      let d = (x - k.x) ** 2 + (y - k.y) ** 2;
      if (y < k.y - 30) d *= 1.6;   // the guns prefer what is ahead
      if (d < bd) { bd = d; best = { x, y, vx: e.mvx || 0, vy: e.mvy || 0 }; }
    }
  }
  return best;
}

function updateGuns(sim) {
  const k = sim.ship, st = sim.stats;
  k.fireT -= DT;
  if (k.fireT > 0) return;
  const tg = pickAim(sim);
  let a = Math.PI / 2;
  if (tg) {
    // lead the target a little
    const d = Math.hypot(tg.x - k.x, tg.y - k.y), t = d / GUN.speed;
    a = Math.atan2(tg.y + tg.vy * t - k.y, tg.x + tg.vx * t - k.x);
  }
  k.aim = a;
  const n = st.barrels;
  for (let i = 0; i < n; i++) {
    const ai = a + (i - (n - 1) / 2) * GUN.spread;
    sim.bolts.push({ x: k.x + Math.cos(ai) * 10, y: k.y + Math.sin(ai) * 10, vx: Math.cos(ai) * GUN.speed, vy: Math.sin(ai) * GUN.speed, life: GUN.life, dmg: st.dmg, pierce: st.pierce, hit: null });
  }
  sim.events.push({ type: 'fire', x: k.x, y: k.y, a, n });
  k.fireT += st.interval;
  if (k.fireT < 0) k.fireT = 0;
}

function updateBolts(sim) {
  const bolts = sim.bolts;
  let dead = 0;
  for (const b of bolts) {
    if (b.life <= 0) continue;
    const sx = b.x, sy = b.y;
    b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT;
    if (!onScreen(b.x, b.y, 20)) { b.life = 0; dead++; continue; }
    const vx = b.x - sx, vy = b.y - sy, l2 = vx * vx + vy * vy || 1e-6;
    for (const e of sim.enemies) {
      if (!canShoot(e)) continue;
      if (b.hit && b.hit.includes(e.id)) continue;
      let hitAt = null;
      for (const [px, py, pr] of hitPoints(e)) {
        // swept: closest point of the bolt's step to the target
        let t = ((px - sx) * vx + (py - sy) * vy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = sx + vx * t, cy = sy + vy * t, rr = pr + GUN.r;
        if ((px - cx) ** 2 + (py - cy) ** 2 < rr * rr) { hitAt = [cx, cy]; break; }
      }
      if (!hitAt) continue;
      damage(sim, e, b.dmg);
      sim.events.push({ type: 'spark', x: hitAt[0], y: hitAt[1] });
      if (b.pierce > 0) { b.pierce--; (b.hit || (b.hit = [])).push(e.id); } else { b.life = 0; dead++; break; }
    }
  }
  if (dead || bolts.length > 80) sim.bolts = bolts.filter((b) => b.life > 0);
}

function updateCogs(sim) {
  const n = sim.stats.cogs, k = sim.ship;
  if (!n) return;
  k.cogA += COGS.speed * DT;
  const b = sim.bullets;
  for (let i = 0; i < n; i++) {
    const a = k.cogA + (i / n) * TAU, ox = k.x + Math.cos(a) * COGS.r, oy = k.y + Math.sin(a) * COGS.r;
    for (const e of sim.enemies) {
      if (!canShoot(e) || e.bite > sim.t) continue;
      for (const [px, py, pr] of hitPoints(e)) {
        const rr = pr + 6;
        if ((px - ox) ** 2 + (py - oy) ** 2 < rr * rr) { e.bite = sim.t + COGS.cd; damage(sim, e, 2 * sim.stats.dmg); break; }
      }
    }
    for (let j = b.n - 1; j >= 0; j--) {
      const dx = b.x[j] - ox, dy = b.y[j] - oy, rr = COGS.popR + b.r[j];
      if (dx * dx + dy * dy < rr * rr) { sim.events.push({ type: 'pop', x: b.x[j], y: b.y[j] }); removeBullet(b, j); }
    }
  }
}

// ---------- steam ----------
function updateSteam(sim) {
  const k = sim.ship, st = sim.stats;
  if (k.still && k.stoke <= 0) {
    k.charge += DT / st.charge;
    if (k.charge >= 1) { k.charge = 0; burst(sim); }
  } else k.charge = Math.max(0, k.charge - (DT / st.charge) * STEAM.drain);
}

function burst(sim) {
  const k = sim.ship, st = sim.stats, R = st.radius;
  sim.bursts++;
  k.stoke = STEAM.restoke;
  // the ending: a whistle at the mooring mast ties the Kettle up
  for (const e of sim.enemies) if (e.alive && e.ending && Math.hypot(e.x - k.x, e.y - k.y) < 70) { killEnemy(sim, e, false); sim.events.push({ type: 'moored' }); }
  const b = sim.bullets, puffs = [];
  for (let i = b.n - 1; i >= 0; i--) {
    const dx = b.x[i] - k.x, dy = b.y[i] - k.y;
    if (dx * dx + dy * dy < R * R) { if (puffs.length < 150) puffs.push(b.x[i], b.y[i], b.col[i]); removeBullet(b, i); }
  }
  for (const e of sim.enemies) {
    if (!canShoot(e)) continue;
    for (const [px, py, pr] of hitPoints(e)) if (Math.hypot(px - k.x, py - k.y) < R + pr) { damage(sim, e, st.burstDmg); break; }
  }
  sim.events.push({ type: 'burst', x: k.x, y: k.y, r: R, puffs });
}

// A Kettle parked too long gives itself away: its smoke stands straight up, and every gunner on screen sends an aimed
// shot at it every parkedEvery s. Weaving never triggers it; only a ship left alone for STEAM.parked s.
function updateParked(sim) {
  const k = sim.ship;
  if (k.stillT < STEAM.parked) { k.parkT = 0; return; }
  if (!k.parkedSaid) { k.parkedSaid = true; sim.events.push({ type: 'say', key: 'parked' }); }
  k.parkT = (k.parkT || 0) - DT;
  if (k.parkT > 0) return;
  k.parkT = STEAM.parkedEvery;
  for (const e of sim.enemies) {
    if (!canShoot(e) || e.x < 0 || e.x > W || e.y < 0 || e.y > H) continue;
    fire(sim, e.x, e.y, Math.atan2(k.y - e.y, k.x - e.x), 150 * sim.ps, { col: 6 });
  }
}

// ---------- cogs (XP) ----------
function updateLoot(sim) {
  const k = sim.ship, R = sim.stats.magnet;
  let gone = 0;
  for (const m of sim.loot) {
    m.age += DT;
    const dx = k.x - m.x, dy = k.y - m.y, d = Math.hypot(dx, dy) || 1;
    if (d < R) { const s = 140 + (1 - d / R) * 380; m.vx += ((dx / d) * s - m.vx) * 0.25; m.vy += ((dy / d) * s - m.vy) * 0.25; }
    else { m.vx *= 0.94; m.vy = m.vy * 0.94 - LOOT.sink * 0.06; }
    m.x += m.vx * DT; m.y += m.vy * DT;
    if (d < LOOT.pickup) { m.age = 99; sim.xp += m.v; sim.cogsGot += m.v; sim.events.push({ type: 'cog', x: m.x, y: m.y }); }
    if (m.age > LOOT.life || m.y < -20) { m.age = 99; gone++; }
    else if (m.age >= 99) gone++;
  }
  if (gone) sim.loot = sim.loot.filter((m) => m.age < 99);
}

// ---------- enemy bullets ----------
function updateBullets(sim) {
  const b = sim.bullets, k = sim.ship;
  const hr = k.hitR;
  for (let i = b.n - 1; i >= 0; i--) {
    b.age[i] += DT;
    if (b.splitN[i] && b.age[i] >= b.splitT[i]) {
      const x = b.x[i], y = b.y[i], n = b.splitN[i], s = b.splitS[i], kk = b.splitK[i], col = b.col[i];
      const a0 = Math.atan2(b.vy[i], b.vx[i]);
      removeBullet(b, i);
      for (let m = 0; m < n; m++) fire(sim, x, y, a0 + (m / n) * TAU, s, { kind: kk, col });
      sim.events.push({ type: 'split', x, y, col });
      continue;
    }
    if (b.turn[i]) {
      const c = Math.cos(b.turn[i] * DT), s = Math.sin(b.turn[i] * DT);
      const vx = b.vx[i], vy = b.vy[i];
      b.vx[i] = vx * c - vy * s; b.vy[i] = vx * s + vy * c;
    }
    if (b.home[i] && b.age[i] < 4) {
      const want = Math.atan2(k.y - b.y[i], k.x - b.x[i]);
      const cur = Math.atan2(b.vy[i], b.vx[i]);
      let da = want - cur;
      while (da > Math.PI) da -= TAU;
      while (da < -Math.PI) da += TAU;
      const step = Math.max(-b.home[i] * DT, Math.min(b.home[i] * DT, da));
      const sp = Math.hypot(b.vx[i], b.vy[i]);
      b.vx[i] = Math.cos(cur + step) * sp; b.vy[i] = Math.sin(cur + step) * sp;
    }
    if (b.acc[i]) {
      const sp = Math.hypot(b.vx[i], b.vy[i]) || 1e-6;
      const ns = Math.max(10, Math.min(b.maxS[i], sp + b.acc[i] * DT));
      b.vx[i] *= ns / sp; b.vy[i] *= ns / sp;
    }
    if (b.grav[i]) b.vy[i] -= b.grav[i] * DT;
    b.x[i] += b.vx[i] * DT; b.y[i] += b.vy[i] * DT;
    if (b.bounce[i]) {
      if (b.x[i] < 4 && b.vx[i] < 0) { b.vx[i] = -b.vx[i]; b.bounce[i]--; }
      else if (b.x[i] > W - 4 && b.vx[i] > 0) { b.vx[i] = -b.vx[i]; b.bounce[i]--; }
      else if (b.y[i] < 4 && b.vy[i] < 0 && b.bounce[i] > 1) { b.vy[i] = -b.vy[i]; b.bounce[i]--; }
    }
    const x = b.x[i], y = b.y[i];
    if (x < -40 || x > W + 40 || y < -40 || y > H + 60 || b.age[i] > b.life[i]) { removeBullet(b, i); continue; }
    if (b.age[i] < BULLET_ARM) continue;
    const dx = x - k.x, dy = y - k.y;
    const rr = hr + b.r[i] * 0.8;
    if (dx * dx + dy * dy < rr * rr && k.inv <= 0) hurt(sim, 'bullet:' + b.col[i]);
  }
}

// A tow cable is glass-coated only near its ship (the first STRING_SHARP units); the rest is plain line.
export const STRING_SHARP = 120;
export function beamHarmEnd(bm) {
  if (bm.kind !== 'string') return [bm.x2, bm.y2];
  const dx = bm.x2 - bm.x1, dy = bm.y2 - bm.y1, L = Math.hypot(dx, dy) || 1;
  const f = Math.min(1, STRING_SHARP / L);
  return [bm.x1 + dx * f, bm.y1 + dy * f];
}

function updateBeams(sim) {
  const k = sim.ship;
  for (let i = sim.beams.length - 1; i >= 0; i--) {
    const bm = sim.beams[i];
    bm.t += DT;
    // endpoint velocities, so a planner can extrapolate a moving beam
    bm.vx1 = (bm.x1 - (bm.lx1 ?? bm.x1)) / DT; bm.vy1 = (bm.y1 - (bm.ly1 ?? bm.y1)) / DT;
    bm.vx2 = (bm.x2 - (bm.lx2 ?? bm.x2)) / DT; bm.vy2 = (bm.y2 - (bm.ly2 ?? bm.y2)) / DT;
    bm.lx1 = bm.x1; bm.ly1 = bm.y1; bm.lx2 = bm.x2; bm.ly2 = bm.y2;
    if (bm.cut || bm.t > bm.tele + bm.life || (bm.owner && !bm.owner.alive)) { sim.beams.splice(i, 1); continue; }
    if (bm.t < bm.tele) continue;
    const rr = bm.w / 2 + k.hitR;
    const [hx2, hy2] = beamHarmEnd(bm);
    if (segDist2(k.x, k.y, bm.x1, bm.y1, hx2, hy2) < rr * rr) hurt(sim, 'beam:' + bm.kind);
  }
}

function updateEnemies(sim) {
  const k = sim.ship;
  for (const e of sim.enemies) {
    if (!e.alive) continue;
    e.t += DT;
    if (e.flash > 0) e.flash -= DT;
    const px = e.x, py = e.y;
    KINDS[e.kind].update(e, sim, DT);
    // measured velocity, whatever the kind's movement code did (planners, the guns and the renderer read it)
    e.mvx = (e.x - px) / DT; e.mvy = (e.y - py) / DT;
    if (!e.alive) continue;
    if (e.leaving && (e.y < -70 || e.y > H + 90 || e.x < -80 || e.x > W + 80)) { killEnemy(sim, e, false); continue; }
    if (e.harmless) continue;
    const rr = k.hitR + e.r * 0.6;
    const dx = e.x - k.x, dy = e.y - k.y;
    if (dx * dx + dy * dy < rr * rr) hurt(sim, 'body:' + e.kind);
  }
  if (sim.frame % 120 === 0) sim.enemies = sim.enemies.filter((e) => e.alive);
}

function mustAlive(sim) {
  for (const e of sim.enemies) if (e.alive && e.must) return true;
  return false;
}

function updateWaves(sim) {
  const st = sim.stage;
  for (let i = sim.spawnQ.length - 1; i >= 0; i--) {
    const q = sim.spawnQ[i];
    q.at -= DT;
    if (q.at <= 0) { spawnEnemy(sim, q.kind, q); sim.spawnQ.splice(i, 1); }
  }
  if (sim.waveIdx < st.waves.length) {
    sim.waveT += DT;
    const w = st.waves[sim.waveIdx];
    const prevDone = !mustAlive(sim) && sim.spawnQ.length === 0;
    const ready = sim.waveIdx === 0 ? sim.waveT >= sim.waveDelay : (prevDone && sim.waveT >= 4) || sim.waveT >= (st.waves[sim.waveIdx - 1].wait ?? 9);
    if (ready) {
      for (const g of w.group) sim.spawnQ.push({ ...g, at: g.delay || 0 });
      if (w.wind !== undefined) sim.wind = w.wind;
      if (w.say) sim.events.push({ type: 'say', key: w.say });
      sim.waveIdx++;
      sim.waveT = 0;
    }
  } else if (!sim.done && sim.spawnQ.length === 0 && !mustAlive(sim)) {
    sim.done = true; sim.won = true; sim.endT = sim.t;
    const puffs = clearBullets(sim);
    sim.beams.length = 0;
    sim.events.push({ type: 'won', puffs });
  }
}

// One fixed step. inp: {x, y} target for the ship (where the thumb says it should be) or null (hold).
// While fittings are on offer the sky waits: call choose(sim, i).
export function step(sim, inp) {
  sim.events.length = 0;
  if (sim.offer) return sim;
  sim.t += DT; sim.frame++;
  if (sim.done) return sim;
  const k = sim.ship;
  if (k.inv > 0) k.inv -= DT;
  moveShip(sim, inp);
  updateWaves(sim);
  updateEnemies(sim);
  updateGuns(sim);
  updateBolts(sim);
  updateCogs(sim);
  updateSteam(sim);
  updateParked(sim);
  updateLoot(sim);
  updateBullets(sim);
  updateBeams(sim);
  if (sim.mercy) {
    // mercy: blow away the bullets right around the ship
    sim.mercy = false;
    const b = sim.bullets;
    const puffs = [];
    for (let i = b.n - 1; i >= 0; i--) {
      const dx = b.x[i] - k.x, dy = b.y[i] - k.y;
      if (dx * dx + dy * dy < LIFE.mercyR * LIFE.mercyR) { puffs.push(b.x[i], b.y[i], b.col[i]); removeBullet(b, i); }
    }
    sim.events.push({ type: 'mercy', x: k.x, y: k.y, puffs });
  }
  // a level: the sky waits for a fitting
  if (!sim.done && sim.xp >= xpNeed(sim.level)) {
    sim.xp -= xpNeed(sim.level); sim.level++;
    sim.offer = makeOffer(sim);
    if (sim.offer) sim.events.push({ type: 'levelup', level: sim.level });
  }
  return sim;
}

// What fraction of the sky the guns brought down (the third star wants three quarters).
export const shotShare = (sim) => (sim.kills + sim.escaped ? sim.kills / (sim.kills + sim.escaped) : 1);
export const STAR_SHARE = 0.75;
// Stars: clear; lose at most one plate; bring down three quarters of the sky.
export function starsFor(sim) {
  if (!sim.won) return 0;
  return 1 + (sim.hits <= 1 ? 1 : 0) + (shotShare(sim) >= STAR_SHARE ? 1 : 0);
}

export function addGrace(sim, s) {
  sim.ship.inv = Math.max(sim.ship.inv, s);
}
