// The hundred skies: 10 acts × (8 stages + a mid-boss at n5 + a boss at n0).
// Stage waves are generated deterministically from the stage id (not the run seed), so a sky is always the
// same sky. Every act introduces two kinds alone, combines them, then mixes in the kinds of earlier acts.
import { makeRng } from './rng.js';
import { TUNE } from './tune.js';

export const ACTS = [
  { n: 1, name: 'Rooftops at Dawn', a: 'pinwheel', b: 'puff', x: 'plane', mid: 'weathervane', boss: 'laundry' },
  { n: 2, name: 'The Market Awnings', a: 'umbrella', b: 'balloon', x: 'plane', mid: 'hotair', boss: 'ferris' },
  { n: 3, name: 'Cumulus', a: 'cloudlet', b: 'leaf', x: 'leaf', mid: 'wballoon', boss: 'cumulo' },
  { n: 4, name: 'The Hail Belt', a: 'hailcloud', b: 'icicle', x: 'icicle', mid: 'snowflake', boss: 'hailwife' },
  { n: 5, name: 'Thunderheads', a: 'rod', b: 'stormeye', x: 'plane', mid: 'balllightning', boss: 'twins' },
  { n: 6, name: 'The Night Festival', a: 'catwheel', b: 'rocket', x: 'rocket', mid: 'catherine', boss: 'grandfinale' },
  { n: 7, name: 'The Kite War', a: 'rival', b: 'boxkite', x: 'plane', mid: 'centipede', boss: 'razorline' },
  { n: 8, name: 'The Jet Stream', a: 'windsock', b: 'contrail', x: 'contrail', mid: 'glider', boss: 'longwind', wind: true },
  { n: 9, name: 'Aurora', a: 'wisp', b: 'curtain', x: 'rocket', mid: 'meteor', boss: 'aurora' },
  { n: 10, name: 'The Monsoon', a: 'stormcell', b: 'rival', x: 'contrail', mid: 'greykites', boss: 'monsoon' },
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

// From Act 8 on the kite flies with a fifth bow (story: Pim's ribbon from the Kite War).
export const extraHeartsFor = (act) => (act >= 7 ? 1 : 0);

export function getStage(id) {
  const st = buildStage(id);
  st.extraHearts = extraHeartsFor(st.act);
  return st;
}

function buildStage(id) {
  const m = stageMeta(id);
  const A = ACTS[m.act];
  const tune = TUNE[id] ?? 1;
  if (m.type !== 'stage') {
    const kind = m.type === 'mid' ? A.mid : A.boss;
    const pressure = (0.95 + 0.035 * m.act) * tune;
    return {
      ...m, actName: A.name, boss: kind, pressure,
      quota: m.type === 'mid' ? 80 + 8 * m.act : 140 + 14 * m.act,
      waves: [{ group: [{ kind }], say: `boss.${kind}`, wind: 0 }],
    };
  }
  const S = SLOTS[m.slot];
  const rng = makeRng(id * 2654435761);
  let pool;
  switch (S.role) {
    case 'introA': pool = [A.a]; break;
    // icicles only fall and contrails only fly through: alone they give the kite nothing to catch, so their intro brings the act's clouds along
    case 'introB': pool = A.b === 'icicle' || A.b === 'contrail' ? [A.b, A.a] : [A.b]; break;
    case 'pair': pool = [A.a, A.b]; break;
    case 'pairOld': pool = [A.a, A.b, A.x, ...oldKinds(m.act).slice(-2)]; break;
    case 'twist': pool = [A.a, A.b, A.x]; break;
    case 'mix': pool = [A.a, A.b, ...oldKinds(m.act)]; break;
    case 'gauntlet': pool = [A.a, A.b, A.a, A.x, ...oldKinds(m.act).slice(-4)]; break;
    default: pool = [A.a, A.b, A.x, ...oldKinds(m.act)];
  }
  if (m.act === 9) pool = [A.a, A.b, ...oldKinds(m.act)];
  const nWaves = 12 + Math.min(4, Math.floor(m.act / 2)) + (S.role === 'gauntlet' || S.role === 'all' ? 1 : 0);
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
  const quota = Math.round((45 + 12 * m.act) * (0.8 + 0.1 * Math.min(4, m.slot / 2)));
  return {
    ...m, actName: A.name, pressure: S.p * (1 + 0.045 * m.act) * tune, waves, quota,
    // a sky is cleared only once the kite has caught this many bullets: dodging alone never clears a sky
    need: Math.ceil(quota * NEED_FRAC),
  };
}

export const STAGE_COUNT = 100;
export const NEED_FRAC = 0.3;
