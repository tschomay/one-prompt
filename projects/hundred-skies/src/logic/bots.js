// Bots that play the real simulation. They are the difficulty oracle (scripts/verify-balance.mjs) and the
// e2e playthrough driver (their output is turned into a real touch drag).
// skilled: plans 0.45 s ahead every 3 steps, orbits the nearest target to tie loops, keeps a safety margin.
// human:   sloppy. Decides every 0.2–0.35 s, looks 0.3 s ahead, ±25° of noise, sometimes blunders.
// still / wander / dodge: controls. `dodge` dodges like the skilled bot but never loops.
import { W, H, KITE, DT } from './config.js';
import { tailLength, STRING_SHARP } from './sim.js';
import { makeRng } from './rng.js';

const TAU = Math.PI * 2;
const DIRS = 16;

export const PRESETS = {
  skilled: { every: 3, horizon: 0.75, samples: 10, noise: 0, blunder: 0, margin: 5, loop: true, lag: 0, dists: [14, 40, 90], times: [1, 2, 3, 4, 5, 6, 8, 10, 13, 16, 20, 25, 31, 38, 45] },
  human: { every: [5, 8], horizon: 0.55, samples: 8, noise: 0.25, blunder: 0.004, margin: 10, loop: true, lag: 0.08, miss: 0.04, dists: [20, 50, 90], times: [2, 4, 6, 9, 12, 16, 21, 27, 33] },
  dodge: { every: 3, horizon: 0.75, samples: 10, noise: 0, blunder: 0, margin: 5, loop: false, lag: 0, dists: [14, 40, 90], times: [1, 2, 3, 4, 5, 6, 8, 10, 13, 16, 20, 25, 31, 38, 45] },
};

export function makeBot(name, seed = 1) {
  if (name === 'still') return () => null;
  if (name === 'wander') {
    const rng = makeRng(seed * 31 + 5);
    let tx = W / 2, ty = 160, t = 0;
    return (sim) => {
      if (--t <= 0) { tx = 30 + rng() * 300; ty = 40 + rng() * 300; t = 30 + rng() * 60; }
      return { x: tx, y: ty };
    };
  }
  const P = PRESETS[name];
  if (!P) throw new Error('unknown bot ' + name);
  const rng = makeRng(seed * 977 + 13);
  let tx = 0, ty = 0, hold = true, wait = 0, orbit = 1;
  const queue = [];   // reaction delay: a decision takes effect `lag` seconds after it is made
  const lagSteps = Math.round((P.lag || 0) / DT);
  return (sim) => {
    if (--wait <= 0) {
      wait = Array.isArray(P.every) ? Math.round(P.every[0] + rng() * (P.every[1] - P.every[0])) : P.every;
      // where will the kite be when this decision lands? (the last plan still in flight carries it there)
      const k = sim.kite;
      let sx = k.x, sy = k.y;
      const pend = queue.length ? queue[queue.length - 1] : (hold ? null : { tx, ty, hold });
      if (lagSteps && pend && !pend.hold) {
        const dx = pend.tx - k.x, dy = pend.ty - k.y, dd = Math.hypot(dx, dy), mv = KITE.speed * lagSteps * DT;
        if (dd <= mv) { sx = pend.tx; sy = pend.ty; } else { sx += dx / dd * mv; sy += dy / dd * mv; }
      }
      const d = decide(sim, P, rng, orbit, sx, sy, lagSteps * DT);
      orbit = d.orbit;
      queue.push({ at: sim.frame + lagSteps, tx: sx + d.x * d.dist, ty: sy + d.y * d.dist, hold: d.dist === 0 });
    }
    while (queue.length && queue[0].at <= sim.frame) {
      const q = queue.shift();
      tx = q.tx; ty = q.ty; hold = q.hold;
      // a held thumb stays where the kite is (wind can't carry it off)
      if (hold) { tx = sim.kite.x; ty = sim.kite.y; }
    }
    if (hold) return sim.wind ? { x: tx, y: ty } : null;
    return { x: tx, y: ty };
  };
}

function pickTarget(sim) {
  const k = sim.kite;
  let best = null, bd = 1e9;
  // a kite with a live string can't be circled without crossing it: cut the line first
  const strung = new Set(sim.beams.filter((bm) => bm.kind === 'string' && bm.t >= bm.tele - 0.3 && bm.owner).map((bm) => bm.owner));
  for (const e of sim.enemies) {
    if (strung.has(e)) continue;
    if (!e.alive || e.untouchable || e.y > H - 20 || e.y < 30 || e.x < 10 || e.x > W - 10) continue;
    const pts = e.pts ? e.pts : [[0, 0]];
    for (const [dx, dy] of pts) {
      const x = e.x + dx, y = e.y + dy;
      let d = Math.hypot(x - k.x, y - k.y);
      if (!e.must) d += 80;
      if (e.boss) d -= 60;
      if (d < bd) { bd = d; best = { x, y, e }; }
    }
  }
  // strings are targets too: loop across a rival's line low down, far from its guns
  for (const bm of sim.beams) {
    if (bm.kind !== 'string' || bm.t < bm.tele || !bm.owner) continue;
    const q = 0.25;
    const x = bm.x1 + (bm.x2 - bm.x1) * (1 - q), y = bm.y1 + (bm.y2 - bm.y1) * (1 - q);
    if (y < 40) continue;
    const d = Math.hypot(x - k.x, y - k.y) - 40;
    if (d < bd) { bd = d; best = { x, y, e: bm.owner }; }
  }
  return best;
}

function decide(sim, P, rng, orbitDir, sx, sy, lagT = 0) {
  const k0 = sim.kite;
  const k = { x: sx ?? k0.x, y: sy ?? k0.y, hitR: k0.hitR };
  // goal point
  let gx = W / 2, gy = 150;
  if (P.loop) {
    const tg = pickTarget(sim);
    if (tg) {
      const L = tailLength(sim);
      const R = Math.max(30, Math.min(72, (L / TAU) * 0.72));
      const dx = k.x - tg.x, dy = k.y - tg.y;
      const dist = Math.hypot(dx, dy);
      if (dist > R * 2.2) { gx = tg.x - (tg.x - k.x) / dist * R; gy = tg.y - (tg.y - k.y) / dist * R; }
      else {
        const th = Math.atan2(dy, dx) + 1.1 * orbitDir;
        gx = tg.x + Math.cos(th) * R; gy = tg.y + Math.sin(th) * R;
      }
      gx = Math.min(W - 14, Math.max(14, gx)); gy = Math.min(H - 14, Math.max(14, gy));
    }
  } else {
    gx = W / 2 + Math.sin(sim.t * 0.3) * 100; gy = 140;
  }
  // nearby threats, with their real paths predicted (turn, acceleration, gravity, homing) at the sample times
  const b = sim.bullets;
  let ns = P.samples; const hz = P.horizon, lag = lagT;
  // dense early (the kite covers ~11 units a step), sparse late
  const times = P.times.filter((f) => f / 60 <= hz + 1e-6).map((f) => f / 60);
  void ns;
  ns = times.length;
  const reach = 260;
  const traj = [];   // per bullet: [rr, x0,y0, x1,y1, ...] at times
  for (let i = 0; i < b.n; i++) {
    const dx = b.x[i] - k.x, dy = b.y[i] - k.y;
    if (dx * dx + dy * dy > reach * reach) continue;
    if (P.miss && b.r[i] < 4.2 && rng() < P.miss) continue;   // the sloppy eye misses small things
    const tr = new Float32Array(1 + ns * 2 + ns);
    tr[0] = b.r[i] * 0.8 + k.hitR;
    for (let q = 0; q < ns; q++) tr[1 + ns * 2 + q] = b.age[i] + times[q] + lag < 0.2 ? 1 : 0;   // still unarmed
    let x = b.x[i], y = b.y[i], vx = b.vx[i], vy = b.vy[i], tt = 0, si = 0;
    const h = 1 / 30;
    const end = hz + lag;
    while (si < ns) {
      const target = times[si] + lag;
      while (tt + 1e-6 < target) {
        const st = Math.min(h, target - tt);
        if (b.turn[i]) { const c = Math.cos(b.turn[i] * st), s2 = Math.sin(b.turn[i] * st); const ox = vx; vx = ox * c - vy * s2; vy = ox * s2 + vy * c; }
        if (b.acc[i]) { const sp = Math.hypot(vx, vy) || 1e-6; const n2 = Math.max(10, Math.min(b.maxS[i], sp + b.acc[i] * st)); vx *= n2 / sp; vy *= n2 / sp; }
        if (b.grav[i]) vy -= b.grav[i] * st;
        if (b.home[i]) { const want = Math.atan2(k.y - y, k.x - x), cur = Math.atan2(vy, vx); let da = want - cur; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; const stp = Math.max(-b.home[i] * st, Math.min(b.home[i] * st, da)); const sp = Math.hypot(vx, vy); vx = Math.cos(cur + stp) * sp; vy = Math.sin(cur + stp) * sp; }
        x += vx * st; y += vy * st;
        if (b.bounce[i]) { if ((x < 4 && vx < 0) || (x > W - 4 && vx > 0)) vx = -vx; }
        tt += st;
      }
      tr[1 + si * 2] = x; tr[2 + si * 2] = y;
      si++;
    }
    void end;
    traj.push(tr);
  }
  const beams = sim.beams.filter((bm) => bm.t + hz >= bm.tele);
  const bodies = sim.enemies.filter((e) => e.alive && !e.harmless).map((e) => [e.x, e.y, e.mvx || 0, e.mvy || 0, e.r * 0.6 + k.hitR + 2]);
  const segs = [];
  for (const e of sim.enemies) if (e.alive && e.d.segs) for (const q of e.d.segs) segs.push([q[0], q[1], 10 + k.hitR + 2]);

  // candidates: fly toward a point (dir × dist) at full speed, then hold there
  let best = null, bestScore = -1e18;
  const cands = [[0, 0, 0]];
  for (let i = 0; i < DIRS; i++) { const a = (i / DIRS) * TAU; for (const dd of P.dists) cands.push([Math.cos(a), Math.sin(a), dd]); }
  const V = KITE.speed;
  for (const [cx, cy, dd] of cands) {
    let clear = 1e9;
    let tx = Math.min(W - KITE.margin, Math.max(KITE.margin, k.x + cx * dd));
    let ty = Math.min(H - KITE.margin, Math.max(KITE.margin, k.y + cy * dd));
    const D = Math.hypot(tx - k.x, ty - k.y);
    for (let si = 0; si < ns; si++) {
      const t = times[si];
      const f = D > 0 ? Math.min(1, (V * t) / D) : 1;
      const px = k.x + (tx - k.x) * f + (sim.wind || 0) * DT, py = k.y + (ty - k.y) * f;
      for (let j = 0; j < traj.length; j++) {
        const tr = traj[j];
        if (tr[1 + ns * 2 + si]) continue;
        const d = Math.hypot(tr[1 + si * 2] - px, tr[2 + si * 2] - py) - tr[0];
        if (d < clear) clear = d;
      }
      for (const bm of beams) {
        if (bm.t + t + lag < bm.tele - 0.05) continue;
        const x1 = bm.x1 + (bm.vx1 || 0) * t, y1 = bm.y1 + (bm.vy1 || 0) * t;
        let x2 = bm.x2 + (bm.vx2 || 0) * t, y2 = bm.y2 + (bm.vy2 || 0) * t;
        if (bm.kind === 'string') { const L = Math.hypot(x2 - x1, y2 - y1) || 1, f2 = Math.min(1, (STRING_SHARP + 15) / L); x2 = x1 + (x2 - x1) * f2; y2 = y1 + (y2 - y1) * f2; }
        const d = Math.sqrt(segD2(px, py, x1, y1, x2, y2)) - bm.w / 2 - k.hitR - 2;
        if (d < clear) clear = d;
      }
      for (const [ex, ey, evx, evy, rr] of bodies) {
        const d = Math.hypot(ex + evx * (t + lag) - px, ey + evy * (t + lag) - py) - rr;
        if (d < clear) clear = d;
      }
      for (const [sx, sy, rr] of segs) { const d = Math.hypot(sx - px, sy - py) - rr; if (d < clear) clear = d; }
    }
    // progress toward the goal over the next ~0.15 s
    const f = D > 0 ? Math.min(1, (V * 0.15) / D) : 1;
    const ex = k.x + (tx - k.x) * f, ey = k.y + (ty - k.y) * f;
    const goal = -Math.hypot(gx - ex, gy - ey) - 0.25 * Math.hypot(gx - tx, gy - ty);
    let safety;
    if (clear < 0) safety = -10000 + clear * 50;
    else if (clear < P.margin) safety = -400 + clear * 40;
    else safety = Math.min(clear, 30) * 3;
    const edge = (ty < 24 || ty > H - 24 ? -30 : 0);
    const score = safety + goal + edge;
    if (score > bestScore) { bestScore = score; best = [cx, cy, dd]; }
  }
  let [x, y, dist] = best;
  if (P.blunder && rng() < P.blunder) {
    const dx = gx - k.x, dy = gy - k.y, d = Math.hypot(dx, dy) || 1;
    x = dx / d; y = dy / d; dist = Math.min(d, 60);
  }
  if (P.noise && dist > 0) {
    const a = Math.atan2(y, x) + (rng() - 0.5) * P.noise;
    x = Math.cos(a); y = Math.sin(a);
  }
  // keep orbiting the same way, but flip if a wall is in the way
  let orbit = orbitDir;
  if (k.x < 30 || k.x > W - 30) orbit = rng() < 0.02 ? -orbit : orbit;
  return { x, y, dist, orbit };
}

function segD2(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1e-9;
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = x1 + dx * t - px, ey = y1 + dy * t - py;
  return ex * ex + ey * ey;
}

// Run one sky to the end with a bot. Returns the summary the balance scripts use.
export async function runSky(createSim, step, opts) {
  const sim = createSim(opts);
  const bot = makeBot(opts.bot, opts.seed);
  const maxT = opts.maxT ?? 400;
  while (!sim.done && sim.t < maxT) step(sim, bot(sim));
  return { won: sim.won, t: sim.t, hits: sim.hits, caught: sim.caught, loops: sim.loops, grazes: sim.grazes, hurtBy: sim.hurtBy };
}
export function runSkySync(createSim, step, opts) {
  const sim = createSim(opts);
  const bot = makeBot(opts.bot, opts.seed);
  const maxT = opts.maxT ?? 400;
  while (!sim.done && sim.t < maxT) step(sim, bot(sim));
  return { won: sim.won, t: sim.t, hits: sim.hits, caught: sim.caught, loops: sim.loops, grazes: sim.grazes, hurtBy: sim.hurtBy };
}
