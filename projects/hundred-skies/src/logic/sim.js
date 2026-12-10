// The simulation: pure, deterministic, fixed step (60 Hz), no DOM. The renderer only reads it.
import { W, H, DT, KITE, TAIL, LIFE, ASSIST, MAX_BULLETS, BOOST, BULLET_ARM } from './config.js';
import { makeRng } from './rng.js';
import { KINDS } from './kinds.js';
import { getStage } from './stages.js';

// ---------- bullets (structure of arrays, swap-remove) ----------
export const B_GRAZED = 1;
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

// Bullet kinds (shape on screen, default radius). Shape tells friend from foe; colour tells the source.
export const BK = { ball: 0, drop: 1, peg: 2, hail: 3, spark: 4, big: 5, mote: 6, seed: 7 };
export const BK_R = [5, 4.5, 4, 5.5, 3.5, 9, 5, 4];

// ---------- create ----------
export function createSim(opts = {}) {
  const stage = opts.stage || getStage(opts.stageId ?? 1);
  const assist = ASSIST[opts.assist || 'off'];
  const knob = opts.pressure ?? stage.pressure;
  const sim = {
    stage, assist, seed: opts.seed ?? 1, rng: makeRng((opts.seed ?? 1) * 7919 + stage.id * 104729),
    t: 0, frame: 0,
    p: knob, dens: assist.density,
    pc: 0.3 + 0.7 * knob, ps: 0.72 + 0.28 * knob, pr: 0.5 + 0.5 * knob,
    kite: {
      x: KITE.startX, y: KITE.startY, vx: 0, vy: 0,
      hitR: KITE.hitR * assist.hitR,
      inv: LIFE.breath,
      hearts: LIFE.hearts + (stage.extraHearts || 0) + assist.hearts + (opts.boost ? BOOST.hearts : 0),
      maxHearts: LIFE.hearts + (stage.extraHearts || 0) + assist.hearts + (opts.boost ? BOOST.hearts : 0),
    },
    tail: { pts: [{ x: KITE.startX, y: KITE.startY }], len: 0, bonus: 0,
      base: TAIL.base + (opts.ribbons || 0) * TAIL.perRibbon + (opts.boost ? BOOST.tail : 0) },
    bullets: makeBullets(),
    enemies: [], beams: [], events: [],
    wind: 0,
    waveIdx: 0, waveT: 0, waveDelay: 0.6, spawnQ: [],
    score: 0, caught: 0, grazes: 0, hits: 0, kills: 0, loops: 0, mustKills: 0,
    hurtBy: {},
    boss: null,
    done: false, won: false, lost: false, endT: 0,
    nextId: 1,
  };
  return sim;
}

export function tailLength(sim) {
  return sim.tail.base + sim.tail.bonus;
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
    pts: null, cd: 0, phase: 0, spec, d: {}, leaving: false, flash: 0, ang: 0,
  };
  K.init(e, sim, spec);
  e.maxHp = e.hp;
  sim.enemies.push(e);
  if (e.boss) sim.boss = e;
  sim.events.push({ type: 'spawn', kind, id: e.id, boss: e.boss });
  return e;
}

export function aimAngle(sim, x, y) {
  return Math.atan2(sim.kite.y - y, sim.kite.x - x);
}

// ---------- geometry ----------
function segIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const rX = bx - ax, rY = by - ay, sX = dx - cx, sY = dy - cy;
  const den = rX * sY - rY * sX;
  if (Math.abs(den) < 1e-9) return null;
  const qpx = cx - ax, qpy = cy - ay;
  const t = (qpx * sY - qpy * sX) / den;
  const u = (qpx * rY - qpy * rX) / den;
  if (t <= 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: ax + rX * t, y: ay + rY * t };
}
export function polyArea(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j].x + poly[i].x) * (poly[j].y - poly[i].y);
  return Math.abs(a / 2);
}
export function pointInPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function segDist2(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1e-9;
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = x1 + dx * t - px, ey = y1 + dy * t - py;
  return ex * ex + ey * ey;
}

// ---------- the loop: the kite's verb ----------
function extendTail(sim) {
  const tail = sim.tail, k = sim.kite, pts = tail.pts;
  const last = pts[pts.length - 1];
  const dx = k.x - last.x, dy = k.y - last.y;
  const d = Math.hypot(dx, dy);
  if (d < TAIL.step) return;
  // Does the new segment cross the older tail? Newest crossing first, so a small loop inside a big one still counts.
  let caughtLoop = null;
  for (let j = pts.length - 3; j >= 0; j--) {
    const a = pts[j], b = pts[j + 1];
    const P = segIntersect(last.x, last.y, k.x, k.y, a.x, a.y, b.x, b.y);
    if (!P) continue;
    const poly = [P];
    for (let m = j + 1; m < pts.length; m++) poly.push(pts[m]);
    if (polyArea(poly) >= TAIL.minArea) { caughtLoop = poly; break; }
  }
  if (caughtLoop) {
    tieLoop(sim, caughtLoop);
    const P = caughtLoop[0];
    tail.pts = [{ x: P.x, y: P.y }, { x: k.x, y: k.y }];
    tail.len = Math.hypot(k.x - P.x, k.y - P.y);
    return;
  }
  pts.push({ x: k.x, y: k.y });
  tail.len += d;
  const L = tailLength(sim);
  while (tail.len > L && pts.length > 2) {
    const a = pts[0], b = pts[1];
    tail.len -= Math.hypot(b.x - a.x, b.y - a.y);
    pts.shift();
  }
}

function tieLoop(sim, poly) {
  // bounding box first, then exact test
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of poly) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  const b = sim.bullets;
  let caught = 0;
  const confetti = [];
  for (let i = b.n - 1; i >= 0; i--) {
    const x = b.x[i], y = b.y[i];
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    if (pointInPoly(poly, x, y)) {
      if (confetti.length < 120) confetti.push(x, y, b.col[i]);
      removeBullet(b, i);
      caught++;
    }
  }
  // Beams whose midpoint is inside are cut short.
  // A string (a rival kite's line) is cut if the loop encloses any point along it: the rival falls, or a boss
  // takes knots. Other beams are cut short when the loop holds their midpoint.
  let cutStrings = 0;
  for (const bm of sim.beams) {
    if (bm.t < bm.tele) continue;
    if (bm.kind === 'string') {
      let hit = false;
      for (let q = 0.1; q < 0.95 && !hit; q += 0.1) hit = pointInPoly(poly, bm.x1 + (bm.x2 - bm.x1) * q, bm.y1 + (bm.y2 - bm.y1) * q);
      if (!hit || !bm.owner || !bm.owner.alive) continue;
      cutStrings++;
      const K = KINDS[bm.owner.kind];
      sim.events.push({ type: 'cut', x: (bm.x1 + bm.x2) / 2, y: (bm.y1 + bm.y2) / 2 });
      if (K.onStringCut) { K.onStringCut(bm.owner, sim); if (bm.owner.hp <= 0) killEnemy(sim, bm.owner, true); }
      else killEnemy(sim, bm.owner, true);
      continue;
    }
    if (pointInPoly(poly, (bm.x1 + bm.x2) / 2, (bm.y1 + bm.y2) / 2)) bm.cut = true;
  }
  sim.cuts = (sim.cuts || 0) + cutStrings;
  const knots = 1 + Math.min(2, Math.floor(caught / 14));
  let hitAny = 0;
  for (const e of sim.enemies) {
    if (!e.alive || e.untouchable) continue;
    const pts = e.pts ? e.pts.map(([dx, dy]) => [e.x + dx, e.y + dy]) : [[e.x, e.y]];
    let inside = false;
    for (const [px, py] of pts) {
      if (px < x0 || px > x1 || py < y0 || py > y1) continue;
      if (pointInPoly(poly, px, py)) { inside = true; break; }
    }
    if (!inside) continue;
    hitAny++;
    damage(sim, e, knots);
  }
  sim.loops++;
  sim.caught += caught;
  sim.score += caught * 10 + hitAny * 50 + Math.round(polyArea(poly) / 100);
  sim.events.push({ type: 'loop', poly: poly.map((p) => ({ x: p.x, y: p.y })), caught, hit: hitAny, knots, confetti });
}

export function damage(sim, e, n) {
  if (!e.alive) return;
  e.hp -= n;
  e.flash = 0.25;
  const K = KINDS[e.kind];
  if (K.onHurt) K.onHurt(e, sim, n);
  if (e.hp <= 0) killEnemy(sim, e, true);
}

export const CATCHER_WORTH = 5;
export function killEnemy(sim, e, byPlayer) {
  if (!e.alive) return;
  e.alive = false;
  const K = KINDS[e.kind];
  if (byPlayer) {
    sim.kills++;
    if (e.must) sim.mustKills++;
    if (!e.boss) sim.caught += CATCHER_WORTH;   // a catcher tied off counts toward "Caught" (the clear bar and the star)
    sim.score += e.boss ? 5000 : 100 * e.maxHp;
  }
  if (K.onDeath) K.onDeath(e, sim, byPlayer);
  sim.events.push({ type: byPlayer ? 'kill' : 'leave', kind: e.kind, x: e.x, y: e.y, boss: e.boss, id: e.id });
  if (e.boss && byPlayer) {
    // a beaten boss's bullets all become confetti
    const b = sim.bullets;
    const confetti = [];
    for (let i = 0; i < b.n && confetti.length < 300; i++) confetti.push(b.x[i], b.y[i], b.col[i]);
    b.n = 0;
    sim.beams.length = 0;
    sim.events.push({ type: 'bossdown', confetti, x: e.x, y: e.y });
  }
}

// ---------- the kite ----------
function hurt(sim, cause) {
  const k = sim.kite;
  if (k.inv > 0 || sim.done) return;
  k.hearts--;
  sim.hits++;
  sim.hurtBy[cause] = (sim.hurtBy[cause] || 0) + 1;
  k.inv = LIFE.invuln;
  sim.tail.bonus = Math.max(0, sim.tail.bonus - 60);
  sim.mercy = true;   // applied after this step's bullet pass
  sim.events.push({ type: 'hit', x: k.x, y: k.y, cause, hearts: k.hearts });
  if (k.hearts <= 0) {
    sim.done = true; sim.lost = true; sim.endT = sim.t;
    sim.events.push({ type: 'lost' });
  }
}

// Body contact with something that is not an enemy centre (a serpent's segment).
export function touch(sim, x, y, r, cause) {
  const k = sim.kite;
  const rr = k.hitR + r;
  const dx = x - k.x, dy = y - k.y;
  if (dx * dx + dy * dy < rr * rr) hurt(sim, cause);
}

function moveKite(sim, inp) {
  const k = sim.kite;
  const ox = k.x, oy = k.y;
  if (inp) {
    const tx = Math.min(W - KITE.margin, Math.max(KITE.margin, inp.x));
    const ty = Math.min(H - KITE.margin, Math.max(KITE.margin, inp.y));
    const dx = tx - k.x, dy = ty - k.y;
    const d = Math.hypot(dx, dy);
    const s = KITE.speed * DT;
    if (d <= s) { k.x = tx; k.y = ty; } else { k.x += (dx / d) * s; k.y += (dy / d) * s; }
  }
  // wind pushes the kite (act 8 skies); the finger can fight it
  if (sim.wind) k.x += sim.wind * DT;
  // Kind Wind: a gentle push away from bullets about to hit
  if (sim.assist.nudge > 0) {
    const b = sim.bullets;
    let px = 0, py = 0;
    for (let i = 0; i < b.n; i++) {
      const dx = k.x - b.x[i], dy = k.y - b.y[i];
      const d2 = dx * dx + dy * dy;
      if (d2 > 34 * 34 || d2 < 1e-4) continue;
      // only bullets moving toward the kite
      if (b.vx[i] * dx + b.vy[i] * dy <= 0) continue;
      const d = Math.sqrt(d2);
      const w = (34 - d) / 34;
      px += (dx / d) * w; py += (dy / d) * w;
    }
    const m = Math.hypot(px, py);
    if (m > 0) { const s = Math.min(1, m) * 150 * DT * sim.assist.nudge; k.x += (px / m) * s; k.y += (py / m) * s; }
  }
  k.x = Math.min(W - KITE.margin, Math.max(KITE.margin, k.x));
  k.y = Math.min(H - KITE.margin, Math.max(KITE.margin, k.y));
  k.vx = (k.x - ox) / DT; k.vy = (k.y - oy) / DT;
}

// ---------- bullets update ----------
function updateBullets(sim) {
  const b = sim.bullets, k = sim.kite;
  const hr = k.hitR, gr = KITE.grazeR;
  for (let i = b.n - 1; i >= 0; i--) {
    b.age[i] += DT;
    if (b.splitN[i] && b.age[i] >= b.splitT[i]) {
      const x = b.x[i], y = b.y[i], n = b.splitN[i], s = b.splitS[i], kk = b.splitK[i], col = b.col[i];
      const a0 = Math.atan2(b.vy[i], b.vx[i]);
      removeBullet(b, i);
      for (let m = 0; m < n; m++) fire(sim, x, y, a0 + (m / n) * Math.PI * 2, s, { kind: kk, col });
      sim.events.push({ type: 'burst', x, y, col });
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
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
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
    const d2 = dx * dx + dy * dy;
    const rr = hr + b.r[i] * 0.8;
    if (d2 < rr * rr) {
      if (k.inv <= 0) hurt(sim, 'bullet:' + b.col[i]);
      continue;
    }
    const g = gr + b.r[i];
    if (!(b.flags[i] & B_GRAZED) && d2 < g * g) {
      b.flags[i] |= B_GRAZED;
      sim.grazes++;
      sim.score += 5;
      sim.tail.bonus = Math.min(TAIL.grazeMax, sim.tail.bonus + TAIL.grazeGain);
      sim.events.push({ type: 'graze', x, y });
    }
  }
}

// A kite string is glass-coated only near its kite (the first STRING_SHARP units); the rest is plain line.
export const STRING_SHARP = 120;
export function beamHarmEnd(bm) {
  if (bm.kind !== 'string') return [bm.x2, bm.y2];
  const dx = bm.x2 - bm.x1, dy = bm.y2 - bm.y1, L = Math.hypot(dx, dy) || 1;
  const f = Math.min(1, STRING_SHARP / L);
  return [bm.x1 + dx * f, bm.y1 + dy * f];
}

function updateBeams(sim) {
  const k = sim.kite;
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
  const k = sim.kite;
  for (const e of sim.enemies) {
    if (!e.alive) continue;
    e.t += DT;
    if (e.flash > 0) e.flash -= DT;
    const px = e.x, py = e.y;
    KINDS[e.kind].update(e, sim, DT);
    // measured velocity, whatever the kind's movement code did (planners and the renderer read it)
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
  // queued staggered spawns
  for (let i = sim.spawnQ.length - 1; i >= 0; i--) {
    const q = sim.spawnQ[i];
    q.at -= DT;
    if (q.at <= 0) { spawnEnemy(sim, q.kind, q); sim.spawnQ.splice(i, 1); }
  }
  if (sim.waveIdx < st.waves.length) {
    sim.waveT += DT;
    const w = st.waves[sim.waveIdx];
    const prevDone = !mustAlive(sim) && sim.spawnQ.length === 0;
    const ready = sim.waveIdx === 0 ? sim.waveT >= sim.waveDelay : (prevDone && sim.waveT >= 3.5) || sim.waveT >= (st.waves[sim.waveIdx - 1].wait ?? 9);
    if (ready) {
      for (const g of w.group) sim.spawnQ.push({ ...g, at: g.delay || 0 });
      if (w.wind !== undefined) sim.wind = w.wind;
      if (w.say) sim.events.push({ type: 'say', key: w.say });
      sim.waveIdx++;
      sim.waveT = 0;
    }
  } else if (!sim.done && sim.spawnQ.length === 0 && !mustAlive(sim) && st.need && sim.caught < st.need) {
    // not enough caught yet: the sky keeps sending catchers (an encore of its own waves) until the kite catches enough
    sim.encoreT = (sim.encoreT ?? 1.2) - DT;
    if (sim.encoreT <= 0) {
      const w = st.waves[(sim.encore = (sim.encore || 0) + 1) % st.waves.length];
      for (const g of w.group) sim.spawnQ.push({ ...g, at: g.delay || 0 });
      sim.encoreT = 2.5;
      if (sim.encore === 1) sim.events.push({ type: 'say', key: 'encore' });
    }
  } else if (!sim.done && sim.spawnQ.length === 0 && !mustAlive(sim)) {
    sim.done = true; sim.won = true; sim.endT = sim.t;
    const b = sim.bullets;
    const confetti = [];
    for (let i = 0; i < b.n && confetti.length < 300; i++) confetti.push(b.x[i], b.y[i], b.col[i]);
    b.n = 0;
    sim.beams.length = 0;
    sim.events.push({ type: 'won', confetti });
  }
}

// One fixed step. inp: {x, y} target for the kite (where the finger says it should be) or null (hold).
export function step(sim, inp) {
  sim.events.length = 0;
  if (sim.done) { sim.t += DT; sim.frame++; return sim; }
  sim.t += DT; sim.frame++;
  const k = sim.kite;
  if (k.inv > 0) k.inv -= DT;
  if (sim.tail.bonus > 0) sim.tail.bonus = Math.max(0, sim.tail.bonus - TAIL.decay * DT);
  moveKite(sim, inp);
  extendTail(sim);
  updateWaves(sim);
  updateEnemies(sim);
  updateBullets(sim);
  updateBeams(sim);
  if (sim.mercy) {
    // mercy: blow away the bullets right around the kite
    sim.mercy = false;
    const b = sim.bullets;
    const confetti = [];
    for (let i = b.n - 1; i >= 0; i--) {
      const dx = b.x[i] - k.x, dy = b.y[i] - k.y;
      if (dx * dx + dy * dy < LIFE.mercyR * LIFE.mercyR) { confetti.push(b.x[i], b.y[i], b.col[i]); removeBullet(b, i); }
    }
    sim.events.push({ type: 'mercy', x: k.x, y: k.y, confetti });
  }
  return sim;
}

// Stars: clear; lose at most one ribbon; catch the sky's quota of bullets.
export function starsFor(sim) {
  if (!sim.won) return 0;
  return 1 + (sim.hits <= 1 ? 1 : 0) + (sim.caught >= sim.stage.quota ? 1 : 0);
}

export function addGrace(sim, s) {
  sim.kite.inv = Math.max(sim.kite.inv, s);
}
