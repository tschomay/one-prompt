// Bots play rooms through the same step() the game uses (ADR 0001). They are the measured
// difficulty: a naive bot must lose often, a good bot must win, and a good bot with a 0.6 s reaction
// delay must still win (the reflex-free rule). See docs/design.md § Difficulty targets.
//
// The good bot reacts to telegraphs, the way a player reads them: a windup is already danger.

import { createRoomState, respawnState, step, snapshot, DT, hotPhase, cfg } from './sim.js';
import { T, cellCode, isWalkableCell } from './grid.js';

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const DIRS = [[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]];

function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz || 1e-9;
  const t = Math.min(1, Math.max(0, ((px - ax) * vx + (pz - az) * vz) / l2));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

// Re-issues a walk only when the goal moved or the route is old, so the path is not rebuilt every step.
function walkTo(view, memo, x, z) {
  const now = view.t;
  const stale = !memo.walk || now - memo.walk.t > 0.8 || dist(memo.walk.x, memo.walk.z, x, z) > 0.6;
  if (stale) {
    memo.walk = { t: now, x, z };
    return [{ type: 'walk', x, z }];
  }
  return [];
}

// The exit tile (or any kiln tile for the finale), as a world point.
function exitCell(view) {
  if (view.def.clear === 'kiln') {
    for (let z = 0; z < view.grid.h; z++) {
      for (let x = 0; x < view.grid.w; x++) {
        if (cellCode(view.grid, x, z) === T.KILN) return { x: x + 0.5, z: z + 0.5 };
      }
    }
    return null;
  }
  return view.grid.exit ? { x: view.grid.exit.x + 0.5, z: view.grid.exit.z + 0.5 } : null;
}

// Squishable now: slumps always; anything wet; Ash while she inspects (sim.squishable agrees).
function squishTargets(view) {
  const out = [];
  for (const e of view.enemies) {
    if (!e.alive || e.kind === 'rib' || e.kind === 'warden') continue;
    if (e.kind === 'slump' || e.wetT > 0 || (e.kind === 'ash' && e.state === 'inspect')) out.push(e);
  }
  return out;
}

function nearest(list, x, z) {
  let best = null;
  let bd = Infinity;
  for (const e of list) {
    const d = dist(e.x, e.z, x, z);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

// A throw is clear when every sampled point on it is walkable: a slip stops at the first wall.
function clearLine(grid, ax, az, bx, bz) {
  const n = Math.max(1, Math.ceil(dist(ax, az, bx, bz) / 0.2));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (!isWalkableCell(grid, Math.floor(ax + (bx - ax) * t), Math.floor(az + (bz - az) * t))) return false;
  }
  return true;
}

// The floor cell nearest to `from` from which a slip reaches the target: in sling range, clear line.
function throwSpot(view, e, from) {
  const C = view.cfg;
  const lo = C.slingMin + 0.4;
  const hi = C.slingMax - 0.4;
  const R = Math.ceil(hi) + 1;
  const cx = Math.floor(e.x);
  const cz = Math.floor(e.z);
  let best = null;
  let bd = Infinity;
  for (let z = cz - R; z <= cz + R; z++) {
    for (let x = cx - R; x <= cx + R; x++) {
      if (x < 0 || z < 0 || x >= view.grid.w || z >= view.grid.h || !isWalkableCell(view.grid, x, z)) continue;
      const px = x + 0.5;
      const pz = z + 0.5;
      const d = dist(px, pz, e.x, e.z);
      if (d < lo || d > hi) continue;
      const db = dist(px, pz, from.x, from.z);
      if (db >= bd || !clearLine(view.grid, px, pz, e.x, e.z)) continue;
      bd = db;
      best = { x: px, z: pz };
    }
  }
  return best;
}

// ---------- policies ----------
// A policy returns the commands for this step. It sees `view`, a snapshot delayed by the reaction
// time, and keeps its own `memo`. The naive policy never dodges and never slings.

export function naivePolicy(state, view, memo) {
  const cmds = [];
  const p = view.player;
  const near = nearest(squishTargets(view), p.x, p.z);
  if (near && dist(near.x, near.z, p.x, p.z) <= 1.6 && p.squishCD <= 0) {
    cmds.push({ type: 'attack', id: near.id });
    return cmds;
  }
  if (view.exitOpen) {
    const ex = exitCell(view);
    if (ex) return walkTo(view, memo, ex.x, ex.z);
  }
  if (near) {
    // re-issue the chase every half second: a boss may turn wet again after the last one wore off
    const stale = !memo.attack || memo.attack.id !== near.id || view.t - memo.attack.t > 0.5;
    if (stale) {
      memo.attack = { id: near.id, t: view.t };
      cmds.push({ type: 'attack', id: near.id });
    }
    return cmds;
  }
  // nothing squishable: walk toward the first dry thing (the naive bot never throws)
  const dry = view.enemies.find((e) => e.alive && (e.kind === 'bisque' || e.kind === 'dish' || e.kind === 'vase' || e.kind === 'ash'));
  if (dry) return walkTo(view, memo, dry.x, dry.z);
  return cmds;
}

// Danger at a point, from a (delayed) view. 0 is safe. Telegraphs count: a windup is a threat
// before anything moves, which is what makes the telegraph time a reaction window.
export function dangerAt(view, x, z, reach = 0.45) {
  const C = view.cfg;
  for (const l of view.lashes) {
    const coord = l.axis === 'z' ? z : x;
    if (Math.abs(coord - l.pos) < l.width / 2 + reach && l.t < l.warnT + l.activeT) return 1;
  }
  for (const j of view.jets) {
    if (dist(j.x, j.z, x, z) < 0.5 + reach && j.t < j.warnT + j.activeT) return 1;
  }
  for (const pr of view.projectiles) {
    const px = pr.x + pr.vx * 0.35;
    const pz = pr.z + pr.vz * 0.35;
    if (dist(pr.x, pr.z, x, z) < 0.6 || dist(px, pz, x, z) < 0.5) return 1;
  }
  for (const e of view.enemies) {
    if (!e.alive) continue;
    switch (e.kind) {
      case 'rib': {
        const ang = Math.atan2(z - e.z, x - e.x);
        let rel = ang - e.a0;
        while (rel < -Math.PI) rel += Math.PI * 2;
        while (rel > Math.PI) rel -= Math.PI * 2;
        const inArc = rel >= -0.15 && rel <= Math.PI / 2 + 0.15;
        if (e.state === 'windup' && inArc && dist(e.x, e.z, x, z) < C.ribLen + 0.3) return 1;
        if (e.state === 'sweep') {
          const bar = segDist(x, z, e.x, e.z, e.x + Math.cos(e.angle) * C.ribLen, e.z + Math.sin(e.angle) * C.ribLen);
          if (bar < C.ribHalfW + reach + 0.1) return 1;
        }
        break;
      }
      case 'dish': {
        if (e.state === 'charge' && segDist(x, z, e.x, e.z, e.x + e.vx * 0.9, e.z + e.vz * 0.9) < 0.6 + reach) return 1;
        if (e.state === 'windup' && segDist(x, z, e.x, e.z, e.x + e.aimX * 4, e.z + e.aimZ * 4) < 0.6 + reach) return 1;
        break;
      }
      case 'vase': {
        if (e.state === 'lean') {
          const dx = x - e.x;
          const dz = z - e.z;
          const l = Math.hypot(dx, dz);
          const dot = l > 0 ? (dx * e.aimX + dz * e.aimZ) / l : 1;
          if (l < 6 && dot > Math.cos(0.5)) return 1;
        }
        break;
      }
      case 'bisque': {
        if (e.state === 'charge' && segDist(x, z, e.x, e.z, e.x + e.vx * 0.5, e.z + e.vz * 0.5) < 0.5 + reach) return 1;
        if (e.state === 'windup' && dist(e.x, e.z, x, z) < 2.2) return 1;
        break;
      }
      case 'slump': {
        if (e.state === 'lunge' && segDist(x, z, e.x, e.z, e.x + e.vx * 0.35, e.z + e.vz * 0.35) < 0.5 + reach) return 1;
        if (e.state === 'windup' && dist(e.x, e.z, x, z) < 1.2) return 1;
        break;
      }
      default: break;
    }
    if (e.r > 0 && dist(e.x, e.z, x, z) < e.r + 0.45 + reach) return 1;
  }
  if (cellCode(view.grid, Math.floor(x), Math.floor(z)) === T.HOT) {
    const ph = hotPhase(Math.floor(x), Math.floor(z), view.t + 0.4, C);
    if (ph === 'hot' || ph === 'warm') return 1;
  }
  return 0;
}

export function goodPolicy(state, view, memo) {
  const cmds = [];
  const p = view.player;
  const C = view.cfg;
  // 1) dodge when the place we stand, or will be standing, is in danger
  const here = dangerAt(view, p.x, p.z);
  const ahead = dangerAt(view, p.x + (memo.vx ?? 0) * 0.3, p.z + (memo.vz ?? 0) * 0.3);
  if ((here > 0 || ahead > 0) && p.dodgeCD <= 0 && p.dodgeT <= 0 && p.knockT <= 0) {
    const goal = memo.goal ?? { x: p.x, z: p.z };
    let best = null;
    let bestScore = Infinity;
    for (const [dx, dz] of DIRS) {
      const tx = p.x + dx * 2.0;
      const tz = p.z + dz * 2.0;
      const score = dangerAt(view, tx, tz) * 10 + dist(tx, tz, goal.x, goal.z) * 0.1;
      if (score < bestScore) {
        bestScore = score;
        best = { dx, dz };
      }
    }
    if (best) {
      cmds.push({ type: 'dodge', dx: best.dx, dz: best.dz });
      return cmds;
    }
  }
  // 2) squish a squishable target in reach
  const targets = squishTargets(view);
  const near = nearest(targets, p.x, p.z);
  if (near) {
    const reach = C.squishRange + (near.boss ? C.bossSquishBonus : 0);
    if (dist(near.x, near.z, p.x, p.z) <= reach && p.squishCD <= 0) {
      cmds.push({ type: 'attack', id: near.id });
      return cmds;
    }
  }
  // 3) sling slip at a dry target in throwing range
  const dry = view.enemies.filter((e) => e.alive && (e.kind === 'bisque' || e.kind === 'dish' || e.kind === 'vase' || e.kind === 'ash') && !(e.wetT > 0) && !(e.kind === 'ash' && e.state === 'inspect'));
  const slingable = dry.filter((e) => {
    const d = dist(e.x, e.z, p.x, p.z);
    return d >= C.slingMin + 0.2 && d <= C.slingMax - 0.1 && clearLine(view.grid, p.x, p.z, e.x, e.z);
  });
  if (p.slip >= 1 && slingable.length > 0 && (memo.slingCool ?? 0) <= 0) {
    const e = slingable[0];
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const d = Math.hypot(dx, dz);
    const power = (d - C.slingMin) / (C.slingMax - C.slingMin);
    memo.slingCool = 0.9;
    cmds.push({ type: 'sling', dx: dx / d, dz: dz / d, power: Math.min(1, Math.max(0, power)) });
    return cmds;
  }
  // 4) move on: the exit when it is open, otherwise the nearest soft thing, otherwise a bucket or a throwing spot
  if (view.exitOpen) {
    const ex = exitCell(view);
    if (ex) {
      memo.goal = ex;
      return walkTo(view, memo, ex.x, ex.z);
    }
  }
  if (targets.length > 0) {
    memo.goal = { x: near.x, z: near.z };
    if (p.squishCD <= 0) cmds.push({ type: 'attack', id: near.id });
    return cmds;
  }
  if (p.slip < 1 && view.buckets.length > 0) {
    const b = nearest(view.buckets, p.x, p.z);
    memo.goal = b;
    return walkTo(view, memo, b.x, b.z);
  }
  if (dry.length > 0) {
    // walk to a floor cell with a clear throw at the nearest dry target; re-plan every 0.8 s or when it moves
    const e = nearest(dry, p.x, p.z);
    memo.goal = { x: e.x, z: e.z };
    let spot = memo.spot;
    if (!spot || view.t - spot.t > 0.8 || dist(spot.tx, spot.tz, e.x, e.z) > 0.6) {
      const found = throwSpot(view, e, p) ?? { x: e.x, z: e.z };
      spot = { t: view.t, tx: e.x, tz: e.z, x: Math.floor(found.x) + 0.5, z: Math.floor(found.z) + 0.5 };
      memo.spot = spot;
    }
    return walkTo(view, memo, spot.x, spot.z);
  }
  return cmds;
}

// ---------- the runner ----------

// Plays one room with a policy until it is won, the lives run out, or the time runs out.
// A room is lost after maxLives cracks. A crack respawns at the last checkpoint.
export function runRoom(def, policy, opts = {}) {
  const seed = opts.seed ?? 1;
  const assist = !!opts.assist;
  const reaction = opts.reaction ?? 0;
  const maxLives = opts.maxLives ?? 3;
  const maxTime = opts.maxTime ?? 240;
  const delaySteps = Math.round(reaction / DT);
  let state = createRoomState(def, { assist, seed });
  const memo = {};
  const queue = [];
  let deaths = 0;
  const log = opts.log ? [] : null;
  const maxSteps = Math.round(maxTime / DT);
  for (let i = 0; i < maxSteps; i++) {
    const snap = snapshot(state);
    snap.cfg = cfg(assist);
    snap.grid = state.grid;
    snap.def = state.def;
    snap.buckets = state.grid.buckets.map((b) => ({ x: b.x + 0.5, z: b.z + 0.5 }));
    queue.push(snap);
    if (queue.length > delaySteps + 1) queue.shift();
    const view = queue[0];
    const cmds = policy(state, view, memo);
    if (log && cmds.length) log.push({ step: state.step, cmds });
    step(state, cmds);
    memo.vx = state.player.vx;
    memo.vz = state.player.vz;
    memo.slingCool = Math.max(0, (memo.slingCool ?? 0) - DT);
    if (state.status === 'won') {
      return { won: true, deaths, time: state.t, hits: state.hits, kills: state.kills, log, id: def.id };
    }
    if (state.status === 'dead') {
      deaths += 1;
      if (deaths >= maxLives) return { won: false, reason: 'lives', deaths, time: state.t, hits: state.hits, kills: state.kills, log, id: def.id };
      state = respawnState(state);
      queue.length = 0;
      memo.walk = null;
      memo.attack = null;
      memo.goal = null;
    }
  }
  return { won: false, reason: 'time', deaths, time: state.t, hits: state.hits, kills: state.kills, log, id: def.id };
}
