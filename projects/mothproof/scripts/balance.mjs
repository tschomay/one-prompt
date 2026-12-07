// Balance lab: a good planner must win every night with margin; naive policies must lose often.
import { LEVELS, levelById } from '../src/content/levels.js';
import { createState, canPlace, place, runWave, startNight, tick } from '../src/logic/sim.js';
import { planWave, applyLayout, rng, budgetOf } from '../src/logic/planner.js';
import { COLS, ROWS, DEFENDERS } from '../src/content/units.js';

const only = process.argv[2] ? +process.argv[2] : null;
const ITERS = +(process.env.ITERS || 450), NAIVE = +(process.env.NAIVE || 60);

function playGood(level, iters, seed = 1) {
  let s = createState(level);
  while (s.phase === 'plan') {
    const p = planWave(s, level, { iters, seed: seed + s.wave });
    const ns = applyLayout(s, level, p.layout); if (!ns) break;
    s = ns; runWave(s, level);
  }
  return s;
}
function playRandom(level, seed) {
  const rand = rng(seed);
  let s = createState(level);
  while (s.phase === 'plan') {
    for (let k = 0; k < 60 && s.thread >= 1; k++) {
      const t = level.tools[Math.floor(rand() * level.tools.length)];
      place(s, level, t, Math.floor(rand() * COLS), Math.floor(rand() * ROWS));
    }
    runWave(s, level);
  }
  return s;
}
// "Sensible": only attackers, hugging the road, never upgrading, never planning ahead.
function playSensible(level, seed) {
  const rand = rng(seed);
  let s = createState(level);
  const att = level.tools.filter((t) => ['pin', 'sachet', 'shears', 'thimble'].includes(t));
  while (s.phase === 'plan') {
    const road = s.paths.flat();
    for (let k = 0; k < 40 && s.thread >= 3; k++) {
      const t = att[Math.floor(rand() * Math.min(att.length, 2))];
      const p = road[Math.floor(rand() * road.length)];
      const off = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rand() * 4)];
      place(s, level, t, p.c + off[0], p.r + off[1]);
    }
    runWave(s, level);
  }
  return s;
}

for (const level of LEVELS) {
  if (only && level.id !== only) continue;
  const t0 = Date.now();
  const good = playGood(level, ITERS);
  const weak = playGood(level, 25, 7);
  let rw = 0, sw = 0;
  for (let i = 0; i < NAIVE; i++) { if (playRandom(level, 100 + i).phase === 'won') rw++; if (playSensible(level, 500 + i).phase === 'won') sw++; }
  console.log(`N${String(level.id).padStart(2)} ${level.name.padEnd(20)} good:${good.phase} holes ${good.holes}/${good.maxHoles} | weak(25):${weak.phase} ${weak.holes} | random ${(100 * rw / NAIVE) | 0}% | sensible ${(100 * sw / NAIVE) | 0}%  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
