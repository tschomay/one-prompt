// Layout search over the real sim: powers tier-3 hints, the balance lab and the playthrough bot.
import { COLS, ROWS, DEFENDERS, valueOf, upgradeCost, MAX_LVL } from '../content/units.js';
import { createState, canPlace, place, upgrade, runWave, snapshot, key, DT } from './sim.js';

export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const budgetOf = (s) => s.thread + s.defenders.reduce((a, d) => a + valueOf(d), 0);
export const layoutOf = (s) => s.defenders.map((d) => ({ type: d.type, c: d.c, r: d.r, lvl: d.lvl }));

// Build a layout on a fresh copy of the plan-phase state. Returns the state, or null if illegal.
export function applyLayout(base, level, layout) {
  const s = structuredClone({ ...base, events: [] });
  s.thread = budgetOf(base); s.defenders = []; s.nextId = 1;
  s.phase = 'plan';
  for (const d of layout) {
    if (place(s, level, d.type, d.c, d.r)) return null;
    for (let l = 1; l < (d.lvl || 1); l++) if (!upgrade(s, d.c, d.r)) return null;
  }
  s.events.length = 0;
  return s;
}

export function scoreLayout(base, level, layout) {
  const s = applyLayout(base, level, layout);
  if (!s) return -Infinity;
  const left = s.thread;
  runWave(s, level);
  const alive = s.phase !== 'lost';
  return (alive ? s.holes * 1000 : -5000 + s.kills) + left;
}

function freeTiles(base, level, layout) {
  const used = new Set(layout.map((d) => key(d.c, d.r)));
  const out = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = key(c, r);
    if (used.has(k) || base.blocked.has(k)) continue;
    if (level.spawns.some((p) => p.c === c && p.r === r) || (level.heart.c === c && level.heart.r === r)) continue;
    out.push({ c, r });
  }
  return out;
}

const SPEND = (tools) => tools.filter((t) => t !== 'button');

export function planWave(base, level, { iters = 500, seed = 1, keepCurrent = true } = {}) {
  const rand = rng(seed);
  const tools = level.tools;
  const pick = (a) => a[Math.floor(rand() * a.length)];
  let cur = keepCurrent ? layoutOf(base).map((d) => ({ ...d })) : [];
  let curScore = scoreLayout(base, level, cur);
  if (curScore === -Infinity) { cur = []; curScore = scoreLayout(base, level, cur); }
  let best = cur, bestScore = curScore;
  for (let i = 0; i < iters; i++) {
    const cand = cur.map((d) => ({ ...d }));
    const m = rand();
    const free = freeTiles(base, level, cand);
    if (m < 0.38 || !cand.length) {
      const t = rand() < 0.2 ? pick(tools) : pick(SPEND(tools));
      const p = pick(free); if (!p) continue;
      cand.push({ type: t, c: p.c, r: p.r, lvl: 1 });
    } else if (m < 0.5) cand.splice(Math.floor(rand() * cand.length), 1);
    else if (m < 0.72) { const d = pick(cand); const p = pick(free); if (!p) continue; d.c = p.c; d.r = p.r; }
    else if (m < 0.85) { const d = pick(cand); if (d.type === 'button' || (d.lvl || 1) >= MAX_LVL) continue; d.lvl = (d.lvl || 1) + 1; }
    else if (m < 0.93) { const d = pick(cand); d.type = pick(tools); d.lvl = 1; }
    else { const a = pick(cand), b = pick(cand); const t = a.type, l = a.lvl; a.type = b.type; a.lvl = b.lvl; b.type = t; b.lvl = l; }
    const sc = scoreLayout(base, level, cand);
    if (sc >= curScore) { cur = cand; curScore = sc; if (sc > bestScore) { best = cand; bestScore = sc; } }
  }
  return { layout: best, score: bestScore, holes: bestScore > 0 ? Math.floor(bestScore / 1000) : 0, wins: bestScore > 0 };
}

// "Plan" diff for the UI: what to sell and what to build to reach `target` from the current board.
export function diffLayout(s, target) {
  const sig = (d) => `${d.type}@${d.c},${d.r}#${d.lvl || 1}`;
  const have = new Set(s.defenders.map(sig)), want = new Set(target.map(sig));
  return { sell: s.defenders.filter((d) => !want.has(sig(d))), build: target.filter((d) => !have.has(sig(d))) };
}
