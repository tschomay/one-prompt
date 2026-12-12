// Enemy kinds: the Monsoon Engine's clockwork fleet. Internal ids keep their first (kite-festival) names;
// what each one is now, on screen, is in src/content/story.js (NAMES).
// Each kind: { r, must, init(e, sim, spec), update(e, sim, dt), onDeath?, onHurt? }.
// `must` enemies hold a wave open until they are shot down or leave; others pass through. hp is in knots (see config).
import { W, H } from './config.js';
import { fire, addBeam, aimAngle, BK, killEnemy } from './sim.js';
import { BOSSES } from './bosses.js';

// Bullet colours (indices into the renderer's palette).
export const C = { rose: 0, saffron: 1, cyan: 2, rain: 3, lime: 4, violet: 5, scarlet: 6, ice: 7, gold: 8, aurora: 9 };

// ---------- difficulty helpers (pressure and density) ----------
export const cnt = (sim, n) => Math.max(1, Math.round(n * sim.dens * sim.pc));
export const cd = (sim, s) => s / sim.pr;
export const cdD = (sim, s) => s / (sim.pr * sim.dens);
export const sp = (sim, v) => v * sim.ps;
const TAU = Math.PI * 2;

export function ring(sim, x, y, n, speed, a0, o) {
  for (let i = 0; i < n; i++) fire(sim, x, y, a0 + (i / n) * TAU, speed, o);
}
export function fan(sim, x, y, aim, n, spread, speed, o) {
  if (n === 1) { fire(sim, x, y, aim, speed, o); return; }
  for (let i = 0; i < n; i++) fire(sim, x, y, aim - spread / 2 + (spread * i) / (n - 1), speed, o);
}

// ---------- movement helpers ----------
export function dropIn(e, dt, holdY, sway = 18, life = 22) {
  const d = e.d;
  if (e.leaving) { e.y += 70 * dt; return false; }
  if (!d.settled) {
    const dy = holdY - e.y;
    e.y += dy * Math.min(1, 2.4 * dt) - 30 * dt;
    if (e.y <= holdY + 3) { d.settled = true; d.t0 = e.t; d.x0 = e.x; e.y = holdY; }
    return false;
  }
  const tt = e.t - d.t0;
  e.x = d.x0 + Math.sin(tt * 0.7 + e.id) * sway;
  e.y = holdY + Math.sin(tt * 1.1 + e.id * 2) * 6;
  if (tt > life) e.leaving = true;
  return true;
}
function timer(e, dt, period, first = 0.6) {
  if (e.cd === 0 && !e.d.armed) { e.d.armed = true; e.cd = first; }
  e.cd -= dt;
  if (e.cd <= 0) { e.cd += period; return true; }
  return false;
}
// Streams fire in bursts with rests between them, so there is always a window to come in close.
export const on = (e, period, duty) => ((e.t + e.id * 0.37) % period) < period * duty;
const holdY = (sim, spec) => spec.hy ?? (430 + sim.rng() * 140);

export const KINDS = {
  // ---------- Act 1: rooftops at dawn ----------
  pinwheel: {
    r: 15,
    init(e, sim, spec) { e.hp = 2; e.d.hy = holdY(sim, spec); e.d.dir = spec.dir ?? sim.rng.sign(); },
    update(e, sim, dt) {
      e.ang += dt * 6 * e.d.dir;
      if (!dropIn(e, dt, e.d.hy)) return;
      if (timer(e, dt, cdD(sim, 0.2)) && on(e, 3.0, 0.55)) {
        e.d.a = (e.d.a || 0) + 0.36 * e.d.dir;
        for (let k = 0; k < 2; k++) fire(sim, e.x, e.y, e.d.a + k * Math.PI, sp(sim, 82), { col: C.rose });
      }
    },
  },
  plane: {
    r: 12, must: false,
    init(e, sim, spec) {
      e.hp = 1; const s = spec.side ?? sim.rng.sign();
      e.x = s < 0 ? -20 : W + 20; e.y = spec.y ?? (500 + sim.rng() * 100);
      e.vx = -s * sp(sim, 120); e.vy = -sp(sim, 45); e.leaving = true;
    },
    update(e, sim, dt) {
      e.x += e.vx * dt; e.y += e.vy * dt; e.ang = Math.atan2(e.vy, e.vx);
      if (e.x > 10 && e.x < W - 10 && timer(e, dt, cd(sim, 1.15), 0.5)) fan(sim, e.x, e.y, aimAngle(sim, e.x, e.y), cnt(sim, 3), 0.45, sp(sim, 135), { col: C.saffron, kind: BK.peg });
    },
  },
  puff: {
    r: 14,
    init(e, sim, spec) { e.hp = 1; e.d.hy = holdY(sim, spec); },
    update(e, sim, dt) {
      if (!dropIn(e, dt, e.d.hy, 30)) return;
      if (timer(e, dt, cd(sim, 2.3), 0.8)) { e.d.rot = (e.d.rot || 0) + 0.3; ring(sim, e.x, e.y, cnt(sim, 11), sp(sim, 68), e.d.rot, { col: C.cyan }); }
    },
  },

  // ---------- Act 2: the market awnings ----------
  umbrella: {
    r: 17,
    init(e, sim, spec) { e.hp = 3; e.d.hy = holdY(sim, spec); },
    update(e, sim, dt) {
      e.ang += dt * 2.5;
      if (!dropIn(e, dt, e.d.hy)) return;
      if (timer(e, dt, cd(sim, 1.9), 0.7)) ring(sim, e.x, e.y, cnt(sim, 12), 25, e.ang, { col: C.saffron, kind: BK.drop, acc: sp(sim, 70), maxS: sp(sim, 150) });
    },
  },
  balloon: {
    r: 14,
    init(e, sim, spec) { e.hp = 1; e.y = -24; e.x = spec.x ?? 60 + sim.rng() * 240; e.d.pop = spec.pop ?? 7; },
    update(e, sim, dt) {
      e.y += 46 * dt; e.x += Math.sin(e.t * 1.7 + e.id) * 12 * dt;
      e.d.warn = e.t > e.d.pop - 1.2;
      if (e.t > e.d.pop || e.y > H - 50) {
        ring(sim, e.x, e.y, cnt(sim, 14), sp(sim, 80), sim.rng() * TAU, { col: C.rose });
        killEnemy(sim, e, false);
      }
    },
  },

  // ---------- Act 3: cumulus ----------
  cloudlet: {
    r: 22,
    init(e, sim, spec) {
      e.hp = 2; const s = spec.side ?? sim.rng.sign();
      e.x = s < 0 ? -30 : W + 30; e.y = spec.y ?? (520 + sim.rng() * 70); e.vx = -s * 34;
    },
    update(e, sim, dt) {
      e.x += e.vx * dt;
      if ((e.vx > 0 && e.x > W + 40) || (e.vx < 0 && e.x < -40)) { e.leaving = true; e.y = -200; return; }
      if (e.x > 0 && e.x < W && timer(e, dt, cdD(sim, 0.24), 0.3) && on(e, 2.6, 0.6)) {
        fire(sim, e.x + (sim.rng() - 0.5) * 44, e.y - 10, -Math.PI / 2, 15, { col: C.rain, kind: BK.drop, grav: sp(sim, 95), life: 9 });
      }
    },
  },
  leaf: {
    r: 12, must: false,
    init(e, sim, spec) { e.hp = 1; e.y = H + 20; e.x = spec.x ?? 40 + sim.rng() * 280; e.leaving = true; },
    update(e, sim, dt) {
      e.y -= 55 * dt; e.x += Math.sin(e.t * 2.2 + e.id) * 60 * dt; e.ang = Math.sin(e.t * 2.2) * 0.8;
      if (e.y < H - 30 && timer(e, dt, cd(sim, 1.5), 0.4)) {
        const n = cnt(sim, 3);
        for (let i = 0; i < n; i++) fire(sim, e.x, e.y, Math.PI / 2 + (i - (n - 1) / 2) * 0.45, sp(sim, 120), { col: C.lime, kind: BK.seed, grav: 150 });
      }
    },
  },

  // ---------- Act 4: hail ----------
  hailcloud: {
    r: 20,
    init(e, sim, spec) { e.hp = 3; e.d.hy = holdY(sim, spec); },
    update(e, sim, dt) {
      if (!dropIn(e, dt, e.d.hy, 40)) return;
      if (timer(e, dt, cd(sim, 1.6), 0.6)) {
        const n = cnt(sim, 5);
        for (let i = 0; i < n; i++) fire(sim, e.x, e.y, -Math.PI / 2 + (sim.rng() - 0.5) * 1.9, sp(sim, 150), { col: C.ice, kind: BK.hail, bounce: 2 });
      }
    },
  },
  icicle: {
    r: 10, must: false,
    init(e, sim, spec) { e.hp = 1; e.x = Math.min(W - 20, Math.max(20, sim.ship.x + (spec.off ?? 0))); e.y = H - 16; e.leaving = true; },
    update(e, sim, dt) {
      e.d.warn = e.t < 0.85;
      if (e.t > 0.85) e.y -= sp(sim, 360) * dt;
      if (e.y < -60) killEnemy(sim, e, false);
    },
  },

  // ---------- Act 5: thunder ----------
  rod: {
    r: 13,
    init(e, sim, spec) { e.hp = 2; e.d.hy = spec.hy ?? (560 + sim.rng() * 40); },
    update(e, sim, dt) {
      if (!dropIn(e, dt, e.d.hy, 50)) return;
      if (timer(e, dt, cd(sim, 2.7), 1.0)) {
        const a = aimAngle(sim, e.x, e.y);
        addBeam(sim, e.x, e.y, e.x + Math.cos(a) * 900, e.y + Math.sin(a) * 900, { tele: 0.95, life: 0.45, w: 10, col: C.gold, owner: e, kind: 'bolt' });
      }
    },
  },
  stormeye: {
    r: 16,
    init(e, sim, spec) { e.hp = 3; e.d.hy = holdY(sim, spec); },
    update(e, sim, dt) {
      if (!dropIn(e, dt, e.d.hy)) return;
      if (timer(e, dt, cd(sim, 1.7), 0.9)) fan(sim, e.x, e.y, aimAngle(sim, e.x, e.y), cnt(sim, 5), 0.6, sp(sim, 175), { col: C.violet, kind: BK.spark });
    },
  },

  // ---------- Act 6: the night festival ----------
  rocket: {
    r: 10, must: false,
    init(e, sim, spec) { e.hp = 1; e.x = spec.x ?? 50 + sim.rng() * 260; e.y = 8; e.vy = 300 + sim.rng() * 40; e.leaving = true; e.harmless = true; },
    update(e, sim, dt) {
      // a fizzing fuse at the bottom edge first: 0.8 s of warning before it launches
      e.d.warn = e.t < 0.8;
      if (e.t < 0.8) return;
      e.harmless = false;
      e.y += e.vy * dt; e.vy -= 190 * dt;
      if (e.vy < 30) {
        const n = cnt(sim, 14);
        ring(sim, e.x, e.y, n, sp(sim, 85), sim.rng() * TAU, { col: sim.rng.pick([C.rose, C.gold, C.cyan]), kind: BK.spark });
        killEnemy(sim, e, false);
        sim.events.push({ type: 'firework', x: e.x, y: e.y });
      }
    },
  },
  catwheel: {
    r: 16,
    init(e, sim, spec) { e.hp = 3; e.d.hy = holdY(sim, spec); e.d.dir = 1; },
    update(e, sim, dt) {
      e.ang += dt * 9 * e.d.dir;
      if (!dropIn(e, dt, e.d.hy, 10)) return;
      if (Math.floor(e.t / 3.2) % 2 === 1) e.d.dir = -1; else e.d.dir = 1;
      if (timer(e, dt, cdD(sim, 0.2), 0.5) && on(e, 3.4, 0.5)) {
        e.d.a = (e.d.a || 0) + 0.34 * e.d.dir;
        fire(sim, e.x, e.y, e.d.a, sp(sim, 74), { col: C.gold, kind: BK.spark });
        fire(sim, e.x, e.y, e.d.a + Math.PI, sp(sim, 74), { col: C.rose, kind: BK.spark });
      }
    },
  },

  // ---------- Act 7: the corsair fleet over the river ----------
  rival: {
    r: 15,
    init(e, sim, spec) {
      e.hp = 3; e.d.hy = holdY(sim, spec);
      e.d.str = addBeam(sim, e.x, e.y, e.x + 30, -20, { tele: 1.2, life: 999, w: 3, col: C.scarlet, owner: e, kind: 'string' });
    },
    update(e, sim, dt) {
      if (e.d.settled) { const dx = sim.ship.x - e.x; e.d.x0 += Math.sign(dx) * Math.min(Math.abs(dx), 36 * dt); }
      const ok = dropIn(e, dt, e.d.hy, 14);
      const s = e.d.str; s.x1 = e.x; s.y1 = e.y - 8; s.x2 = e.x + Math.sin(e.t * 0.5) * 40 + 30; s.y2 = -20;
      if (e.leaving) s.t = 0;
      if (!ok) return;
      if (timer(e, dt, cd(sim, 1.35), 0.8)) fan(sim, e.x, e.y, aimAngle(sim, e.x, e.y), cnt(sim, 2), 0.22, sp(sim, 170), { col: C.scarlet, kind: BK.peg });
    },
  },
  boxkite: {
    r: 20,
    init(e, sim, spec) {
      e.hp = 6; e.d.hy = holdY(sim, spec);
      e.d.str = addBeam(sim, e.x, e.y, e.x - 30, -20, { tele: 1.2, life: 999, w: 3, col: C.scarlet, owner: e, kind: 'string' });
    },
    update(e, sim, dt) {
      const ok = dropIn(e, dt, e.d.hy, 26);
      const s = e.d.str; s.x1 = e.x; s.y1 = e.y - 10; s.x2 = e.x - 30 + Math.sin(e.t * 0.4) * 30; s.y2 = -20;
      if (e.leaving) s.t = 0;
      if (!ok) return;
      if (timer(e, dt, cd(sim, 2.1), 1.0)) fan(sim, e.x, e.y, aimAngle(sim, e.x, e.y), cnt(sim, 9), 1.5, sp(sim, 115), { col: C.rose, kind: BK.ball });
    },
  },

  // ---------- Act 8: the jet stream ----------
  contrail: {
    r: 13, must: false,
    init(e, sim, spec) {
      e.hp = 2; const s = spec.side ?? sim.rng.sign();
      e.x = s < 0 ? -20 : W + 20; e.y = spec.y ?? (360 + sim.rng() * 220); e.vx = -s * sp(sim, 175); e.leaving = true;
    },
    update(e, sim, dt) {
      e.x += e.vx * dt; e.ang = e.vx > 0 ? 0 : Math.PI;
      if (e.x > 0 && e.x < W && timer(e, dt, cdD(sim, 0.13), 0.1)) {
        fire(sim, e.x, e.y, -Math.PI / 2 + (sim.rng() - 0.5) * 0.5, 4, { col: C.cyan, kind: BK.seed, acc: sp(sim, 60), maxS: sp(sim, 120) });
      }
    },
  },
  windsock: {
    r: 15,
    init(e, sim, spec) { e.hp = 3; e.d.hy = holdY(sim, spec); },
    update(e, sim, dt) {
      if (!dropIn(e, dt, e.d.hy)) return;
      if (timer(e, dt, cd(sim, 1.6), 0.7)) {
        e.d.s = -(e.d.s || 1);
        const n = cnt(sim, 7);
        for (let i = 0; i < n; i++) fire(sim, e.x, e.y, -Math.PI / 2 + (i - (n - 1) / 2) * 0.32, sp(sim, 105), { col: C.cyan, turn: 0.85 * e.d.s });
      }
    },
  },

  // ---------- Act 9: the aurora ----------
  wisp: {
    r: 11,
    init(e, sim, spec) { e.hp = 2; e.d.hy = holdY(sim, spec); },
    update(e, sim, dt) {
      if (!dropIn(e, dt, e.d.hy, 60)) return;
      if (timer(e, dt, cd(sim, 2.1), 0.8)) {
        const n = cnt(sim, 3);
        for (let i = 0; i < n; i++) fire(sim, e.x, e.y, aimAngle(sim, e.x, e.y) + (i - (n - 1) / 2) * 0.9, sp(sim, 62), { col: C.aurora, kind: BK.mote, home: 0.9, life: 5 });
      }
    },
  },
  curtain: {
    r: 18,
    init(e, sim, spec) { e.hp = 4; e.d.hy = spec.hy ?? (590); },
    update(e, sim, dt) {
      if (!dropIn(e, dt, e.d.hy, 80)) return;
      if (timer(e, dt, cd(sim, 4.2), 1.2)) {
        // a full-height curtain: a shooter flies low, so a curtain that stops mid-sky never reaches it
        const bm = addBeam(sim, e.x, H + 10, e.x, -10, { tele: 1.5, life: 2.2, w: 12, col: C.aurora, owner: e, kind: 'curtain' });
        bm.sway = { x: e.x, s: sim.rng.sign() };
        e.d.bm = bm;
      }
      const bm = e.d.bm;
      if (bm && bm.t !== undefined) { const x = bm.sway.x + Math.sin(bm.t * 0.7) * 50 * bm.sway.s; bm.x1 = x; bm.x2 = x + Math.sin(bm.t * 1.2) * 16; }
    },
  },

  // ---------- Act 10: the monsoon ----------
  stormcell: {
    r: 20,
    init(e, sim, spec) { e.hp = 5; e.d.hy = holdY(sim, spec); },
    update(e, sim, dt) {
      if (!dropIn(e, dt, e.d.hy, 30)) return;
      if (timer(e, dt, cd(sim, 2.2), 0.9)) {
        e.d.n = (e.d.n || 0) + 1;
        if (e.d.n % 3 === 0) {
          const a = aimAngle(sim, e.x, e.y);
          addBeam(sim, e.x, e.y, e.x + Math.cos(a) * 900, e.y + Math.sin(a) * 900, { tele: 1.0, life: 0.4, w: 9, col: C.gold, owner: e });
        } else ring(sim, e.x, e.y, cnt(sim, 14), sp(sim, 70), e.d.n * 0.4, { col: C.rain, kind: BK.drop, acc: 30, maxS: sp(sim, 130) });
      }
    },
  },
  // ---------- the ending: the mooring mast on the festival hill. Hold still beside it and the whistle ties you up. ----------
  mooring: {
    r: 10,   // must: the sky ends only when the Kettle is tied up
    init(e) { e.hp = 1; e.x = W / 2; e.y = 680; e.harmless = true; e.ending = true; },
    update(e, sim, dt) {
      if (!e.d.up) { e.y += (300 - e.y) * Math.min(1, 1.2 * dt); if (e.y < 304) e.d.up = true; return; }
      e.x = W / 2 + Math.sin(e.t * 0.35) * 25;   // slow, so a still Kettle stays beside it while the boiler fills
      e.y = 300 + Math.sin(e.t * 0.6) * 8;
    },
  },
  ...BOSSES,
};
