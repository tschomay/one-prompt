// Search each sky's pressure multiplier until the human bot's win rate lands on the target curve.
// node scripts/tune-stages.mjs [from] [to] [seeds]   → writes src/logic/tune.js (merging with existing values)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

if (isMainThread) {
  const [from = 1, to = 100, seeds = 8] = process.argv.slice(2).map(Number);
  const ids = [];
  for (let i = from; i <= to; i++) ids.push(i);
  // longest skies first (bosses), so workers finish together
  ids.sort((a, b) => ((b % 5 === 0) - (a % 5 === 0)) || a - b);
  const results = {};
  let next = 0, live = 0;
  const NW = 4;
  await new Promise((done) => {
    const launch = () => {
      if (next >= ids.length) { if (live === 0) done(); return; }
      const id = ids[next++];
      live++;
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { id, seeds } });
      w.on('message', (r) => { results[id] = r; console.log(JSON.stringify(r)); });
      w.on('error', (e) => { console.error('sky', id, e); });
      w.on('exit', () => { live--; launch(); });
    };
    for (let i = 0; i < NW; i++) launch();
  });
  const path = new URL('../src/logic/tune.js', import.meta.url);
  const old = readFileSync(path, 'utf8').match(/TUNE = (\{[\s\S]*?\});/);
  const T = old ? JSON.parse(old[1].replace(/(\d+):/g, '"$1":').replace(/,\s*}/, '}')) : {};
  for (const [id, r] of Object.entries(results)) T[id] = r.m;
  const body = Object.keys(T).map(Number).sort((a, b) => a - b).map((k) => `  ${k}: ${T[k]},`).join('\n');
  writeFileSync(path, `// Per-sky pressure multipliers found by scripts/tune-stages.mjs. 1 = untuned.\nexport const TUNE = {\n${body}\n};\n`);
  console.log('DONE');
} else {
  const { id, seeds } = workerData;
  const { createSim, step } = await import('../src/logic/sim.js');
  const { getStage } = await import('../src/logic/stages.js');
  const { runSkySync } = await import('../src/logic/bots.js');
  const { humanTarget } = await import('./targets.mjs');
  const target = humanTarget(id);
  const ribbons = Math.floor((id - 1) / 10);
  const base = getStage(id);
  const untuned = base.pressure;   // includes any existing TUNE; strip it
  const evalM = (m) => {
    const stage = getStage(id);
    stage.pressure = (untuned / (stage.pressure / untuned === 1 ? 1 : 1)) * 1;   // placeholder (overwritten below)
    let w = 0, T = 0;
    for (let s = 1; s <= seeds; s++) {
      const r = runSkySync(createSim, step, { stage, seed: 100 + s, bot: 'human', ribbons, pressure: raw * m });
      w += r.won; T += r.t;
    }
    return { win: w / seeds, t: T / seeds };
  };
  // raw pressure without any previous tune factor
  const { TUNE } = await import('../src/logic/tune.js');
  const raw = untuned / (TUNE[id] ?? 1);
  let lo = 0.15, hi = 2.0, m = TUNE[id] ?? 1, best = null;
  for (let it = 0; it < 7; it++) {
    const r = evalM(m);
    const err = r.win - target;
    if (!best || Math.abs(err) < Math.abs(best.err)) best = { m, err, ...r };
    if (Math.abs(err) <= 0.07) break;
    if (err > 0) lo = m; else hi = m;
    m = Math.sqrt(lo * hi);
  }
  parentPort.postMessage({ id, m: Math.round(best.m * 1000) / 1000, win: best.win, target: Math.round(target * 100) / 100, t: Math.round(best.t) });
}
