// Bisect each night's hpMult so a strong planner (450 iters) just wins with `target` holes to spare.
import { LEVELS } from '../src/content/levels.js';
import { createState, runWave } from '../src/logic/sim.js';
import { planWave, applyLayout } from '../src/logic/planner.js';
const ITERS = +(process.env.ITERS || 450);
function good(level, seed) {
  let s = createState(level);
  while (s.phase === 'plan') {
    const p = planWave(s, level, { iters: ITERS, seed: seed + s.wave });
    const ns = applyLayout(s, level, p.layout); if (!ns) break;
    s = ns; runWave(s, level);
  }
  return s.phase === 'won' ? s.holes : 0;
}
const out = {};
for (const base of LEVELS) {
  const target = base.id <= 2 ? 9 : base.id <= 4 ? 7 : base.finale ? 5 : 5;
  let lo = 0.2, hi = 2.5;
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2;
    const lv = { ...base, hpMult: mid };
    const h = Math.min(good(lv, 1), good(lv, 11));
    if (h >= target) lo = mid; else hi = mid;
  }
  out[base.id] = Math.round(lo * 100) / 100;
  console.log(base.id, out[base.id]);
}
console.log(JSON.stringify(out));
