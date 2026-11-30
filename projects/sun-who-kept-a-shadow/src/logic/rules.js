// The rules of the game, as pure functions over an immutable state:
//   { sun, dot, amb, grown, melted, lean, done }
// Shared verbatim by the game, the solver, the hint system, the unit tests and the playthrough bot.

import { SHAPES, TILE, xz } from './level.js';
import { sunDir, stopCount } from './sun.js';
import { rayBlocked } from './geometry.js';

const bit = (mask, i) => (mask >>> i) & 1;

/** All caster shapes in the world for a state (optionally leaving Ambrose out). */
export function casters(L, s, { withoutAmbrose = false } = {}) {
  const out = L.staticShapes.slice();
  L.seeds.forEach((ti, k) => {
    if (bit(s.grown, k)) {
      const [x, z] = xz(L, ti);
      out.push(...SHAPES.sunflower(x, z));
    }
  });
  L.ice.forEach((ic, k) => {
    if (!bit(s.melted, k)) {
      const [x, z] = xz(L, ic.i);
      out.push(...(ic.drift ? SHAPES.drift(x, z) : SHAPES.ice(x, z)));
    }
  });
  if (s.amb >= 0 && !withoutAmbrose) {
    const [x, z] = xz(L, s.amb);
    out.push(...SHAPES.ambrose(x, z));
  }
  if (L.gloria >= 0) {
    const [x, z] = xz(L, L.gloria);
    out.push(...SHAPES.gloria(x, z, s.lean ? L.lean : null));
  }
  return out;
}

const shadeCache = new Map();
const CACHE_MAX = 20000;

function geomKey(L, s, sun, withoutAmbrose) {
  return `${L.id}|${sun}|${s.grown}|${s.melted}|${withoutAmbrose ? -2 : s.amb}|${s.lean}`;
}

// A tile (or an ice block's top) counts as shaded when MOST of it is shaded: we cast a 4×4 grid
// of rays and need at least half of them blocked. This matches what the eye reads from the
// rendered shadow far better than a single centre ray (ADR 0002).
const SAMPLES = [0.125, 0.375, 0.625, 0.875];
export const SHADE_THRESHOLD = 0.5;

export function coverageAt(x, z, y, d, shapes, inset = 0) {
  let n = 0;
  const span = 1 - 2 * inset;
  for (const a of SAMPLES) for (const b of SAMPLES) {
    if (rayBlocked([x + inset + a * span, y, z + inset + b * span], d, shapes)) n++;
  }
  return n / 16;
}

const coverCache = new Map();

/** Float32Array over tiles: fraction of each tile's ground that is in shade. */
export function coverageMap(L, s, { sun = s.sun, withoutAmbrose = false } = {}) {
  if (L.eclipseStop >= 0 && sun === L.eclipseStop) return new Float32Array(L.W * L.H).fill(1);
  const key = geomKey(L, s, sun, withoutAmbrose);
  const hit = coverCache.get(key);
  if (hit) return hit;
  const shapes = casters(L, s, { withoutAmbrose });
  const d = sunDir(L, sun);
  const m = new Float32Array(L.W * L.H);
  for (let i = 0; i < m.length; i++) {
    const [x, z] = xz(L, i);
    m[i] = coverageAt(x, z, 0.02, d, shapes);
  }
  if (coverCache.size > CACHE_MAX) coverCache.clear();
  coverCache.set(key, m);
  return m;
}

/** Uint8Array over tiles: 1 = the tile is in shade. */
export function shadeMap(L, s, opts = {}) {
  const sun = opts.sun ?? s.sun;
  const key = geomKey(L, s, sun, !!opts.withoutAmbrose);
  const hit = shadeCache.get(key);
  if (hit) return hit;
  const cov = coverageMap(L, s, opts);
  const m = new Uint8Array(cov.length);
  for (let i = 0; i < m.length; i++) m[i] = cov[i] >= SHADE_THRESHOLD ? 1 : 0;
  if (shadeCache.size > CACHE_MAX) shadeCache.clear();
  shadeCache.set(key, m);
  return m;
}

export function isGroundFor(L, s, i) {
  const t = L.tiles[i];
  if (t.kind === TILE.GROUND) return true;
  if (t.kind === TILE.SEED) {
    // soil is walkable until the seed sprouts; then a sunflower stands there
    const k = L.seeds.indexOf(i);
    return bit(s.grown, k) === 0;
  }
  if (t.kind === TILE.ICE) {
    const k = L.ice.findIndex((ic) => ic.i === i);
    return bit(s.melted, k) === 1;
  }
  return false;
}

export function dotWalkable(L, s, i, shade = shadeMap(L, s)) {
  return isGroundFor(L, s, i) && shade[i] === 1 && i !== s.amb;
}

function neighbours(L, i) {
  const [x, z] = xz(L, i);
  const out = [];
  if (x > 0) out.push(i - 1);
  if (x < L.W - 1) out.push(i + 1);
  if (z > 0) out.push(i - L.W);
  if (z < L.H - 1) out.push(i + L.W);
  return out;
}

function bfsPaths(L, from, ok) {
  const prev = new Map([[from, -1]]);
  const q = [from];
  while (q.length) {
    const c = q.shift();
    for (const n of neighbours(L, c)) {
      if (prev.has(n) || !ok(n)) continue;
      prev.set(n, c);
      q.push(n);
    }
  }
  const paths = new Map();
  for (const t of prev.keys()) {
    if (t === from) continue;
    const p = [];
    for (let c = t; c !== -1; c = prev.get(c)) p.push(c);
    paths.set(t, p.reverse());
  }
  return paths;
}

/** Every tile Dot can walk to right now, with its path (start tile included). */
export function dotTargets(L, s) {
  if (s.done) return new Map();
  const shade = shadeMap(L, s);
  return bfsPaths(L, s.dot, (n) => dotWalkable(L, s, n, shade));
}

function dotIsSafe(L, s) {
  return shadeMap(L, s)[s.dot] === 1;
}

/** Every tile Ambrose can walk to: lit tiles only, and Dot must stay shaded at every step. */
export function ambroseTargets(L, s) {
  if (s.amb < 0 || s.done) return new Map();
  const lit = shadeMap(L, s, { withoutAmbrose: true });
  return bfsPaths(L, s.amb, (n) => {
    if (n === s.dot || !isGroundFor(L, s, n) || lit[n] === 1) return false;
    return dotIsSafe(L, { ...s, amb: n });
  });
}

function areaLit(L, s, x, z, y, sun, inset) {
  return coverageAt(x, z, y, sunDir(L, sun), casters(L, s), inset) < SHADE_THRESHOLD;
}

/** Seeds sprout and ice melts wherever the sun now reaches. Iterates to a fixed point. */
export function react(L, s) {
  if (L.eclipseStop >= 0 && s.sun === L.eclipseStop) return { state: s, events: [] };
  let cur = s;
  const events = [];
  for (let guard = 0; guard < 16; guard++) {
    let grown = cur.grown;
    let melted = cur.melted;
    L.seeds.forEach((ti, k) => {
      if (bit(cur.grown, k)) return;
      const [x, z] = xz(L, ti);
      if (areaLit(L, cur, x, z, 0.05, cur.sun, 0)) { grown |= 1 << k; events.push({ type: 'sprout', k, tile: ti }); }
    });
    L.ice.forEach((ic, k) => {
      if (bit(cur.melted, k)) return;
      const [x, z] = xz(L, ic.i);
      if (areaLit(L, cur, x, z, ic.h + 0.02, cur.sun, 0.05)) { melted |= 1 << k; events.push({ type: 'melt', k, tile: ic.i }); }
    });
    if (grown === cur.grown && melted === cur.melted) break;
    cur = { ...cur, grown, melted };
  }
  return { state: cur, events };
}

/** Move the sun one stop. Returns { ok, state, events, reason }. */
export function sunStep(L, s, to) {
  if (s.done) return { ok: false, state: s, events: [], reason: 'done' };
  if (to < 0 || to >= stopCount(L) || Math.abs(to - s.sun) !== 1) return { ok: false, state: s, events: [], reason: 'range' };
  if (L.eclipseStop >= 0 && to === L.eclipseStop) {
    if (s.dot !== L.goal) return { ok: false, state: s, events: [], reason: 'moon' };
    return { ok: true, state: { ...s, sun: to, done: true }, events: [{ type: 'eclipse' }] };
  }
  const moved = { ...s, sun: to };
  if (!dotIsSafe(L, moved)) return { ok: false, state: s, events: [], reason: 'dot' };
  const { state, events } = react(L, moved);
  if (!dotIsSafe(L, state)) return { ok: false, state: s, events: [], reason: 'dot' };
  return { ok: true, state, events };
}

/** Move the sun toward `target`, stop by stop, halting at the first blocked stop. */
export function sunMove(L, s, target) {
  let cur = s;
  const events = [];
  const dir = Math.sign(target - s.sun);
  let blocked = null;
  while (cur.sun !== target && !cur.done) {
    const r = sunStep(L, cur, cur.sun + dir);
    if (!r.ok) { blocked = r.reason; break; }
    events.push(...r.events);
    cur = r.state;
  }
  return { state: cur, events, blocked, reached: cur.sun === target };
}

/** Lowest and highest stops the sun can reach by dragging one way from here. */
export function sunRange(L, s) {
  const lo = sunMove(L, s, 0).state.sun;
  const hi = sunMove(L, s, stopCount(L) - 1).state.sun;
  return [lo, hi];
}

export function canLean(L, s) {
  if (L.gloria < 0 || !L.lean || s.lean || s.done) return false;
  const [gx, gz] = xz(L, L.gloria);
  const [dx, dz] = xz(L, s.dot);
  if (Math.max(Math.abs(gx - dx), Math.abs(gz - dz)) > 1) return false;
  return dotIsSafe(L, { ...s, lean: 1 });
}

export function isWin(L, s) {
  if (L.eclipseStop >= 0) return s.done;
  return s.dot === L.goal;
}

/** Apply a player action. Returns { ok, state, events, path, reason }. */
export function apply(L, s, a) {
  switch (a.type) {
    case 'sun': {
      const r = sunMove(L, s, a.to);
      return { ok: r.reached, state: r.state, events: r.events, reason: r.blocked };
    }
    case 'dot': {
      const p = dotTargets(L, s).get(a.to);
      if (!p) return { ok: false, state: s, events: [], reason: 'unreachable' };
      const st = { ...s, dot: a.to };
      if (isWin(L, st) && L.eclipseStop < 0) st.done = true;
      return { ok: true, state: st, events: [], path: p };
    }
    case 'amb': {
      const p = ambroseTargets(L, s).get(a.to);
      if (!p) return { ok: false, state: s, events: [], reason: 'unreachable' };
      return { ok: true, state: { ...s, amb: a.to }, events: [], path: p };
    }
    case 'lean': {
      if (!canLean(L, s)) return { ok: false, state: s, events: [], reason: 'lean' };
      return { ok: true, state: { ...s, lean: 1 }, events: [{ type: 'lean' }] };
    }
    default:
      throw new Error('unknown action ' + a.type);
  }
}

export const stateKey = (s) => `${s.sun},${s.dot},${s.amb},${s.grown},${s.melted},${s.lean},${s.done ? 1 : 0}`;
