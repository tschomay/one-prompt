// The hundred skies: 10 acts × (8 stages + a mid-boss at n5 + a boss at n0).
// Stage waves are generated deterministically from the stage id (not the run seed), so a sky is always the
// same sky. Every act introduces two kinds alone, combines them, then mixes in the kinds of earlier acts.
import { makeRng } from './rng.js';
import { TUNE } from './tune.js';

export const ACTS = [
  { n: 1, name: 'Rooftops at Dawn', a: 'pinwheel', b: 'puff', x: 'plane', mid: 'weathervane', boss: 'laundry' },
  { n: 2, name: 'The Brass Bazaar', a: 'umbrella', b: 'balloon', x: 'plane', mid: 'hotair', boss: 'ferris' },
  { n: 3, name: 'The Cloud Docks', a: 'cloudlet', b: 'leaf', x: 'leaf', mid: 'wballoon', boss: 'cumulo' },
  { n: 4, name: 'The Frost Works', a: 'hailcloud', b: 'icicle', x: 'icicle', mid: 'snowflake', boss: 'hailwife' },
  { n: 5, name: 'Thunderheads', a: 'rod', b: 'stormeye', x: 'plane', mid: 'balllightning', boss: 'twins' },
  { n: 6, name: 'The Night Carnival', a: 'catwheel', b: 'rocket', x: 'rocket', mid: 'catherine', boss: 'grandfinale' },
  { n: 7, name: 'The Corsair Fleet', a: 'rival', b: 'boxkite', x: 'plane', mid: 'centipede', boss: 'razorline' },
  { n: 8, name: 'The Jet Stream', a: 'windsock', b: 'contrail', x: 'contrail', mid: 'glider', boss: 'longwind', wind: true },
  { n: 9, name: 'The Aurora Array', a: 'wisp', b: 'curtain', x: 'rocket', mid: 'meteor', boss: 'aurora' },
  { n: 10, name: 'The Monsoon Engine', a: 'stormcell', b: 'rival', x: 'contrail', mid: 'greykites', boss: 'monsoon' },
];

// Kinds that fly through rather than settle and fire.
export const CROSSERS = new Set(['plane', 'balloon', 'leaf', 'icicle', 'rocket', 'contrail', 'cloudlet']);

// Within an act: what each slot is for, and its base pressure.
const SLOTS = {
  1: { role: 'introA', p: 0.78 },
  2: { role: 'introB', p: 0.84 },
  3: { role: 'pair', p: 0.94 },
  4: { role: 'pairOld', p: 1.0 },
  6: { role: 'twist', p: 1.06 },
  7: { role: 'mix', p: 1.12 },
  8: { role: 'gauntlet', p: 1.2 },
  9: { role: 'all', p: 1.26 },
};

export function stageMeta(id) {
  const act = Math.floor((id - 1) / 10);
  const slot = ((id - 1) % 10) + 1;
  const type = slot === 5 ? 'mid' : slot === 10 ? 'boss' : 'stage';
  return { id, act, slot, type };
}

function oldKinds(act) {
  const out = [];
  for (let i = 0; i < act; i++) out.push(ACTS[i].a, ACTS[i].b);
  return [...new Set(out)];
}

function groupFor(rng, kind, act, intro = false) {
  const g = [];
  if (kind === 'icicle') { for (let i = 0; i < 3; i++) g.push({ kind, off: (i - 1) * 50, delay: i * 0.9 }); return g; }
  if (kind === 'rocket') { const n = 3 + (act > 6 ? 1 : 0); for (let i = 0; i < n; i++) g.push({ kind, x: 50 + rng() * 260, delay: i * 0.7 }); return g; }
  if (kind === 'balloon') { const n = 3; for (let i = 0; i < n; i++) g.push({ kind, x: 60 + i * 120 + (rng() - 0.5) * 40, delay: i * 0.5, pop: 6.5 + rng() * 1.5 }); return g; }
  if (kind === 'leaf') { for (let i = 0; i < 3; i++) g.push({ kind, x: 50 + rng() * 260, delay: i * 0.8 }); return g; }
  if (kind === 'plane' || kind === 'contrail') { const side = rng.sign(); const n = kind === 'plane' ? 3 : 2; for (let i = 0; i < n; i++) g.push({ kind, side, y: 520 + rng() * 80 - i * 40, delay: i * 0.6 }); return g; }
  if (kind === 'cloudlet') { const side = rng.sign(); g.push({ kind, side, y: 540 + rng() * 50 }); if (rng() < 0.5) g.push({ kind, side: -side, y: 480 + rng() * 40, delay: 2 }); return g; }
  // settling kinds: 1–3 across the top
  const heavy = ['boxkite', 'catwheel', 'stormcell', 'curtain'].includes(kind);
  const n = heavy || intro ? (rng() < 0.6 ? 1 : 2) : rng.int(1, 3);
  const xs = n === 1 ? [90 + rng() * 180] : n === 2 ? [100 + rng() * 30, 230 + rng() * 30] : [70, 180, 290];
  xs.forEach((x, i) => g.push({ kind, x, hy: 440 + rng() * 140, delay: i * 0.35 }));
  return g;
}

// How tough the sky's machines are. The guns grow with the fittings (an act starts with one free fitting per act
// already flown, and gains about one a sky), so toughness grows across an act and from act to act. Bosses and
// mid-bosses get more on top, so their fights last a minute or two.
export const BOSS_HP = 2.6, MID_HP = 2.0;
export function hpBase(m) {
  return (1 + 0.38 * m.act) * (1 + 0.09 * (m.slot - 1));
}
// Each boss's HP fitted so the skilled bot's fight, with the kit a chain brings, lasts about 150 s (act bosses) or
// 90 s (mid-bosses) before the tune: the act-long kit's damage does not grow as fast as hpBase, and bosses differ.
export const BOSS_FIT = { 5: 2, 10: 2, 15: 1.45, 20: 0.81, 25: 1.03, 30: 1.95, 35: 1, 40: 0.46, 45: 1.3, 50: 0.57, 55: 0.68, 60: 0.73, 65: 1.48, 70: 0.47, 75: 0.55, 80: 2, 85: 0.58, 90: 0.34, 95: 0.77, 100: 0.64 };
export const bossHpFor = (m) => (m.type === 'boss' ? BOSS_HP : m.type === 'mid' ? MID_HP : 1) * (BOSS_FIT[m.id] ?? 1);

// TUNE is each sky's searched difficulty knob (scripts/tune-stages.mjs). Up to 2 it scales bullet pressure only.
// Past 2 the fleet also gets tougher, because with a strong kit a calm sky's machines are wrecked before they can
// fire, and more pressure alone stops mattering.
export const knobHp = (g) => (g > 2 ? Math.pow(g / 2, 1.2) : 1);
export function getStage(id) {
  const st = buildStage(id);
  const g = TUNE[id] ?? 1;
  st.hpMult = hpBase(st) * knobHp(g);
  st.bossHp = bossHpFor(st);
  st.pressure *= g;
  return st;
}

function buildStage(id) {
  const m = stageMeta(id);
  const A = ACTS[m.act];
  if (m.type !== 'stage') {
    const kind = m.type === 'mid' ? A.mid : A.boss;
    const pressure = 0.95 + 0.035 * m.act;
    return {
      ...m, actName: A.name, boss: kind, pressure,
      waves: [{ group: [{ kind }], say: `boss.${kind}`, wind: 0 }],
    };
  }
  const S = SLOTS[m.slot];
  const rng = makeRng(id * 2654435761);
  let pool;
  switch (S.role) {
    case 'introA': pool = [A.a]; break;
    // icicles only fall and contrails only fly through: their intro brings the act's settlers along
    case 'introB': pool = A.b === 'icicle' || A.b === 'contrail' ? [A.b, A.a] : [A.b]; break;
    case 'pair': pool = [A.a, A.b]; break;
    case 'pairOld': pool = [A.a, A.b, A.x, ...oldKinds(m.act).slice(-2)]; break;
    case 'twist': pool = [A.a, A.b, A.x]; break;
    case 'mix': pool = [A.a, A.b, ...oldKinds(m.act)]; break;
    case 'gauntlet': pool = [A.a, A.b, A.a, A.x, ...oldKinds(m.act).slice(-4)]; break;
    default: pool = [A.a, A.b, A.x, ...oldKinds(m.act)];
  }
  if (m.act === 9) pool = [A.a, A.b, ...oldKinds(m.act)];
  const nWaves = 18 + Math.min(4, Math.floor(m.act / 2)) + (S.role === 'gauntlet' || S.role === 'all' ? 2 : 0);
  const waves = [];
  for (let w = 0; w < nWaves; w++) {
    let kind = pool[w < 2 && pool.length > 1 ? w % 2 : Math.floor(rng() * pool.length)];
    const intro = S.role === 'introA' || S.role === 'introB';
    const group = groupFor(rng, kind, m.act, intro && w < 6);
    // later waves sometimes double up: a settler plus a crosser
    if (w >= 3 && pool.length > 1 && rng() < 0.25 + 0.04 * m.act) {
      const k2 = pool[Math.floor(rng() * pool.length)];
      if (k2 !== kind) for (const g of groupFor(rng, k2, m.act)) group.push({ ...g, delay: (g.delay || 0) + 1.5 });
    }
    const wave = { group, wait: CROSSERS.has(kind) ? 6.5 : 9.5 };
    if (A.wind || (S.role === 'twist' && m.act === 9)) wave.wind = (w % 3 === 0 ? 0 : rng.sign() * (30 + 10 * Math.floor(m.slot / 3)));
    waves.push(wave);
  }
  if (m.slot === 1) waves[0].say = `act.${A.n}`;
  return { ...m, actName: A.name, pressure: S.p * (1 + 0.045 * m.act), waves };
}

export const STAGE_COUNT = 100;
