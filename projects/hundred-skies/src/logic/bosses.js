// The twenty catchers: a mid-boss at sky n5 and a boss at sky n0 of every act.
// A boss has weak points (`pts`, offsets from its centre): a loop that encloses any of them ties a knot.
// Phases change at HP fractions; each change turns the boss's bullets to confetti and gives the kite a breath.
import { W, H, LIFE } from './config.js';
import { fire, addBeam, aimAngle, BK, spawnEnemy, touch } from './sim.js';
import { cnt, cd, cdD, sp, ring, fan, C } from './kinds.js';

const TAU = Math.PI * 2;
// bursts with rests (see kinds.js `on`)
const rest = (e, period, duty) => (e.d.pt % period) < period * duty;

function enter(e, dt, y) {
  if (e.d.in) return true;
  e.y += (y - e.y) * Math.min(1, 1.6 * dt) - 25 * dt;
  e.untouchable = true;
  if (e.y <= y + 2) { e.y = y; e.d.in = true; e.d.x0 = e.x; e.d.y0 = e.y; e.untouchable = false; e.d.pt = 0; }
  return false;
}
function hover(e, ax, ay, fx = 0.4, fy = 0.7) {
  e.x = e.d.x0 + Math.sin(e.d.pt * fx) * ax;
  e.y = e.d.y0 + Math.sin(e.d.pt * fy) * ay;
}
function every(e, key, dt, period, first = 0.5) {
  const d = e.d;
  if (d[key] === undefined) d[key] = first;
  d[key] -= dt;
  if (d[key] <= 0) { d[key] += period; return true; }
  return false;
}
function phaseOf(e, cuts) {
  const f = e.hp / e.maxHp;
  let p = 0;
  for (const c of cuts) if (f <= c) p++;
  return p;
}
function phaseStep(e, sim, dt, cuts) {
  const p = phaseOf(e, cuts);
  if (p !== e.phase) {
    e.phase = p;
    e.d.pt = 0;
    for (const k of Object.keys(e.d)) if (k.startsWith('t_')) delete e.d[k];
    const b = sim.bullets;
    const confetti = [];
    for (let i = 0; i < b.n && confetti.length < 240; i++) confetti.push(b.x[i], b.y[i], b.col[i]);
    b.n = 0;
    sim.beams = sim.beams.filter((bm) => bm.kind === 'string');
    sim.kite.inv = Math.max(sim.kite.inv, LIFE.breath);
    sim.events.push({ type: 'phase', phase: p, kind: e.kind, confetti });
  }
  e.d.pt += dt;
  return p;
}
function boss(hp, r, pts, extra = {}) {
  return { r, boss: true, hpBase: hp, ptsBase: pts, ...extra };
}
function init(e, sim, K) {
  e.hp = K.hpBase; e.x = W / 2; e.y = H + 80; e.pts = K.ptsBase.map((p) => p.slice());
}

export const BOSSES = {
  // ===== Act 1 =====
  weathervane: boss(32, 24, [[0, 0]], {
    title: 'Old Weathervane',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 520)) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      hover(e, 60, 10);
      e.ang += dt * (p ? 0.9 : 0.6);
      const arms = p ? 6 : 4;
      if (every(e, 't_s', dt, cdD(sim, 0.15)) && rest(e, 3.2, 0.55)) for (let k = 0; k < arms; k++) fire(sim, e.x, e.y, e.ang + (k * TAU) / arms, sp(sim, 92), { col: C.rose });
      if (p && every(e, 't_a', dt, cd(sim, 1.5), 1)) fan(sim, e.x, e.y, aimAngle(sim, e.x, e.y), cnt(sim, 3), 0.35, sp(sim, 150), { col: C.saffron, kind: BK.peg });
    },
  }),
  laundry: boss(56, 22, [[-120, 0], [-60, 0], [0, 0], [60, 0], [120, 0]], {
    title: 'The Washing Line',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 545)) return;
      const p = phaseStep(e, sim, dt, [0.66, 0.33]);
      hover(e, 20, 8, 0.5, 0.9);
      const sw = p === 2 ? Math.sin(e.d.pt * 0.8) * 0.35 : 0;
      e.ang = sw;
      for (let i = 0; i < 5; i++) {
        const dx = (i - 2) * 60;
        e.pts[i][0] = Math.cos(sw) * dx; e.pts[i][1] = Math.sin(sw) * dx + Math.sin(e.d.pt * 3 + i) * 4;
      }
      if (p === 0 && every(e, 't_f', dt, cd(sim, 0.45))) {
        e.d.i = ((e.d.i ?? -1) + 1) % 5;
        const [dx, dy] = e.pts[e.d.i];
        fan(sim, e.x + dx, e.y + dy, aimAngle(sim, e.x + dx, e.y + dy), cnt(sim, 3), 0.5, sp(sim, 125), { col: C.saffron, kind: BK.peg });
      }
      if (p === 1) {
        if (every(e, 't_r', dt, cdD(sim, 0.16)) && rest(e, 2.8, 0.5)) { const [dx, dy] = e.pts[sim.rng.int(0, 4)]; fire(sim, e.x + dx + (sim.rng() - 0.5) * 30, e.y + dy, -Math.PI / 2, 10, { col: C.rain, kind: BK.drop, grav: sp(sim, 80) }); }
        if (every(e, 't_g', dt, cd(sim, 2.2), 1)) ring(sim, e.x, e.y, cnt(sim, 16), sp(sim, 75), e.d.pt, { col: C.cyan });
      }
      if (p === 2 && every(e, 't_s', dt, cdD(sim, 0.22)) && rest(e, 3, 0.6)) {
        e.d.a = (e.d.a || 0) + 0.5;
        for (const i of [0, 2, 4]) { const [dx, dy] = e.pts[i]; fire(sim, e.x + dx, e.y + dy, e.d.a + i, sp(sim, 90), { col: C.rose, kind: BK.peg }); }
      }
    },
  }),

  // ===== Act 2 =====
  hotair: boss(36, 26, [[0, 0]], {
    title: 'The Hot-Air Balloon',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 500)) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      hover(e, 90, 30, 0.3, 0.5);
      if (every(e, 't_b', dt, cd(sim, 1.6))) ring(sim, e.x, e.y, cnt(sim, p ? 16 : 12), 20, e.d.pt, { col: C.saffron, kind: BK.drop, acc: sp(sim, 80), maxS: sp(sim, 160) });
      if (p && every(e, 't_s', dt, cd(sim, 1.1), 0.8)) fire(sim, e.x + (sim.rng() - 0.5) * 30, e.y - 20, -Math.PI / 2 + (sim.rng() - 0.5) * 0.8, sp(sim, 60), { col: C.rose, kind: BK.big, acc: 60, maxS: 200 });
    },
  }),
  ferris: boss(84, 22, [[0, 0]], {
    title: 'The Ferris Wheel',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 470)) return;
      const p = phaseStep(e, sim, dt, [0.66, 0.33]);
      hover(e, 30, 10, 0.25, 0.5);
      e.ang += dt * (p === 1 ? -0.7 : 0.5);
      const R = 92;
      if (every(e, 't_g', dt, cdD(sim, p === 2 ? 0.5 : 0.32))) {
        e.d.g = ((e.d.g ?? -1) + 1) % 8;
        const a = e.ang + (e.d.g * TAU) / 8;
        const gx = e.x + Math.cos(a) * R, gy = e.y + Math.sin(a) * R;
        if (p === 0) fire(sim, gx, gy, a, sp(sim, 80), { col: C.rose });
        if (p === 1) fire(sim, gx, gy, a, 20, { col: C.saffron, kind: BK.drop, acc: sp(sim, 90), maxS: sp(sim, 170) });
        if (p === 2) fan(sim, gx, gy, aimAngle(sim, gx, gy), cnt(sim, 2), 0.25, sp(sim, 140), { col: C.cyan, kind: BK.peg });
      }
      if (p === 2 && every(e, 't_h', dt, cd(sim, 2.4), 1)) ring(sim, e.x, e.y, cnt(sim, 14), sp(sim, 70), e.ang, { col: C.rose });
    },
  }),

  // ===== Act 3 =====
  wballoon: boss(40, 22, [[0, 0]], {
    title: 'The Weather Balloon',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 520)) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      hover(e, 110, 20, 0.35, 0.6);
      if (every(e, 't_r', dt, cdD(sim, 0.16)) && rest(e, 2.8, 0.6)) fire(sim, e.x + (sim.rng() - 0.5) * 60, e.y - 10, -Math.PI / 2, 12, { col: C.rain, kind: BK.drop, grav: sp(sim, 90) });
      if (p && every(e, 't_a', dt, cd(sim, 1.4), 1)) { const n = cnt(sim, 5); for (let i = 0; i < n; i++) fire(sim, e.x, e.y, Math.PI / 2 + (i - (n - 1) / 2) * 0.35, sp(sim, 140), { col: C.lime, kind: BK.seed, grav: 120 }); }
    },
  }),
  cumulo: boss(88, 34, [[0, 0], [-40, 0], [40, 0]], {
    title: 'Cumulo',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 545)) return;
      const p = phaseStep(e, sim, dt, [0.66, 0.33]);
      hover(e, 50, 8, 0.3, 0.6);
      if (every(e, 't_c', dt, cd(sim, p === 0 ? 1.7 : 2.2))) {
        // a curtain of rain with one gap
        const gap = 40 + sim.rng() * 280, gw = 70 / Math.sqrt(sim.ps);
        const n = cnt(sim, 14);
        for (let i = 0; i < n; i++) { const x = 10 + (i + 0.5) * (340 / n); if (Math.abs(x - gap) < gw / 2) continue; fire(sim, x, e.y - 20, -Math.PI / 2, 20, { col: C.rain, kind: BK.drop, grav: sp(sim, 70) }); }
      }
      if (p >= 1 && every(e, 't_b', dt, cd(sim, 1.3), 1)) fire(sim, e.x, e.y, aimAngle(sim, e.x, e.y), sp(sim, 120), { col: C.cyan, kind: BK.big });
      if (p === 2 && every(e, 't_s', dt, cdD(sim, 0.12)) && rest(e, 3, 0.55)) { e.d.a = (e.d.a || 0) + 0.45; fire(sim, e.x, e.y, e.d.a, sp(sim, 95), { col: C.rain, kind: BK.drop, grav: 45 }); }
    },
  }),

  // ===== Act 4 =====
  snowflake: boss(44, 22, [[0, 0]], {
    title: 'The Six-Sided Snowflake',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 510)) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      hover(e, 80, 20, 0.4, 0.7);
      e.ang += dt * 0.8;
      if (every(e, 't_h', dt, cd(sim, p ? 1.1 : 1.5))) for (let k = 0; k < 6; k++) fire(sim, e.x, e.y, e.ang + (k * TAU) / 6, sp(sim, 120), { col: C.ice, kind: BK.hail, bounce: p ? 3 : 2 });
      if (p && every(e, 't_r', dt, cd(sim, 2.0), 1)) ring(sim, e.x, e.y, cnt(sim, 12), sp(sim, 60), -e.ang, { col: C.cyan, kind: BK.spark });
    },
  }),
  hailwife: boss(92, 26, [[0, 0]], {
    title: 'The Hailwife',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 530)) return;
      const p = phaseStep(e, sim, dt, [0.66, 0.33]);
      hover(e, 100, 15, 0.3, 0.5);
      if (every(e, 't_f', dt, cd(sim, p === 2 ? 1.8 : 1.3))) {
        const n = cnt(sim, p === 2 ? 10 : 6);
        for (let i = 0; i < n; i++) fire(sim, e.x, e.y, -Math.PI / 2 + (sim.rng() - 0.5) * 2.2, sp(sim, 155), { col: C.ice, kind: BK.hail, bounce: 2 });
      }
      if (p >= 1 && every(e, 't_i', dt, cd(sim, 2.6), 1.2)) spawnEnemy(sim, 'icicle', { off: (sim.rng() - 0.5) * 30 });
      if (p === 2 && every(e, 't_r', dt, cd(sim, 2.4), 0.6)) ring(sim, e.x, e.y, cnt(sim, 16), sp(sim, 90), e.d.pt, { col: C.ice, kind: BK.hail, bounce: 1 });
    },
  }),

  // ===== Act 5 =====
  balllightning: boss(44, 18, [[0, 0]], {
    title: 'Ball Lightning',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 470)) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      hover(e, 110, 50, 0.45, 0.35);
      if (every(e, 't_b', dt, cd(sim, p ? 2.4 : 3.0), 1)) {
        const n = p ? 4 : 3, a0 = sim.rng() * TAU;
        for (let k = 0; k < n; k++) { const a = a0 + (k * TAU) / n; addBeam(sim, e.x, e.y, e.x + Math.cos(a) * 900, e.y + Math.sin(a) * 900, { tele: 1.0, life: 0.5, w: 9, col: C.gold, owner: e }); }
      }
      if (every(e, 't_s', dt, cd(sim, 1.2), 0.6)) fan(sim, e.x, e.y, aimAngle(sim, e.x, e.y), cnt(sim, 4), 0.5, sp(sim, 165), { col: C.violet, kind: BK.spark });
    },
  }),
  twins: boss(101, 24, [[-80, 0], [80, 0]], {
    title: 'The Thunderhead Twins',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 540)) return;
      const p = phaseStep(e, sim, dt, [0.66, 0.33]);
      hover(e, 25, 10, 0.3, 0.6);
      const spread = 80 + (p === 2 ? Math.sin(e.d.pt * 0.6) * 40 : 0);
      e.pts[0][0] = -spread; e.pts[1][0] = spread;
      if (every(e, 't_b', dt, cd(sim, p === 0 ? 1.6 : 1.3), 1)) {
        e.d.w = 1 - (e.d.w || 0);
        const [dx, dy] = e.pts[e.d.w];
        const x = e.x + dx, y = e.y + dy, a = aimAngle(sim, x, y) + (p >= 1 ? (sim.rng() - 0.5) * 0.3 : 0);
        addBeam(sim, x, y, x + Math.cos(a) * 900, y + Math.sin(a) * 900, { tele: 0.9, life: 0.45, w: 10, col: C.gold, owner: e });
      }
      if (p >= 1 && every(e, 't_f', dt, cd(sim, 1.7), 0.5)) for (const [dx, dy] of e.pts) fan(sim, e.x + dx, e.y + dy, -Math.PI / 2, cnt(sim, 7), 1.6, sp(sim, 110), { col: C.violet, kind: BK.spark });
      if (p === 2 && every(e, 't_r', dt, cd(sim, 2.5), 1.5)) ring(sim, e.x, e.y, cnt(sim, 18), sp(sim, 65), e.d.pt, { col: C.cyan });
    },
  }),

  // ===== Act 6 =====
  catherine: boss(48, 20, [[0, 0]], {
    title: 'The Catherine Wheel',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 500)) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      hover(e, 70, 20, 0.4, 0.6);
      e.ang += dt * 7;
      if (every(e, 't_s', dt, cdD(sim, 0.13)) && rest(e, 3.2, 0.55)) {
        e.d.a = (e.d.a || 0) + (p ? -0.33 : 0.3);
        for (let k = 0; k < (p ? 3 : 2); k++) fire(sim, e.x, e.y, e.d.a + (k * TAU) / (p ? 3 : 2), sp(sim, 105), { col: k ? C.gold : C.rose, kind: BK.spark });
      }
      if (p && every(e, 't_r', dt, cd(sim, 2.2), 1)) spawnEnemy(sim, 'rocket', {});
    },
  }),
  grandfinale: boss(106, 28, [[0, 0]], {
    title: 'The Grand Finale',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 555)) return;
      const p = phaseStep(e, sim, dt, [0.66, 0.33]);
      hover(e, 90, 6, 0.3, 0.6);
      if (every(e, 't_sh', dt, cd(sim, p === 2 ? 1.4 : 1.8))) {
        const n = p === 0 ? 3 : 2;
        for (let i = 0; i < n; i++) fire(sim, e.x, e.y, -Math.PI / 2 + (i - (n - 1) / 2) * 0.7, sp(sim, 130), { col: C.gold, kind: BK.big, splitT: 1.1 + sim.rng() * 0.4, splitN: cnt(sim, 12), splitS: sp(sim, 85), splitK: BK.spark });
      }
      if (p >= 1 && every(e, 't_r', dt, cd(sim, 1.9), 0.8)) spawnEnemy(sim, 'rocket', {});
      if (p === 2 && every(e, 't_s', dt, cdD(sim, 0.14)) && rest(e, 3, 0.55)) { e.d.a = (e.d.a || 0) + 0.33; fire(sim, e.x, e.y, e.d.a, sp(sim, 100), { col: C.rose, kind: BK.spark }); }
    },
  }),

  // ===== Act 7 =====
  centipede: boss(52, 16, [[0, 0]], {
    title: 'The Hundred-Leg Kite',
    init(e, sim) { init(e, sim, this); e.d.trail = []; },
    update(e, sim, dt) {
      if (!enter(e, dt, 540)) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      e.x = W / 2 + Math.sin(e.d.pt * 0.7) * 130;
      e.y = 530 + Math.sin(e.d.pt * 1.4) * 40;
      const tr = e.d.trail; tr.unshift([e.x, e.y]); if (tr.length > 80) tr.pop();
      e.d.segs = [];
      for (let s = 1; s <= 8; s++) { const q = tr[Math.min(tr.length - 1, s * 9)]; e.d.segs.push(q); touch(sim, q[0], q[1], 9, 'body:centipede'); }
      e.pts = [[0, 0], ...[4, 8].map((i) => [e.d.segs[i - 1][0] - e.x, e.d.segs[i - 1][1] - e.y])];
      if (every(e, 't_f', dt, cd(sim, p ? 0.5 : 0.7))) {
        const q = e.d.segs[sim.rng.int(0, 7)];
        fan(sim, q[0], q[1], -Math.PI / 2, cnt(sim, p ? 3 : 2), 0.5, sp(sim, 120), { col: C.scarlet, kind: BK.peg });
      }
    },
  }),
  razorline: boss(110, 18, [[0, 0]], {
    title: 'Razorline',
    init(e, sim) {
      init(e, sim, this);
      e.d.str = addBeam(sim, e.x, e.y, W, -20, { tele: 1.5, life: 1e6, w: 4, col: C.scarlet, owner: e, kind: 'string' });
    },
    update(e, sim, dt) {
      const s = e.d.str;
      const entered = enter(e, dt, 540);
      if (!entered) { s.x1 = e.x; s.y1 = e.y; s.x2 = e.x + 60; s.y2 = -20; s.t = 0; return; }
      const p = phaseStep(e, sim, dt, [0.66, 0.33]);
      if (p === 2 && e.d.dive !== undefined) {
        e.d.dive += dt;
        const k = e.d.dive;
        if (k < 0.8) { /* telegraph: hold and shiver */ e.x += Math.sin(k * 60) * 1.2; }
        else if (k < 1.6) { e.x += (e.d.tx - e.x) * Math.min(1, 4 * dt); e.y += (e.d.ty - e.y) * Math.min(1, 4 * dt); }
        else if (k < 3.0) { e.x += (e.d.x0 - e.x) * Math.min(1, 2 * dt); e.y += (e.d.y0 - e.y) * Math.min(1, 2 * dt); }
        else e.d.dive = undefined;
      } else {
        e.x = e.d.x0 + Math.sin(e.d.pt * (p === 0 ? 0.9 : 0.6)) * 140;
        e.y = e.d.y0 + Math.sin(e.d.pt * 1.3) * 18;
        if (p === 2 && every(e, 't_d', dt, cd(sim, 4.5), 2)) { e.d.dive = 0; e.d.tx = sim.kite.x; e.d.ty = Math.max(260, sim.kite.y + 40); e.d.x0 = W / 2; e.d.y0 = 540; }
      }
      // the glass-coated string sweeps from Razorline down to a corner of the river
      const corner = p >= 1 ? W / 2 + Math.sin(e.d.pt * 0.5) * 220 : W - 20;
      s.x1 = e.x; s.y1 = e.y - 8; s.x2 = corner; s.y2 = -20;
      if (every(e, 't_a', dt, cd(sim, p === 0 ? 1.0 : 1.4), 0.8)) fan(sim, e.x, e.y, aimAngle(sim, e.x, e.y), cnt(sim, p === 0 ? 3 : 5), 0.5, sp(sim, 175), { col: C.scarlet, kind: BK.peg });
      if (p === 1 && every(e, 't_s', dt, cdD(sim, 0.16)) && rest(e, 3, 0.55)) { e.d.a = (e.d.a || 0) + 0.4; fire(sim, e.x, e.y, e.d.a, sp(sim, 90), { col: C.rose }); }
      if (p === 2 && every(e, 't_r', dt, cd(sim, 2.2), 1)) ring(sim, e.x, e.y, cnt(sim, 14), sp(sim, 80), e.d.pt, { col: C.rose });
    },
    onStringCut(e, sim) { e.hp -= 3; e.flash = 0.4; e.d.str.t = 0; sim.events.push({ type: 'say', key: 'razorline.cut' }); },
  }),

  // ===== Act 8 =====
  glider: boss(52, 20, [[0, 0]], {
    title: 'The Glider',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 520)) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      hover(e, 130, 40, 0.35, 0.5);
      sim.wind = Math.sin(e.d.pt * 0.4) * (p ? 55 : 35);
      if (every(e, 't_f', dt, cd(sim, 1.2))) { e.d.s = -(e.d.s || 1); const n = cnt(sim, 8); for (let i = 0; i < n; i++) fire(sim, e.x, e.y, -Math.PI / 2 + (i - (n - 1) / 2) * 0.28, sp(sim, 110), { col: C.cyan, turn: 0.9 * e.d.s }); }
      if (p && every(e, 't_c', dt, cd(sim, 2.5), 1)) spawnEnemy(sim, 'contrail', {});
    },
  }),
  longwind: boss(40, 18, [[0, 0]], {
    title: 'The Long Wind',
    init(e, sim) { init(e, sim, this); e.d.trail = []; },
    update(e, sim, dt) {
      if (!enter(e, dt, 520)) return;
      const p = phaseStep(e, sim, dt, [0.66, 0.33]);
      const sx = p === 2 ? 0.42 : 0.28;
      // every 9 s it coils and rests for 3.2 s: the window to circle it
      const cyc = e.d.pt % 9;
      e.d.coiled = cyc > 5.8;
      if (!e.d.coiled) { e.d.mt = (e.d.mt || 0) + dt; }
      e.x = W / 2 + Math.sin(e.d.mt * sx) * 140;
      e.y = 470 + Math.sin(e.d.mt * sx * 2) * 90 + (p === 2 ? Math.sin(e.d.mt * 0.3) * -60 : 0);
      const tr = e.d.trail; if (!e.d.coiled || tr.length === 0) { tr.unshift([e.x, e.y]); if (tr.length > 130) tr.pop(); }
      e.d.segs = [];
      for (let s = 1; s <= 12; s++) { const q = tr[Math.min(tr.length - 1, s * 10)]; e.d.segs.push(q); if (s % 3 === 0) touch(sim, q[0], q[1], 6, 'body:longwind'); }
      e.pts = [[0, 0], ...[2, 4, 6, 8, 10].map((i) => [e.d.segs[i - 1][0] - e.x, e.d.segs[i - 1][1] - e.y])];
      sim.wind = Math.sin(e.d.pt * 0.35) * (14 + p * 6);
      if (every(e, 't_f', dt, cd(sim, p === 0 ? 0.5 : 0.4))) {
        e.d.k = ((e.d.k ?? 1) + 3) % 12;   // segments 3, 6, 9, 12 carry the gusts
        const q = e.d.segs[e.d.k];
        // never point-blank: a segment right beside the kite holds its shot
        if (Math.hypot(q[0] - sim.kite.x, q[1] - sim.kite.y) > 100) fire(sim, q[0], q[1], aimAngle(sim, q[0], q[1]) + (sim.rng() - 0.5) * 1.2, sp(sim, 95), { col: C.cyan, turn: (e.d.k % 2 ? 1 : -1) * 0.25, life: 4.5 });
      }
      if (p >= 1 && every(e, 't_r', dt, cd(sim, 3.2), 1)) ring(sim, e.x, e.y, cnt(sim, 10), sp(sim, 80), 0, { col: C.cyan, kind: BK.seed, turn: 0.5, life: 5 });
    },
  }),

  // ===== Act 9 =====
  meteor: boss(52, 20, [[0, 0]], {
    title: 'The Falling Star',
    init(e, sim) { init(e, sim, this); },
    update(e, sim, dt) {
      if (!enter(e, dt, 520)) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      hover(e, 120, 60, 0.5, 0.33);
      if (every(e, 't_m', dt, cd(sim, 1.3))) { const n = cnt(sim, p ? 4 : 3); for (let i = 0; i < n; i++) fire(sim, e.x, e.y, (i / n) * TAU + e.d.pt, sp(sim, 70), { col: C.aurora, kind: BK.mote, home: 1.0, life: 6 }); }
      if (p && every(e, 't_r', dt, cd(sim, 2.0), 1)) ring(sim, e.x, e.y, cnt(sim, 16), sp(sim, 95), e.d.pt, { col: C.gold, kind: BK.spark });
    },
  }),
  aurora: boss(119, 26, [[0, 0]], {
    title: 'The Aurora',
    init(e, sim) { init(e, sim, this); e.d.curtains = []; },
    update(e, sim, dt) {
      if (!enter(e, dt, 575)) return;
      const p = phaseStep(e, sim, dt, [0.66, 0.33]);
      hover(e, 100, 8, 0.25, 0.5);
      if (every(e, 't_c', dt, cd(sim, p === 0 ? 3.6 : 4.6), 1)) {
        const n = p === 2 ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const x0 = 60 + sim.rng() * 240;
          const bm = addBeam(sim, x0, H + 10, x0, 330 + sim.rng() * 50, { tele: 1.6, life: 2.6, w: 12, col: C.aurora, owner: e, kind: 'curtain' });
          bm.sway = { x: x0, s: sim.rng.sign() };
          e.d.curtains.push(bm);
        }
      }
      e.d.curtains = e.d.curtains.filter((bm) => sim.beams.includes(bm));
      for (const bm of e.d.curtains) { const x = bm.sway.x + Math.sin(bm.t * 0.6) * 55 * bm.sway.s; bm.x1 = x; bm.x2 = x + Math.sin(bm.t * 1.1) * 18; }
      if (every(e, 't_m', dt, cd(sim, p === 1 ? 1.2 : 1.8), 0.8)) { const n = cnt(sim, 3); for (let i = 0; i < n; i++) fire(sim, e.x, e.y, -Math.PI / 2 + (i - (n - 1) / 2) * 0.8, sp(sim, 65), { col: C.aurora, kind: BK.mote, home: 1.2, life: 6 }); }
      if (p === 2 && every(e, 't_r', dt, cd(sim, 1.6))) ring(sim, e.x, e.y, cnt(sim, 20), sp(sim, 70), e.d.pt * 0.7, { col: C.violet, kind: BK.mote, turn: 0.4 });
    },
  }),

  // ===== Act 10 =====
  greykites: boss(56, 16, [[-70, 0], [0, 20], [70, 0]], {
    title: 'The Grey Kites',
    init(e, sim) {
      init(e, sim, this);
      e.d.strs = e.pts.map(([dx]) => addBeam(sim, e.x + dx, e.y, e.x + dx, -20, { tele: 1.5, life: 1e6, w: 3, col: C.scarlet, owner: e, kind: 'string' }));
    },
    update(e, sim, dt) {
      const entered = enter(e, dt, 520);
      e.d.strs.forEach((s, i) => { const [dx, dy] = e.pts[i]; s.x1 = e.x + dx; s.y1 = e.y + dy; s.x2 = e.x + dx * 1.6 + Math.sin(e.t * 0.6 + i) * 30; s.y2 = -20; if (!entered) s.t = 0; });
      if (!entered) return;
      const p = phaseStep(e, sim, dt, [0.5]);
      hover(e, 60, 25, 0.4, 0.6);
      e.pts[1][1] = 20 + Math.sin(e.d.pt * 1.2) * 25;
      if (every(e, 't_a', dt, cd(sim, p ? 0.9 : 1.2))) {
        e.d.i = ((e.d.i ?? -1) + 1) % 3;
        const [dx, dy] = e.pts[e.d.i];
        fan(sim, e.x + dx, e.y + dy, aimAngle(sim, e.x + dx, e.y + dy), cnt(sim, 3), 0.4, sp(sim, 165), { col: C.scarlet, kind: BK.peg });
      }
      if (p && every(e, 't_r', dt, cd(sim, 2.2), 1)) ring(sim, e.x, e.y, cnt(sim, 14), sp(sim, 70), e.d.pt, { col: C.rain, kind: BK.drop, grav: 30 });
    },
    onStringCut(e, sim) { e.hp -= 2; e.flash = 0.4; for (const s of e.d.strs) s.t = 0; },
  }),
  monsoon: boss(154, 36, [[0, 0], [-50, -10], [50, -10]], {
    title: 'The Monsoon',
    init(e, sim) { init(e, sim, this); e.d.curtains = []; },
    update(e, sim, dt) {
      if (!enter(e, dt, 555)) return;
      const p = phaseStep(e, sim, dt, [0.75, 0.5, 0.25]);
      hover(e, 70, 10, 0.25, 0.5);
      sim.wind = p === 1 ? Math.sin(e.d.pt * 0.4) * 45 : 0;
      if (p === 0) {
        if (every(e, 't_c', dt, cd(sim, 1.9))) {
          const gap = 40 + sim.rng() * 280, n = cnt(sim, 14);
          for (let i = 0; i < n; i++) { const x = 10 + (i + 0.5) * (340 / n); if (Math.abs(x - gap) < 38) continue; fire(sim, x, e.y - 30, -Math.PI / 2, 20, { col: C.rain, kind: BK.drop, grav: sp(sim, 70) }); }
        }
        if (every(e, 't_r', dt, cd(sim, 2.1), 1)) ring(sim, e.x, e.y, cnt(sim, 16), sp(sim, 75), e.d.pt, { col: C.cyan });
      }
      if (p === 1) {
        if (every(e, 't_h', dt, cd(sim, 1.4))) { const n = cnt(sim, 7); for (let i = 0; i < n; i++) fire(sim, e.x, e.y, -Math.PI / 2 + (sim.rng() - 0.5) * 2, sp(sim, 150), { col: C.ice, kind: BK.hail, bounce: 2 }); }
        if (every(e, 't_b', dt, cd(sim, 2.2), 1.2)) { const a = aimAngle(sim, e.x, e.y); addBeam(sim, e.x, e.y, e.x + Math.cos(a) * 900, e.y + Math.sin(a) * 900, { tele: 1.0, life: 0.45, w: 10, col: C.gold, owner: e }); }
      }
      if (p === 2) {
        if (every(e, 't_sh', dt, cd(sim, 1.9))) fire(sim, e.x, e.y, -Math.PI / 2 + (sim.rng() - 0.5), sp(sim, 120), { col: C.gold, kind: BK.big, splitT: 1.2, splitN: cnt(sim, 12), splitS: sp(sim, 85), splitK: BK.spark });
        if (every(e, 't_w', dt, cd(sim, 1.5), 0.7)) { e.d.s = -(e.d.s || 1); const n = cnt(sim, 7); for (let i = 0; i < n; i++) fire(sim, e.x, e.y, -Math.PI / 2 + (i - (n - 1) / 2) * 0.3, sp(sim, 105), { col: C.cyan, turn: 0.8 * e.d.s }); }
      }
      if (p === 3) {
        if (every(e, 't_m', dt, cd(sim, 1.6))) { const n = cnt(sim, 3); for (let i = 0; i < n; i++) fire(sim, e.x, e.y, (i / n) * TAU + e.d.pt, sp(sim, 65), { col: C.aurora, kind: BK.mote, home: 1.0, life: 6 }); }
        if (every(e, 't_s', dt, cdD(sim, 0.13)) && rest(e, 3, 0.55)) { e.d.a = (e.d.a || 0) + 0.37; fire(sim, e.x, e.y, e.d.a, sp(sim, 95), { col: C.rain, kind: BK.drop }); fire(sim, e.x, e.y, -e.d.a, sp(sim, 95), { col: C.rose, kind: BK.drop }); }
      }
    },
  }),
};
