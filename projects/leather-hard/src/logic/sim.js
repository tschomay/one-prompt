// Leather Hard — the rules. Pure data in, pure data out: no DOM, no three.js, no wall-clock time.
// The game, the bots, the balance script and the unit tests all call createRoomState() and step().
// See docs/design.md (the numbers) and docs/adr/0001 (why this module is pure).

import { makeRng, hashSeed } from './rng.js';
import { parseMap, T, findPath, nearestWalkable, cellCode } from './grid.js';
import { ROOMS } from './rooms.js';

export const DT = 1 / 60;

export const BASE = Object.freeze({
  playerR: 0.32,
  walkSpeed: 3.2,
  accel: 12,
  glazeAccel: 1.2,
  wheelSpeed: 1.6,
  wheelPeriod: 3.0,
  dodgeDist: 2.6,
  dodgeT: 0.28,
  dodgeCD: 0.7,
  iframesDodge: 0.4,
  iframesHit: 1.0,
  knockDist: 1.2,
  knockT: 0.25,
  lumps: 3,
  squishRange: 1.45,
  squishCD: 0.35,
  bossSquishBonus: 0.3,
  slipMax: 3,
  slipRegen: 5.0,
  slingMin: 1.8,
  slingMax: 4.5,
  slingSpeed: 8.5,
  autoAimCone: 60,
  splashR: 1.0,
  wetT: 3.0,
  bucketCD: 0.8,
  bucketR: 0.55,
  exitR: 0.45,
  autoWetEvery: 0,
  autoWetT: 3.0,
  // slumps
  slumpR: 0.34, slumpSpeed: 0.9, slumpSight: 2.6, slumpWindup: 1.0,
  slumpLungeT: 0.35, slumpLungeSpeed: 3.2, slumpRecover: 0.6,
  // bisque
  bisqueR: 0.36, bisqueSpeed: 1.1, bisqueSight: 3.0, bisqueWindup: 1.0,
  bisqueChargeT: 0.8, bisqueChargeSpeed: 3.2, bisqueRest: 0.8,
  // ribs
  ribPeriod: 3.6, ribWindup: 1.1, ribSweepT: 0.5, ribLen: 2.4, ribHalfW: 0.2,
  // Dame Dish
  dishR: 0.55, dishHp: 3, dishCircleR: 2.6, dishOmega: 0.55, dishCircleT: 4.0,
  dishWindup: 1.2, dishChargeSpeed: 4.8, dishChargeT: 0.9, dishDizzy: 1.6,
  // Vera Vase
  vaseR: 0.5, vaseHp: 4, vaseLean: 1.5, vaseShardSpeed: 6.5, vaseShardLife: 2.2,
  vaseWobble: 2.0, vaseVolleysPerRelocate: 2,
  // Inspector Ash
  ashR: 0.5, ashHp: 6, ashSpeed: 1.4, ashMoveT: 2.0, ashWindup: 1.2, ashInspect: 1.8,
  ashLashActive: 0.5, ashLashW: 1.1, puddleLife: 6.0, puddleR: 0.5, puddleEvery: 0.8,
  // Kiln Warden
  wardenEvery: 2.2, wardenWarn: 1.0, wardenJetT: 0.5, wardenSafe: 1.2, wardenMax: 4,
  bossFlinch: 0.8,
  hotCycle: 6.0, hotWarmAt: 2.5, hotHotAt: 3.5, hotCoolAt: 5.0,
  hotCost: 6,
});

// Damp cloth (assist). It changes numbers, never the rooms. See design.md § Assist.
export const ASSIST = Object.freeze({
  lumps: 5,
  iframesHit: 1.2,
  iframesDodge: 0.6,
  dodgeCD: 0.5,
  slipRegen: 3.5,
  wetT: 4.0,
  autoAim: true,
  autoWetEvery: 7.0,
  autoWetT: 3.0,
  // telegraphs are 1.5 times longer, and never under 1.0 s
  slumpWindup: 1.5,
  bisqueWindup: 1.5,
  ribWindup: 1.65,
  dishWindup: 1.5,
  vaseLean: 1.8,
  ashWindup: 1.8,
  wardenWarn: 1.5,
});

const cache = new Map();
export function cfg(assist) {
  const key = assist ? 'assist' : 'normal';
  if (!cache.has(key)) cache.set(key, Object.freeze(assist ? { ...BASE, ...ASSIST } : { ...BASE }));
  return cache.get(key);
}

// The hot-shelf cycle. Each tile is offset so the shelf does not pulse in unison.
export function hotPhase(x, z, t, C = BASE) {
  const off = ((x * 5 + z * 3) % 6);
  const local = (t + off) % C.hotCycle;
  if (local < C.hotWarmAt) return 'cool';
  if (local < C.hotHotAt) return 'warm';
  if (local < C.hotCoolAt) return 'hot';
  return 'cooling';
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

function norm(x, z) {
  const l = Math.hypot(x, z);
  if (l < 1e-9) return { x: 0, z: 1 };
  return { x: x / l, z: z / l };
}

// ---------- collision ----------

function circleBlocked(grid, x, z, r) {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const z0 = Math.floor(z - r);
  const z1 = Math.floor(z + r);
  for (let cz = z0; cz <= z1; cz++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (cellCode(grid, cx, cz) !== T.SOLID) continue;
      const px = clamp(x, cx, cx + 1);
      const pz = clamp(z, cz, cz + 1);
      if ((px - x) * (px - x) + (pz - z) * (pz - z) < r * r) return true;
    }
  }
  return false;
}

// Moves a circle along x, then z, sliding along walls. Returns the distance actually moved.
function moveCircle(grid, e, dx, dz) {
  const x0 = e.x;
  const z0 = e.z;
  const nx = e.x + dx;
  if (!circleBlocked(grid, nx, e.z, e.r)) e.x = nx;
  const nz = e.z + dz;
  if (!circleBlocked(grid, e.x, nz, e.r)) e.z = nz;
  return dist(x0, z0, e.x, e.z);
}

// ---------- room construction ----------

function makeEnemy(state, sp, id, ribFacing) {
  const C = state.C;
  const rng = state.rng;
  const base = { id, letter: sp.letter, x: sp.x + 0.5, z: sp.z + 0.5, vx: 0, vz: 0, alive: true, wetT: 0, must: true, boss: false, flinch: 0 };
  switch (sp.letter) {
    case 'o':
      return { ...base, kind: 'slump', r: C.slumpR, state: 'wander', timer: rng.range(0.4, 1.6), tx: base.x, tz: base.z, cd: 0 };
    case 'd':
      return { ...base, kind: 'bisque', r: C.bisqueR, state: 'patrol', timer: rng.range(0.5, 2.0), homeX: base.x, homeZ: base.z, tx: base.x, tz: base.z, cd: 0 };
    case 'r': {
      const a0 = ribFacing === 'z' ? Math.PI / 2 : 0;
      const phase = (id * 1.3) % C.ribPeriod;
      return { ...base, kind: 'rib', r: 0, must: false, state: 'rest', timer: C.ribPeriod - phase, a0, angle: a0, sweepP: 0 };
    }
    case 'D':
      return { ...base, kind: 'dish', boss: true, r: C.dishR, hp: C.dishHp, maxHp: C.dishHp, state: 'circle', timer: C.dishCircleT, angle: Math.atan2(base.z - state.grid.h / 2, base.x - state.grid.w / 2), aimX: 0, aimZ: 1 };
    case 'V':
      return { ...base, kind: 'vase', boss: true, r: C.vaseR, hp: C.vaseHp, maxHp: C.vaseHp, state: 'lean', timer: C.vaseLean, aimX: 0, aimZ: 1, volleys: 0 };
    case 'A':
      return { ...base, kind: 'ash', boss: true, r: C.ashR, hp: C.ashHp, maxHp: C.ashHp, state: 'move', timer: C.ashMoveT, tx: base.x, tz: base.z, puddleT: 0, lashCount: 0 };
    case 'W':
      return { ...base, kind: 'warden', must: false, r: 0, state: 'idle', timer: C.wardenEvery, hp: 0 };
    default:
      throw new Error(`unknown spawn ${sp.letter}`);
  }
}

// Builds a room. With a checkpoint, the player starts there and the enemies dead at that
// checkpoint stay dead.
export function createRoomState(def, opts = {}) {
  const assist = !!opts.assist;
  const C = cfg(assist);
  const seed = (opts.seed ?? 1) >>> 0;
  const deaths = opts.deaths ?? 0;
  const grid = parseMap(def.map);
  const rng = makeRng(hashSeed(def.id, seed, deaths));
  const checkpoint = opts.checkpoint ?? null;
  const start = checkpoint ? { x: checkpoint.x, z: checkpoint.z } : grid.start ?? grid.floors[0];

  const state = {
    def, grid, C, assist, seed, deaths, rng,
    t: 0, step: 0, status: 'play', events: [], marks: [],
    checkpoint,
    lumpsAtStart: C.lumps,
    player: {
      x: start.x + 0.5, z: start.z + 0.5, vx: 0, vz: 0, r: C.playerR, lumps: C.lumps, slip: C.slipMax,
      slipRegenT: 0, iframes: 0, knockT: 0, knockVX: 0, knockVZ: 0, dodgeT: 0, dodgeVX: 0, dodgeVZ: 0,
      dodgeCD: 0, squishCD: 0, bucketCD: 0, path: [], target: null, repathT: 0, facingX: 0, facingZ: 1,
      stuckT: 0, onGlaze: false, onWheel: false, lastCheck: null, cellCode: T.FLOOR,
    },
    enemies: [],
    projectiles: [],
    lashes: [],
    jets: [],
    puddles: [],
    exitOpen: def.clear === 'run' || def.clear === 'kiln',
    autoWetT: 0,
    jetT: C.wardenEvery,
    kills: 0,
    hits: 0,
  };

  let id = 1;
  for (const sp of grid.spawns) {
    const rib = def.ribs?.find((r) => r.x === sp.x && r.z === sp.z);
    const e = makeEnemy(state, sp, id++, rib?.facing ?? 'x');
    if (checkpoint) {
      if (checkpoint.dead.includes(e.id)) e.alive = false;
      if (e.boss && checkpoint.bossHp && checkpoint.bossHp[e.id] !== undefined) e.hp = checkpoint.bossHp[e.id];
    }
    state.enemies.push(e);
  }
  updateExit(state);
  return state;
}

// The room's exit opens when its clear condition holds, and stays open.
function updateExit(state) {
  if (state.exitOpen) return;
  const { def } = state;
  if (def.clear === 'clear') {
    state.exitOpen = state.enemies.every((e) => !e.must || !e.alive);
  } else if (def.clear === 'boss') {
    state.exitOpen = state.enemies.every((e) => !e.boss || !e.alive);
  }
}

// Respawn after a crack: same room, from the last checkpoint, with one more death on the count.
export function respawnState(state) {
  const checkpoint = state.checkpoint;
  return createRoomState(state.def, { assist: state.assist, seed: state.seed, deaths: state.deaths + 1, checkpoint });
}

// Snapshot of the progress a checkpoint must keep: which enemies are dead, and boss HP.
function takeCheckpoint(state, x, z) {
  const dead = state.enemies.filter((e) => !e.alive).map((e) => e.id);
  const bossHp = {};
  for (const e of state.enemies) if (e.boss) bossHp[e.id] = e.hp;
  return { x, z, dead, bossHp };
}

// ---------- events ----------

function emit(state, ev) {
  state.events.push(ev);
}

export function drainEvents(state) {
  const ev = state.events;
  state.events = [];
  return ev;
}

// ---------- queries used by the rules and the bots ----------

// Slumps are always soft. Everything else is squishable only while wet, except Ash, who is also
// squishable while she inspects (she stands still in her own glaze for a moment each cycle).
export function squishable(state, e) {
  if (!e.alive || e.kind === 'rib' || e.kind === 'warden') return false;
  if (e.kind === 'slump') return true;
  if (e.kind === 'ash') return e.wetT > 0 || e.state === 'inspect';
  return e.wetT > 0;
}

export function inPuddle(state, x, z, reach = 0.5) {
  for (const p of state.puddles) if (dist(p.x, p.z, x, z) < reach) return true;
  return false;
}

function onGlazeAt(state, x, z) {
  if (cellCode(state.grid, Math.floor(x), Math.floor(z)) === T.GLAZE) return true;
  return inPuddle(state, x, z, 0.35);
}

// The thing the tap points at. Tap priority (design.md § Controls): an enemy inside 0.9 tiles of
// the ground point wins; otherwise the point is walked to.
export function enemyNear(state, x, z, reach = 0.9) {
  let best = null;
  let bestD = reach;
  for (const e of state.enemies) {
    if (!e.alive || e.kind === 'rib' || e.kind === 'warden') continue;
    const d = dist(e.x, e.z, x, z);
    if (d <= bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}

// ---------- commands ----------

// A command is one of:
//  { type: 'walk', x, z }            tap on the ground (snaps to a walkable tile within 0.4)
//  { type: 'attack', id }            tap on an enemy (walks over, squishes when in range)
//  { type: 'dodge', dx, dz }         quick swipe, world direction
//  { type: 'sling', dx, dz, power }  pull-back release; power in [0, 1]
function applyCommand(state, cmd) {
  const p = state.player;
  if (state.status !== 'play') return;
  switch (cmd.type) {
    case 'walk': {
      const snap = nearestWalkable(state.grid, cmd.x, cmd.z, 0.4);
      if (!snap) return;
      const path = findPath(state.grid, Math.floor(p.x), Math.floor(p.z), snap.x, snap.z, hotCostFn(state));
      p.target = null;
      p.path = path ? path.map((c) => ({ x: c.x + 0.5, z: c.z + 0.5 })) : [];
      return;
    }
    case 'attack': {
      const e = state.enemies.find((en) => en.id === cmd.id);
      if (!e || !e.alive || !squishable(state, e)) return;
      if (dist(p.x, p.z, e.x, e.z) <= squishRangeFor(state, e) && p.squishCD <= 0) {
        squish(state, e);
      } else {
        p.target = e.id;
        p.repathT = 0;
      }
      return;
    }
    case 'dodge': {
      if (p.dodgeCD > 0 || p.dodgeT > 0 || p.knockT > 0) return;
      const d = norm(cmd.dx, cmd.dz);
      p.dodgeT = state.C.dodgeT;
      p.dodgeVX = (d.x * state.C.dodgeDist) / state.C.dodgeT;
      p.dodgeVZ = (d.z * state.C.dodgeDist) / state.C.dodgeT;
      p.dodgeCD = state.C.dodgeCD;
      p.iframes = Math.max(p.iframes, state.C.iframesDodge);
      p.path = [];
      p.target = null;
      emit(state, { type: 'dodge', x: p.x, z: p.z, dx: d.x, dz: d.z });
      return;
    }
    case 'sling': {
      if (p.slip < 1) {
        emit(state, { type: 'dry', x: p.x, z: p.z });
        return;
      }
      let d = norm(cmd.dx, cmd.dz);
      const power = clamp(cmd.power ?? 0.5, 0, 1);
      let range = state.C.slingMin + (state.C.slingMax - state.C.slingMin) * power;
      if (state.C.autoAim) {
        const aimed = autoAimTarget(state, d);
        if (aimed) {
          d = norm(aimed.x - p.x, aimed.z - p.z);
          range = clamp(dist(p.x, p.z, aimed.x, aimed.z), state.C.slingMin, state.C.slingMax);
        }
      }
      p.slip -= 1;
      state.projectiles.push({
        kind: 'slip', x: p.x + d.x * p.r, z: p.z + d.z * p.r,
        vx: d.x * state.C.slingSpeed, vz: d.z * state.C.slingSpeed,
        traveled: 0, range, life: 4,
      });
      emit(state, { type: 'sling', x: p.x, z: p.z, dx: d.x, dz: d.z, range });
      return;
    }
    default:
      throw new Error(`unknown command ${cmd.type}`);
  }
}

function autoAimTarget(state, d) {
  const cos = Math.cos((state.C.autoAimCone * Math.PI) / 180);
  let best = null;
  let bestD = Infinity;
  const p = state.player;
  for (const e of state.enemies) {
    if (!e.alive || e.kind === 'rib' || e.kind === 'warden' || squishable(state, e)) continue;
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const l = Math.hypot(dx, dz);
    if (l < 0.5 || l > state.C.slingMax + 0.5) continue;
    const dot = (dx * d.x + dz * d.z) / l;
    if (dot < cos) continue;
    if (l < bestD) {
      bestD = l;
      best = e;
    }
  }
  return best ? { x: best.x, z: best.z } : null;
}

function hotCostFn(state) {
  const C = state.C;
  return (x, z) => {
    const ph = hotPhase(x, z, state.t, C);
    return ph === 'hot' || ph === 'warm' ? C.hotCost : 0;
  };
}

function squishRangeFor(state, e) {
  return state.C.squishRange + (e.boss ? state.C.bossSquishBonus : 0);
}

function squish(state, e) {
  const p = state.player;
  p.squishCD = state.C.squishCD;
  p.target = null;
  if (e.boss) {
    e.hp -= 1;
    // Damp cloth: a wet boss stays wet for its whole window, so one splash can land several hits
    if (!state.assist) e.wetT = 0;
    e.flinch = state.C.bossFlinch;
    emit(state, { type: 'boss-hit', id: e.id, kind: e.kind, x: e.x, z: e.z, hp: e.hp });
    if (e.hp <= 0) {
      e.alive = false;
      state.kills += 1;
      emit(state, { type: 'boss-dead', id: e.id, kind: e.kind, x: e.x, z: e.z });
    }
  } else {
    e.alive = false;
    state.kills += 1;
  }
  emit(state, { type: 'squish', id: e.id, kind: e.kind, x: e.x, z: e.z });
  updateExit(state);
}

function hitPlayer(state, fromX, fromZ) {
  const p = state.player;
  if (p.iframes > 0 || p.dodgeT > 0 || state.status !== 'play') return false;
  p.lumps -= 1;
  state.hits += 1;
  p.iframes = state.C.iframesHit;
  p.knockT = state.C.knockT;
  const d = norm(p.x - fromX, p.z - fromZ);
  p.knockVX = (d.x * state.C.knockDist) / state.C.knockT;
  p.knockVZ = (d.z * state.C.knockDist) / state.C.knockT;
  p.path = [];
  p.target = null;
  emit(state, { type: 'hit', x: p.x, z: p.z, lumps: p.lumps });
  if (p.lumps <= 0) {
    state.status = 'dead';
    emit(state, { type: 'crack', x: p.x, z: p.z });
  }
  return true;
}

function segmentDistance(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz || 1e-9;
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / l2, 0, 1);
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

// Wet clay: a splash softens every dry thing it lands within reach of.
function splashAt(state, x, z) {
  emit(state, { type: 'splash', x, z });
  for (const e of state.enemies) {
    if (!e.alive || e.kind === 'slump' || e.kind === 'rib' || e.kind === 'warden') continue;
    if (dist(e.x, e.z, x, z) <= state.C.splashR + (e.boss ? 0.4 : 0)) {
      e.wetT = Math.max(e.wetT, state.C.wetT);
      emit(state, { type: 'wet', id: e.id, kind: e.kind, x: e.x, z: e.z });
    }
  }
}

// ---------- the step ----------

// Advances the room by one fixed step DT, after applying the commands for this step.
export function step(state, commands = []) {
  if (state.status !== 'play') return state;
  for (const cmd of commands) applyCommand(state, cmd);
  if (state.status !== 'play') return state;
  advance(state, DT);
  state.t += DT;
  state.step += 1;
  rebuildMarks(state);
  return state;
}

function advance(state, dt) {
  const C = state.C;
  const p = state.player;
  const G = state.grid;

  // timers
  p.iframes = Math.max(0, p.iframes - dt);
  p.dodgeCD = Math.max(0, p.dodgeCD - dt);
  p.squishCD = Math.max(0, p.squishCD - dt);
  p.bucketCD = Math.max(0, p.bucketCD - dt);
  p.repathT -= dt;
  if (p.slip < C.slipMax) {
    p.slipRegenT += dt;
    if (p.slipRegenT >= C.slipRegen) {
      p.slipRegenT = 0;
      p.slip += 1;
      emit(state, { type: 'slip-regen', slip: p.slip });
    }
  } else {
    p.slipRegenT = 0;
  }

  // assist: every so often the damp cloth wets the dry things
  if (C.autoWetEvery > 0) {
    state.autoWetT -= dt;
    if (state.autoWetT <= 0) {
      state.autoWetT = C.autoWetEvery;
      for (const e of state.enemies) {
        if (e.alive && e.kind !== 'slump' && e.kind !== 'rib' && e.kind !== 'warden' && e.wetT <= 0) {
          e.wetT = C.autoWetT;
          emit(state, { type: 'wet', id: e.id, kind: e.kind, x: e.x, z: e.z, auto: true });
        }
      }
    }
  }

  // the tile under Wedge
  const cx = Math.floor(p.x);
  const cz = Math.floor(p.z);
  const code = cellCode(G, cx, cz);
  p.cellCode = code;
  p.onWheel = code === T.WHEEL;
  p.onGlaze = onGlazeAt(state, p.x, p.z);

  // movement
  let vx = 0;
  let vz = 0;
  if (p.dodgeT > 0) {
    vx = p.dodgeVX;
    vz = p.dodgeVZ;
    p.dodgeT -= dt;
  } else if (p.knockT > 0) {
    vx = p.knockVX;
    vz = p.knockVZ;
    p.knockT -= dt;
  } else {
    let desX = 0;
    let desZ = 0;
    followTarget(state, dt);
    if (p.path.length > 0) {
      const wp = p.path[0];
      const dx = wp.x - p.x;
      const dz = wp.z - p.z;
      const l = Math.hypot(dx, dz);
      if (l < 0.08) {
        p.path.shift();
      } else {
        desX = (dx / l) * C.walkSpeed;
        desZ = (dz / l) * C.walkSpeed;
      }
      p.facingX = dx || p.facingX;
      p.facingZ = dz || p.facingZ;
    }
    const a = p.onGlaze ? C.glazeAccel : C.accel;
    const k = Math.min(1, a * dt);
    p.vx += (desX - p.vx) * k;
    p.vz += (desZ - p.vz) * k;
    vx = p.vx;
    vz = p.vz;
    if (p.onWheel) {
      const w = wheelVector(state);
      vx += w.x;
      vz += w.z;
    }
  }
  const before = { x: p.x, z: p.z };
  moveCircle(G, p, vx * dt, vz * dt);
  // stuck: a path that makes no progress is dropped, so a stale route cannot softlock a room
  if (p.path.length > 0 && dist(before.x, before.z, p.x, p.z) < 1e-4 && p.dodgeT <= 0) {
    p.stuckT += dt;
    if (p.stuckT > 0.6) {
      p.path = [];
      p.stuckT = 0;
    }
  } else {
    p.stuckT = 0;
  }

  // tile effects on the new cell
  const nx = Math.floor(p.x);
  const nz = Math.floor(p.z);
  const ncode = cellCode(G, nx, nz);
  if (ncode === T.BUCKET && p.bucketCD <= 0) {
    const bc = { x: nx + 0.5, z: nz + 0.5 };
    if (dist(p.x, p.z, bc.x, bc.z) < C.bucketR) {
      p.slip = C.slipMax;
      p.bucketCD = C.bucketCD;
      emit(state, { type: 'refill', x: bc.x, z: bc.z });
    }
  }
  if (ncode === T.CHECK && (!p.lastCheck || p.lastCheck.x !== nx || p.lastCheck.z !== nz)) {
    p.lastCheck = { x: nx, z: nz };
    state.checkpoint = takeCheckpoint(state, nx + 0.5, nz + 0.5);
    emit(state, { type: 'checkpoint', x: nx + 0.5, z: nz + 0.5 });
  }
  if (ncode === T.HOT && hotPhase(nx, nz, state.t, C) === 'hot' && p.iframes <= 0 && p.dodgeT <= 0) {
    hitPlayer(state, nx + 0.5, nz + 0.5);
  }
  if (state.status !== 'play') return;

  updateEnemies(state, dt);
  if (state.status !== 'play') return;
  updateProjectiles(state, dt);
  updateLashes(state, dt);
  updateJets(state, dt);
  updatePuddles(state, dt);

  // exit
  updateExit(state);
  if (state.status === 'play') {
    const onExit = state.def.clear === 'kiln'
      ? cellCode(G, Math.floor(p.x), Math.floor(p.z)) === T.KILN
      : (G.exit && dist(p.x, p.z, G.exit.x + 0.5, G.exit.z + 0.5) < C.exitR);
    if (state.exitOpen && onExit) {
      state.status = 'won';
      emit(state, { type: 'won', room: state.def.id });
    }
  }
}

// Turns the player's target enemy into a path, and squishes it when in range.
function followTarget(state, dt) {
  const p = state.player;
  if (p.target === null) return;
  const e = state.enemies.find((en) => en.id === p.target);
  if (!e || !e.alive || !squishable(state, e)) {
    p.target = null;
    return;
  }
  const d = dist(p.x, p.z, e.x, e.z);
  if (d <= squishRangeFor(state, e)) {
    p.path = [];
    if (p.squishCD <= 0) squish(state, e);
    return;
  }
  if (p.repathT <= 0) {
    p.repathT = 0.4;
    const path = findPath(state.grid, Math.floor(p.x), Math.floor(p.z), Math.floor(e.x), Math.floor(e.z), hotCostFn(state));
    p.path = path ? path.map((c) => ({ x: c.x + 0.5, z: c.z + 0.5 })) : [{ x: e.x, z: e.z }];
  }
}

function wheelVector(state) {
  const C = state.C;
  const phase = Math.floor(state.t / C.wheelPeriod) % 4;
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  return { x: dirs[phase][0] * C.wheelSpeed, z: dirs[phase][1] * C.wheelSpeed };
}

// ---------- enemies ----------

function moveToward(state, e, tx, tz, speed, dt) {
  const dx = tx - e.x;
  const dz = tz - e.z;
  const l = Math.hypot(dx, dz);
  if (l < 1e-6) return 0;
  const s = Math.min(speed * dt, l);
  moveCircle(state.grid, e, (dx / l) * s, (dz / l) * s);
  return s;
}

function randomFloorNear(state, x, z, radius) {
  // a floor cell within radius of (x, z), chosen by the seeded rng
  const cands = [];
  for (const f of state.grid.floors) {
    const cx = f.x + 0.5;
    const cz = f.z + 0.5;
    if (dist(cx, cz, x, z) <= radius && cellCode(state.grid, f.x, f.z) !== T.EXIT) cands.push({ x: cx, z: cz });
  }
  if (cands.length === 0) return { x, z };
  return state.rng.pick(cands);
}

function updateEnemies(state, dt) {
  const p = state.player;
  for (const e of state.enemies) {
    if (e.flinch > 0) e.flinch = Math.max(0, e.flinch - dt);
    if (e.wetT > 0) e.wetT = Math.max(0, e.wetT - dt);
    if (!e.alive && e.kind !== 'rib') continue;
    switch (e.kind) {
      case 'slump': updateSlump(state, e, dt); break;
      case 'bisque': updateBisque(state, e, dt); break;
      case 'rib': updateRib(state, e, dt); break;
      case 'dish': updateDish(state, e, dt); break;
      case 'vase': updateVase(state, e, dt); break;
      case 'ash': updateAsh(state, e, dt); break;
      default: break;
    }
    if (state.status !== 'play') return;
    // body contact: every enemy with a body (ribs sweep, the warden only blasts)
    if (e.alive && e.r > 0 && dist(e.x, e.z, p.x, p.z) < e.r + p.r) {
      hitPlayer(state, e.x, e.z);
      if (state.status !== 'play') return;
    }
  }
  updateExit(state);
}

function updateSlump(state, e, dt) {
  const C = state.C;
  const p = state.player;
  e.cd = Math.max(0, e.cd - dt);
  switch (e.state) {
    case 'wander': {
      e.timer -= dt;
      if (e.timer <= 0 || dist(e.x, e.z, e.tx, e.tz) < 0.1) {
        const t = randomFloorNear(state, e.x, e.z, 2.5);
        e.tx = t.x;
        e.tz = t.z;
        e.timer = state.rng.range(1.0, 2.2);
      }
      moveToward(state, e, e.tx, e.tz, C.slumpSpeed, dt);
      if (dist(e.x, e.z, p.x, p.z) <= C.slumpSight && e.cd <= 0) {
        e.state = 'windup';
        e.timer = C.slumpWindup;
        e.aimX = p.x;
        e.aimZ = p.z;
      }
      break;
    }
    case 'windup':
      e.aimX = p.x;
      e.aimZ = p.z;
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'lunge';
        e.timer = C.slumpLungeT;
        const d = norm(e.aimX - e.x, e.aimZ - e.z);
        e.vx = d.x * C.slumpLungeSpeed;
        e.vz = d.z * C.slumpLungeSpeed;
      }
      break;
    case 'lunge':
      e.timer -= dt;
      moveCircle(state.grid, e, e.vx * dt, e.vz * dt);
      if (e.timer <= 0) {
        e.state = 'recover';
        e.timer = C.slumpRecover;
        e.cd = 1.2;
      }
      break;
    case 'recover':
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'wander';
        e.timer = state.rng.range(0.6, 1.4);
      }
      break;
    default: break;
  }
}

function updateBisque(state, e, dt) {
  const C = state.C;
  const p = state.player;
  e.cd = Math.max(0, e.cd - dt);
  switch (e.state) {
    case 'patrol': {
      e.timer -= dt;
      if (e.timer <= 0 || dist(e.x, e.z, e.tx, e.tz) < 0.1) {
        const t = randomFloorNear(state, e.homeX, e.homeZ, 2.2);
        e.tx = t.x;
        e.tz = t.z;
        e.timer = state.rng.range(1.2, 2.4);
      }
      moveToward(state, e, e.tx, e.tz, C.bisqueSpeed, dt);
      if (dist(e.x, e.z, p.x, p.z) <= C.bisqueSight && e.cd <= 0) {
        e.state = 'windup';
        e.timer = C.bisqueWindup;
        e.aimX = p.x;
        e.aimZ = p.z;
      }
      break;
    }
    case 'windup':
      e.aimX = p.x;
      e.aimZ = p.z;
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'charge';
        e.timer = C.bisqueChargeT;
        const d = norm(e.aimX - e.x, e.aimZ - e.z);
        e.vx = d.x * C.bisqueChargeSpeed;
        e.vz = d.z * C.bisqueChargeSpeed;
      }
      break;
    case 'charge': {
      e.timer -= dt;
      const moved = moveCircle(state.grid, e, e.vx * dt, e.vz * dt);
      if (moved < 1e-4 || e.timer <= 0) {
        e.state = 'rest';
        e.timer = C.bisqueRest;
        e.cd = 0.6;
      }
      break;
    }
    case 'rest':
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'patrol';
        e.timer = state.rng.range(0.8, 1.6);
      }
      break;
    default: break;
  }
}

// A rib pivots on its base and sweeps a bar a quarter turn: rest, windup (it bends back), sweep.
function updateRib(state, e, dt) {
  const C = state.C;
  e.timer -= dt;
  switch (e.state) {
    case 'rest':
      if (e.timer <= 0) {
        e.state = 'windup';
        e.timer = C.ribWindup;
      }
      break;
    case 'windup':
      e.sweepP = 0;
      if (e.timer <= 0) {
        e.state = 'sweep';
        e.timer = C.ribSweepT;
        e.angle = e.a0;
      }
      break;
    case 'sweep': {
      const p = clamp(1 - e.timer / C.ribSweepT, 0, 1);
      e.sweepP = p;
      e.angle = e.a0 + (Math.PI / 2) * p;
      const ex = e.x + Math.cos(e.angle) * C.ribLen;
      const ez = e.z + Math.sin(e.angle) * C.ribLen;
      const pl = state.player;
      if (state.player.iframes <= 0 && state.player.dodgeT <= 0 &&
          segmentDistance(pl.x, pl.z, e.x, e.z, ex, ez) < C.ribHalfW + pl.r) {
        hitPlayer(state, e.x, e.z);
      }
      if (e.timer <= 0) {
        e.state = 'rest';
        e.timer = C.ribPeriod - C.ribWindup - C.ribSweepT;
        e.angle = e.a0; // the bar swings back to its start
      }
      break;
    }
    default: break;
  }
}

function updateDish(state, e, dt) {
  const C = state.C;
  const p = state.player;
  const cx = state.grid.w / 2;
  const cz = state.grid.h / 2;
  // wet is only a window to squish: the pattern goes on either way
  switch (e.state) {
    case 'circle': {
      e.angle += C.dishOmega * dt;
      e.x = cx + Math.cos(e.angle) * C.dishCircleR;
      e.z = cz + Math.sin(e.angle) * C.dishCircleR;
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'windup';
        e.timer = C.dishWindup;
        const d = norm(p.x - e.x, p.z - e.z);
        e.aimX = d.x;
        e.aimZ = d.z;
      }
      break;
    }
    case 'windup': {
      e.timer -= dt;
      const d = norm(p.x - e.x, p.z - e.z);
      e.aimX = d.x;
      e.aimZ = d.z;
      if (e.timer <= 0) {
        e.state = 'charge';
        e.timer = C.dishChargeT;
        e.vx = e.aimX * C.dishChargeSpeed;
        e.vz = e.aimZ * C.dishChargeSpeed;
      }
      break;
    }
    case 'charge': {
      e.timer -= dt;
      const moved = moveCircle(state.grid, e, e.vx * dt, e.vz * dt);
      if (moved < (C.dishChargeSpeed * dt) * 0.3) {
        e.state = 'dizzy';
        e.timer = C.dishDizzy;
        emit(state, { type: 'thud', x: e.x, z: e.z });
      } else if (e.timer <= 0) {
        e.state = 'circle';
        e.timer = C.dishCircleT;
        e.angle = Math.atan2(e.z - cz, e.x - cx);
      }
      break;
    }
    case 'dizzy':
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'circle';
        e.timer = C.dishCircleT;
        e.angle = Math.atan2(e.z - cz, e.x - cx);
      }
      break;
    default: break;
  }
}

function updateVase(state, e, dt) {
  const C = state.C;
  const p = state.player;
  switch (e.state) {
    case 'lean': {
      const d = norm(p.x - e.x, p.z - e.z);
      e.aimX = d.x;
      e.aimZ = d.z;
      e.timer -= dt;
      if (e.timer <= 0) {
        const base = Math.atan2(e.aimZ, e.aimX);
        for (const off of [-18, 0, 18]) {
          const a = base + (off * Math.PI) / 180;
          state.projectiles.push({
            kind: 'shard', x: e.x + Math.cos(a) * 0.6, z: e.z + Math.sin(a) * 0.6,
            vx: Math.cos(a) * C.vaseShardSpeed, vz: Math.sin(a) * C.vaseShardSpeed, life: C.vaseShardLife,
          });
        }
        e.volleys += 1;
        emit(state, { type: 'volley', x: e.x, z: e.z });
        e.state = 'wobble';
        e.timer = C.vaseWobble;
      }
      break;
    }
    case 'wobble':
      e.timer -= dt;
      if (e.timer <= 0) {
        if (e.volleys % C.vaseVolleysPerRelocate === 0) {
          const far = state.grid.floors.filter((f) => {
            const rim = f.x <= 1 || f.z <= 1 || f.x >= state.grid.w - 2 || f.z >= state.grid.h - 2;
            return rim && dist(f.x + 0.5, f.z + 0.5, p.x, p.z) >= 3 && cellCode(state.grid, f.x, f.z) === T.FLOOR;
          });
          if (far.length) {
            const f = state.rng.pick(far);
            e.x = f.x + 0.5;
            e.z = f.z + 0.5;
            emit(state, { type: 'relocate', x: e.x, z: e.z });
          }
        }
        e.state = 'lean';
        e.timer = C.vaseLean;
      }
      break;
    default: break;
  }
}

function updateAsh(state, e, dt) {
  const C = state.C;
  switch (e.state) {
    case 'move': {
      e.timer -= dt;
      moveToward(state, e, e.tx, e.tz, C.ashSpeed, dt);
      e.puddleT -= dt;
      if (e.puddleT <= 0) {
        e.puddleT = C.puddleEvery;
        state.puddles.push({ x: e.x, z: e.z, life: C.puddleLife });
      }
      if (e.timer <= 0 || dist(e.x, e.z, e.tx, e.tz) < 0.15) {
        e.state = 'windup';
        e.timer = C.ashWindup;
        // the lash: a row or a column across the room
        const axis = state.rng.int(2) === 0 ? 'z' : 'x';
        const span = axis === 'z' ? state.grid.h : state.grid.w;
        const pos = 1.5 + state.rng.int(span - 3) + 0.5;
        state.lashes.push({ axis, pos, width: C.ashLashW, warn: C.ashWindup, active: C.ashLashActive, t: 0, hit: false });
        e.lashCount += 1;
      }
      break;
    }
    case 'windup':
      e.timer -= dt;
      e.puddleT -= dt;
      if (e.puddleT <= 0) {
        e.puddleT = C.puddleEvery;
        state.puddles.push({ x: e.x, z: e.z, life: C.puddleLife });
      }
      if (e.timer <= 0) {
        e.state = 'inspect';
        e.timer = C.ashInspect;
      }
      break;
    case 'inspect':
      e.timer -= dt;
      if (e.timer <= 0) {
        e.state = 'move';
        e.timer = C.ashMoveT;
        const t = randomFloorNear(state, e.x, e.z, 3.5);
        e.tx = t.x;
        e.tz = t.z;
      }
      break;
    default: break;
  }
}

// ---------- projectiles, lashes, jets, puddles ----------

function updateProjectiles(state, dt) {
  const C = state.C;
  const p = state.player;
  const keep = [];
  for (const pr of state.projectiles) {
    if (pr.kind === 'slip') {
      const step = C.slingSpeed * dt;
      const nx = pr.x + (pr.vx / C.slingSpeed) * step;
      const nz = pr.z + (pr.vz / C.slingSpeed) * step;
      pr.traveled += step;
      if (cellIsSolid(state, nx, nz)) {
        splashAt(state, pr.x, pr.z);
        continue;
      }
      pr.x = nx;
      pr.z = nz;
      if (pr.traveled >= pr.range) {
        splashAt(state, pr.x, pr.z);
        continue;
      }
      keep.push(pr);
    } else if (pr.kind === 'shard') {
      pr.life -= dt;
      const nx = pr.x + pr.vx * dt;
      const nz = pr.z + pr.vz * dt;
      if (cellIsSolid(state, nx, nz) || pr.life <= 0) {
        emit(state, { type: 'shard-break', x: pr.x, z: pr.z });
        continue;
      }
      pr.x = nx;
      pr.z = nz;
      if (dist(pr.x, pr.z, p.x, p.z) < 0.18 + p.r) {
        hitPlayer(state, pr.x, pr.z);
        emit(state, { type: 'shard-break', x: pr.x, z: pr.z });
        continue;
      }
      keep.push(pr);
    }
    if (state.status !== 'play') return;
  }
  state.projectiles = keep;
}

function cellIsSolid(state, x, z) {
  return cellCode(state.grid, Math.floor(x), Math.floor(z)) === T.SOLID;
}

function updateLashes(state, dt) {
  const p = state.player;
  const keep = [];
  for (const l of state.lashes) {
    l.t += dt;
    if (l.t > l.warn + l.active) continue;
    if (l.t >= l.warn && !l.hit) {
      const coord = l.axis === 'z' ? p.z : p.x;
      if (Math.abs(coord - l.pos) < l.width / 2 + p.r) {
        // knock away from the band: a 'z' band is a row, so the knock runs along z
        if (l.axis === 'z') hitPlayer(state, p.x, l.pos);
        else hitPlayer(state, l.pos, p.z);
        l.hit = true;
      }
    }
    keep.push(l);
  }
  state.lashes = keep;
}

function updateJets(state, dt) {
  const C = state.C;
  const p = state.player;
  const warden = state.enemies.find((e) => e.kind === 'warden');
  if (warden) {
    state.jetT -= dt;
    if (state.jetT <= 0 && state.jets.length < C.wardenMax) {
      state.jetT = C.wardenEvery;
      const cands = state.grid.floors.filter((f) => {
        const cx = f.x + 0.5;
        const cz = f.z + 0.5;
        return cellCode(state.grid, f.x, f.z) === T.FLOOR && dist(cx, cz, p.x, p.z) > C.wardenSafe;
      });
      if (cands.length) {
        const f = state.rng.pick(cands);
        state.jets.push({ x: f.x + 0.5, z: f.z + 0.5, t: 0, warn: C.wardenWarn });
      }
    }
  }
  const keep = [];
  for (const j of state.jets) {
    j.t += dt;
    if (j.t > j.warn + C.wardenJetT) continue;
    if (j.t >= j.warn && dist(j.x, j.z, p.x, p.z) < 0.5 + p.r) {
      hitPlayer(state, j.x, j.z);
    }
    keep.push(j);
  }
  state.jets = keep;
}

function updatePuddles(state, dt) {
  for (const pd of state.puddles) pd.life -= dt;
  state.puddles = state.puddles.filter((pd) => pd.life > 0);
}

// ---------- marks: the telegraphs the renderer and the hints read ----------

function rebuildMarks(state) {
  const marks = [];
  for (const e of state.enemies) {
    if (!e.alive) continue;
    if (e.kind === 'rib' && e.state === 'windup') {
      marks.push({ kind: 'arc', x: e.x, z: e.z, a0: e.a0, a1: e.a0 + Math.PI / 2, len: state.C.ribLen, p: 1 - e.timer / state.C.ribWindup });
    }
    if (e.kind === 'rib' && e.state === 'sweep') {
      marks.push({ kind: 'bar', x: e.x, z: e.z, angle: e.angle, len: state.C.ribLen });
    }
    if ((e.kind === 'dish' && e.state === 'windup') || (e.kind === 'vase' && e.state === 'lean')) {
      marks.push({ kind: 'aim', x: e.x, z: e.z, dx: e.aimX, dz: e.aimZ, len: 4.0, p: 0.5 });
    }
    if (e.kind === 'bisque' && e.state === 'windup') {
      marks.push({ kind: 'rattle', x: e.x, z: e.z });
    }
    if (e.kind === 'slump' && e.state === 'windup') {
      marks.push({ kind: 'squat', x: e.x, z: e.z });
    }
    if (e.kind === 'dish' && e.state === 'charge') {
      marks.push({ kind: 'charge', x: e.x, z: e.z, dx: e.vx, dz: e.vz });
    }
  }
  for (const l of state.lashes) {
    marks.push({ kind: 'lash', axis: l.axis, pos: l.pos, width: l.width, warn: l.t < l.warn, t: l.t });
  }
  for (const j of state.jets) {
    marks.push({ kind: 'jet', x: j.x, z: j.z, warn: j.t < j.warn, t: j.t });
  }
  state.marks = marks;
}

// ---------- read-only views for the bots and the hints ----------

// Everything a player could see, as plain data. Bots reading it with a delay model a human.
export function snapshot(state) {
  const p = state.player;
  return {
    t: state.t,
    status: state.status,
    player: { x: p.x, z: p.z, lumps: p.lumps, slip: p.slip, iframes: p.iframes, dodgeT: p.dodgeT, dodgeCD: p.dodgeCD, squishCD: p.squishCD, knockT: p.knockT },
    enemies: state.enemies.map((e) => ({
      id: e.id, kind: e.kind, x: e.x, z: e.z, vx: e.vx, vz: e.vz, alive: e.alive, state: e.state, timer: e.timer,
      wetT: e.wetT, hp: e.hp, boss: e.boss, must: e.must, angle: e.angle, a0: e.a0, aimX: e.aimX, aimZ: e.aimZ,
      r: e.r,
    })),
    projectiles: state.projectiles.map((pr) => ({ kind: pr.kind, x: pr.x, z: pr.z, vx: pr.vx, vz: pr.vz, life: pr.life })),
    lashes: state.lashes.map((l) => ({ axis: l.axis, pos: l.pos, width: l.width, warnT: l.warn, activeT: l.active, t: l.t, hit: l.hit })),
    jets: state.jets.map((j) => ({ x: j.x, z: j.z, t: j.t, warnT: j.warn, activeT: state.C.wardenJetT })),
    puddles: state.puddles.map((pd) => ({ x: pd.x, z: pd.z, life: pd.life })),
    exitOpen: state.exitOpen,
  };
}

export { ROOMS, T, cellCode };
