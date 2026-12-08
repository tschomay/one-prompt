// Policies that play the sim. Used three ways:
//   1. scripts/verify-balance.mjs measures difficulty with them (skilled vs sloppy vs naive),
//   2. the e2e suite drives the *real page* with the same decisions, turned into touch drags,
//   3. unit tests use them as smoke players.
import { ARENA_R, ENEMY, DT, PLAYER } from './config.js';
import { makeRng, hashSeed } from './rng.js';
import { createSim, step, choose, kitOf, emptyKit } from './sim.js';

const COMFORT = { drifter: 3.0, glasshell: 3.0, swarmlet: 2.5, bloomer: 3.8, darter: 3.4, spitter: 2.2, urchin: 1.9, singer: 1.2, mama: 4.2 };
const PICK_ORDER = ['spread', 'rate', 'pulse', 'pierce', 'power', 'orbit', 'glow', 'swim', 'magnet'];

/** The vector a careful player would steer: away from danger, toward motes, still when it is safe to charge. */
export function kiterVector(sim) {
  const p = sim.p;
  let fx = 0, fy = 0, threat = 0, near = 0;
  for (const e of sim.enemies) {
    if (e.dead) continue;
    const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1e-3;
    const gap = dist - e.r - PLAYER.radius;
    const comfort = COMFORT[e.type] || 3;
    const calm = e.calm > 0;
    if (!calm && gap < 3.4) near++;
    if (gap < comfort * 1.7) {
      const x = Math.max(0, (comfort * 1.7 - gap) / (comfort * 1.7));
      const w = x * x * 5 * (calm ? 0.1 : 1) * (e.type === 'spitter' ? 0.5 : 1);
      fx += (dx / dist) * w; fy += (dy / dist) * w; threat += w;
    }
    if (e.type === 'darter' && (e.st === 1 || e.st === 2) && !calm) {
      const rx = p.x - e.x, ry = p.y - e.y, along = rx * e.dx + ry * e.dy;
      if (along > -1 && along < 8) {
        const perp = rx * -e.dy + ry * e.dx;
        if (Math.abs(perp) < 1.8) { const s = perp >= 0 ? 1 : -1; fx += -e.dy * s * 7; fy += e.dx * s * 7; threat += 4; }
      }
    }
  }
  for (const s of sim.shots) {
    const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
    if (d > 5.5) continue;
    const sp = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / sp, uy = s.vy / sp;
    const along = dx * ux + dy * uy;
    if (along < -0.2) continue;
    const perp = dx * -uy + dy * ux;
    if (Math.abs(perp) < 1.2) { const sg = perp >= 0 ? 1 : -1; fx += -uy * sg * 4; fy += ux * sg * 4; threat += 2; }
  }
  for (const w of sim.sweeps) {
    if (w.state > 2) continue;
    const nx = -Math.sin(w.a), ny = Math.cos(w.a);
    const sd = (p.x - w.x) * nx + (p.y - w.y) * ny;
    if (Math.abs(sd) < w.w / 2 + 1.0) { const sg = sd >= 0 ? 1 : -1; fx += nx * sg * 9; fy += ny * sg * 9; threat += 5; }
  }
  const dm = Math.hypot(p.x, p.y);
  if (dm > ARENA_R - 3.2) { const k = Math.pow((dm - (ARENA_R - 3.2)) / 3.2, 1.3) * 3.4; fx -= (p.x / dm) * k; fy -= (p.y / dm) * k; }
  // circle-strafe: rotate the escape a little so the bot orbits instead of running into walls
  if (threat > 0.2) { const rx = fx * 0.9 - fy * 0.32, ry = fy * 0.9 + fx * 0.32; fx = rx; fy = ry; }

  // goals
  let goalX = 0, goalY = 0, holding = false;
  const unlit = sim.embers.filter((e) => !e.lit);
  if (unlit.length) {
    let best = unlit[0], bd = 1e9; for (const e of unlit) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
    if (bd > 0.9) { goalX = (best.x - p.x) / bd; goalY = (best.y - p.y) / bd; fx += goalX * Math.min(2.4, 0.8 + bd * 0.25); fy += goalY * Math.min(2.4, 0.8 + bd * 0.25); }
    else if (threat < 1.6) holding = true;
  } else {
    let best = null, bd = 7;
    for (const m of sim.motes) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd && m.v > 0) { bd = d; best = m; } }
    if (best && threat < 1.8) { fx += ((best.x - p.x) / bd) * 1.3; fy += ((best.y - p.y) / bd) * 1.3; }
  }

  const st = sim.stats;
  if (st.pulseOn && !holding) {
    if (near >= 3 && p.charge > 0.3 && threat < 4) holding = true;
    else if (threat < 0.05 && !sim.motes.some((m) => Math.hypot(m.x - p.x, m.y - p.y) < 5) && p.charge < 1) holding = true;
  }
  if (holding) return { x: 0, y: 0 };
  const mag = Math.hypot(fx, fy);
  if (mag < 0.18) return { x: 0, y: 0 };
  const k = Math.min(1, mag) / mag;
  return { x: fx * k, y: fy * k };
}

export function pickBest(sim) {
  const offer = sim.offer || [];
  if (sim.p.pips < sim.stats.maxPips - 1 && offer.includes('glow')) return offer.indexOf('glow');
  for (const id of PICK_ORDER) { const i = offer.indexOf(id); if (i >= 0) return i; }
  return 0;
}

/** kind: 'kiter' (skilled) | 'human' (sloppy: slower, noisy, sometimes wrong) | 'still' | 'chase' | 'wander' */
export function createBot(kind, seed = 1) {
  const rng = makeRng(hashSeed(seed, 91));
  let hold = { x: 0, y: 0 }, nextAt = 0, wanderA = 0;
  return {
    kind,
    input(sim) {
      switch (kind) {
        case 'kiter': return kiterVector(sim);
        case 'human': {
          if (sim.tick >= nextAt) {
            nextAt = sim.tick + 7 + Math.floor(rng.next() * 6);
            const v = kiterVector(sim);
            if (rng.chance(0.13)) { // a blunder: drifts toward the nearest enemy
              let best = null, bd = 1e9; for (const e of sim.enemies) { const d = Math.hypot(e.x - sim.p.x, e.y - sim.p.y); if (d < bd) { bd = d; best = e; } }
              hold = best ? { x: (best.x - sim.p.x) / bd, y: (best.y - sim.p.y) / bd } : v;
            } else {
              const a = (rng.next() - 0.5) * 0.9, c = Math.cos(a), s = Math.sin(a);
              hold = { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
            }
          }
          return hold;
        }
        case 'chase': {
          let best = null, bd = 1e9; for (const e of sim.enemies) { const d = Math.hypot(e.x - sim.p.x, e.y - sim.p.y); if (d < bd) { bd = d; best = e; } }
          return best ? { x: (best.x - sim.p.x) / bd, y: (best.y - sim.p.y) / bd } : { x: 0, y: 0 };
        }
        case 'wander': {
          if (sim.tick >= nextAt) { nextAt = sim.tick + 20 + Math.floor(rng.next() * 30); wanderA = rng.next() * Math.PI * 2; hold = rng.chance(0.25) ? { x: 0, y: 0 } : { x: Math.cos(wanderA), y: Math.sin(wanderA) }; }
          return hold;
        }
        default: return { x: 0, y: 0 };
      }
    },
    pick(sim) {
      if (kind === 'kiter' || kind === 'human') return kind === 'kiter' ? pickBest(sim) : (rng.chance(0.55) ? pickBest(sim) : Math.floor(rng.next() * 3));
      return Math.floor(rng.next() * (sim.offer?.length || 1));
    },
  };
}

/** Play one depth to the end (or `maxT` seconds). Returns {result, t, kit, sim}. */
export function runDepth({ depth, kit = emptyKit(), bot, seed = 1, assist = 'off', help = 0, maxT = 400 }) {
  const sim = createSim({ depth, seed, kit, assist, help, record: false });
  while (!sim.result && sim.t < maxT) {
    if (sim.offer) { choose(sim, bot.pick(sim)); continue; }
    step(sim, bot.input(sim));
  }
  return { result: sim.result || 'timeout', t: sim.t, kit: kitOf(sim), sim };
}

/** Play depths 1..upTo in order; a death retries the depth from its starting kit (like the game). */
export function runDive({ botKind, seed = 1, assist = 'off', upTo = 12, maxTries = 4, firstOnly = false }) {
  const out = [];
  let kit = emptyKit();
  for (let d = 1; d <= upTo; d++) {
    let cleared = false, tries = 0, first = null, res = null;
    while (!cleared && tries < maxTries) {
      const bot = createBot(botKind, hashSeed(seed, d, tries));
      res = runDepth({ depth: d, kit, bot, seed: hashSeed(seed, d, tries, 3), assist, help: Math.max(0, tries - 1) });
      tries++;
      if (first === null) first = res.result;
      cleared = res.result === 'clear';
    }
    out.push({ depth: d, first, tries, t: res.t, pips: res.sim.p.pips, level: res.kit.level, by: res.sim.counters.by, kills: res.sim.counters.kills, hurts: res.sim.counters.hurts, pulses: res.sim.counters.pulses, picks: res.sim.counters.picks });
    if (cleared) kit = res.kit; else if (firstOnly) { /* keep going with the same kit so later depths are still measured */ }
  }
  return out;
}
