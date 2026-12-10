// Quick probe: node scripts/probe.mjs <bot> <seeds> <ids...>
import { createSim, step } from '../src/logic/sim.js';
import { runSkySync } from '../src/logic/bots.js';
const [bot = 'skilled', seeds = '4', ...ids] = process.argv.slice(2);
const list = ids.length ? ids.map(Number) : [1, 2, 3, 5, 10, 14, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100];
const assist = process.env.ASSIST || 'off';
for (const id of list) {
  const t0 = Date.now();
  let w = 0, T = 0, hits = 0, caught = 0, loops = 0;
  const causes = {};
  for (let s = 1; s <= +seeds; s++) {
    const r = runSkySync(createSim, step, { stageId: id, seed: s, bot, assist, ribbons: Math.floor((id - 1) / 10) });
    w += r.won; T += r.t; hits += r.hits; caught += r.caught; loops += r.loops;
    for (const [k, v] of Object.entries(r.hurtBy)) causes[k] = (causes[k] || 0) + v;
  }
  const n = +seeds;
  const top = Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + '×' + v).join(' ');
  console.log(`sky ${String(id).padStart(3)} ${bot}: win ${(w / n * 100).toFixed(0).padStart(3)}%  t ${(T / n).toFixed(0).padStart(4)}s  hits ${(hits / n).toFixed(1)}  loops ${(loops / n).toFixed(0)}  caught ${(caught / n).toFixed(0)}  [${top}]  (${Date.now() - t0} ms)`);
}
