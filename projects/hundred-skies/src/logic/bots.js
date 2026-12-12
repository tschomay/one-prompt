// Bots that play the real simulation. They are the difficulty oracle (scripts/verify-balance.mjs) and the
// e2e playthrough driver (their output is turned into a real touch drag).
// skilled: plans 0.75 s ahead every 3 steps, sits below its target, gathers cogs, holds still to vent steam when
//          a crowd of bullets is close, and picks fittings by a fixed priority (the same list as "Surprise me").
// human:   sloppy. Decides every 5–8 steps with 80 ms lag, ±25° of noise, misses small bullets, sometimes blunders,
//          never vents on purpose, picks half its fittings at random.
// still / wander: controls (they still shoot: the guns are automatic).
import { W, H, SHIP, DT, UPGRADES, STEAM } from './config.js';
import { STRING_SHARP, canShoot, choose, kitOf } from './sim.js';
import { makeRng } from './rng.js';

const TAU = Math.PI * 2;
const DIRS = 16;

export const PRESETS = {
  skilled: { every: 3, horizon: 0.75, samples: 10, noise: 0, blunder: 0, margin: 5, lag: 0, burst: true, loot: 1, dists: [14, 40, 90], times: [1, 2, 3, 4, 5, 6, 8, 10, 13, 16, 20, 25, 31, 38, 45] },
  human: { every: [5, 8], horizon: 0.55, samples: 8, noise: 0.25, blunder: 0.004, margin: 10, lag: 0.08, miss: 0.04, burst: false, loot: 0.6, dists: [20, 50, 90], times: [2, 4, 6, 9, 12, 16, 21, 27, 33] },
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
    // the ending: fly up beside the mooring mast and hold still until the whistle
    const moor = sim.enemies.find((e) => e.alive && e.ending);
    if (moor) {
      const gx = moor.x, gy = moor.y - 34;
      return moor.d.up && Math.hypot(sim.ship.x - gx, sim.ship.y - gy) < 24 ? null : { x: gx, y: gy };
    }
    if (--wait <= 0) {
      wait = Array.isArray(P.every) ? Math.round(P.every[0] + rng() * (P.every[1] - P.every[0])) : P.every;
      // where will the Kettle be when this decision lands? (the last plan still in flight carries it there)
      const k = sim.ship;
      let sx = k.x, sy = k.y;
      const pend = queue.length ? queue[queue.length - 1] : (hold ? null : { tx, ty, hold });
      if (lagSteps && pend && !pend.hold) {
        const dx = pend.tx - k.x, dy = pend.ty - k.y, dd = Math.hypot(dx, dy), mv = SHIP.speed * lagSteps * DT;
        if (dd <= mv) { sx = pend.tx; sy = pend.ty; } else { sx += dx / dd * mv; sy += dy / dd * mv; }
      }
      const d = decide(sim, P, rng, orbit, sx, sy, lagSteps * DT);
      orbit = d.orbit;
      queue.push({ at: sim.frame + lagSteps, tx: sx + d.x * d.dist, ty: sy + d.y * d.dist, hold: d.dist === 0 });
    }
    while (queue.length && queue[0].at <= sim.frame) {
      const q = queue.shift();
      tx = q.tx; ty = q.ty; hold = q.hold;
      // a held thumb stays where the Kettle is (wind can't carry it off)
      if (hold) { tx = sim.ship.x; ty = sim.ship.y; }
    }
    if (hold) return sim.wind ? { x: tx, y: ty } : null;
    return { x: tx, y: ty };
  };
}

// The thing to sit under: a boss first, then the nearest machine that holds the wave open.
function pickTarget(sim) {
  const k = sim.ship;
  let best = null, bd = 1e9;
  for (const e of sim.enemies) {
    if (!canShoot(e) || e.y > H + 10 || e.y < 20 || e.x < 0 || e.x > W) continue;
    let d = Math.hypot(e.x - k.x, e.y - k.y);
    if (!e.must) d += 80;
    if (e.boss) d -= 200;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function nearLoot(sim, R) {
  const k = sim.ship;
  let best = null, bd = R;
  for (const m of sim.loot) { const d = Math.hypot(m.x - k.x, m.y - k.y); if (d < bd && m.y > 30) { bd = d; best = m; } }
  return best;
}

function decide(sim, P, rng, orbitDir, sx, sy, lagT = 0) {
  const k0 = sim.ship;
  const k = { x: sx ?? k0.x, y: sy ?? k0.y, hitR: k0.hitR };
  // goal point
  // goal: below the target, a comfortable distance off; detour for cogs nearby
  let gx = W / 2, gy = 140;
  const tg = pickTarget(sim);
  if (tg) { gx = tg.x + orbitDir * 20; gy = Math.min(300, Math.max(70, tg.y - 240)); }
  const cog = nearLoot(sim, 130 * P.loot);
  if (cog) { gx = cog.x; gy = Math.max(40, cog.y); }
  gx = Math.min(W - 20, Math.max(20, gx)); gy = Math.min(H - 20, Math.max(20, gy));
  // vent steam when a crowd of bullets is within the burst (the skilled bot only)
  let ventWish = 0;
  if (P.burst && !(k0.stoke > 0)) {   // a cold boiler (just vented) must be stoked by flying first
    const R = sim.stats.radius, b0 = sim.bullets; let n = 0;
    for (let i = 0; i < b0.n; i++) if ((b0.x[i] - k.x) ** 2 + (b0.y[i] - k.y) ** 2 < R * R) n++;
    if (n >= 6 || k0.charge > 0.5) ventWish = 1;
  }
  // nearby threats, with their real paths predicted (turn, acceleration, gravity, homing) at the sample times
  const b = sim.bullets;
  let ns = P.samples; const hz = P.horizon, lag = lagT;
  // dense early (the Kettle covers ~11 units a step), sparse late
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
  const V = SHIP.speed;
  for (const [cx, cy, dd] of cands) {
    let clear = 1e9;
    let tx = Math.min(W - SHIP.margin, Math.max(SHIP.margin, k.x + cx * dd));
    let ty = Math.min(H - SHIP.margin, Math.max(SHIP.margin, k.y + cy * dd));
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
    const vent = dd === 0 && clear > 14 ? 70 * ventWish : 0;
    const score = safety + goal + edge + vent;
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

// Fittings: the skilled bot (and "Surprise me") take them in this order; the sloppy bot takes a random card half
// the time.
export const PICK_ORDER = ['barrels', 'gears', 'shot', 'plate', 'cogs', 'boiler', 'drill', 'gears', 'lode'];
export function bestPick(sim) {
  const off = sim.offer || [];
  if (sim.ship.hearts < sim.ship.maxHearts - 1 && off.includes('plate')) return off.indexOf('plate');
  for (const id of PICK_ORDER) { const i = off.indexOf(id); if (i >= 0) return i; }
  return 0;
}
export function makePicker(name, seed = 1) {
  const rng = makeRng(seed * 131 + 7);
  if (name === 'skilled') return (sim) => bestPick(sim);
  if (name === 'human' || name === 'kind') return (sim) => (rng() < 0.5 ? Math.floor(rng() * sim.offer.length) : bestPick(sim));
  return () => 0;
}

// Run one sky to the end with a bot (offers answered by its picker). Returns the summary the balance scripts use.
export function runSkySync(createSim, step, opts) {
  const sim = createSim(opts);
  const bot = makeBot(opts.bot, opts.seed);
  const pick = makePicker(opts.picker || opts.bot, opts.seed);
  const maxT = opts.maxT ?? 400;
  while (!sim.done && sim.t < maxT) {
    if (sim.offer) { choose(sim, pick(sim)); continue; }
    step(sim, bot(sim));
  }
  return { won: sim.won, t: sim.t, hits: sim.hits, kills: sim.kills, escaped: sim.escaped, level: sim.level, picks: sim.picks, bursts: sim.bursts, hurtBy: sim.hurtBy, kit: kitOf(sim), sim };
}
export const runSky = async (createSim, step, opts) => runSkySync(createSim, step, opts);

// Fly a whole act as a player would: each sky starts from the kit the last cleared sky ended with; a lost sky is
// retried from the same kit (up to `tries`). Returns, per sky, whether the first try was won and the tries used.
export function runActSync(createSim, step, opts) {
  const { act, seed = 1, bot = 'human', assist = 'off', tries = 6, from = 1, kit: kit0 = null, hp = {}, maxT } = opts;
  let kit = kit0 || { build: {}, level: 0, xp: 0, free: act };
  const out = [];
  for (let slot = from; slot <= 10; slot++) {
    const id = act * 10 + slot;
    let first = null, n = 0, r = null;
    const kitIn = { ...kit, build: { ...kit.build } };
    while (n < tries) {
      n++;
      r = runSkySync(createSim, step, { stageId: id, seed: seed * 1009 + id * 17 + n * 7919, bot: bot === 'kind' ? 'human' : bot, picker: bot, assist: bot === 'kind' ? 'kind' : assist, kit: kitIn, hpMult: hp[id], maxT });
      if (first === null) first = r.won;
      if (r.won) break;
    }
    out.push({ id, first, tries: n, won: r.won, t: r.t, hits: r.hits, hurtBy: r.hurtBy, kitIn });
    if (!r.won) break;
    kit = r.kit;
  }
  return out;
}
