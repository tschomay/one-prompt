// Search each sky's difficulty knob (bullet pressure; past 2 also the fleet's HP: see stages.js) until the sloppy "human" bot's first-try win rate lands on the target
// curve. Skies are tuned in play order inside an act, because a sky's difficulty depends on the fittings the ship
// arrives with: each seed carries its own kit from the sky before (retrying a lost sky from the same kit, as a
// player would). Acts are independent (every act starts from an empty kit plus one free fitting per act flown),
// so the ten acts run in parallel.
//   node scripts/tune-stages.mjs [fromAct=1] [toAct=10] [seeds=12]   → writes src/logic/tune.js (merging)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

if (isMainThread) {
  const [fromA = 1, toA = 10, seeds = 12] = process.argv.slice(2).map(Number);
  const acts = [];
  for (let a = toA; a >= fromA; a--) acts.push(a - 1);   // the long late acts first
  const results = {};
  // written after every sky, so an interrupted run keeps what it found
  const save = () => {
    const path = new URL('../src/logic/tune.js', import.meta.url);
    const old = readFileSync(path, 'utf8').match(/TUNE = (\{[\s\S]*?\});/);
    const T = old ? JSON.parse(old[1].replace(/(\d+):/g, '"$1":').replace(/,\s*}/, '}')) : {};
    for (const [id, r] of Object.entries(results)) T[id] = r.m;
    const body = Object.keys(T).map(Number).sort((a, b) => a - b).map((k) => `  ${k}: ${T[k]},`).join('\n');
    writeFileSync(path, `// Per-sky difficulty knobs found by scripts/tune-stages.mjs (see stages.js). 1 = untuned.\nexport const TUNE = {\n${body}\n};\n`);
  };
  let next = 0, live = 0;
  await new Promise((done) => {
    const launch = () => {
      if (next >= acts.length) { if (live === 0) done(); return; }
      const act = acts[next++];
      live++;
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { act, seeds } });
      w.on('message', (r) => { results[r.id] = r; console.log(JSON.stringify(r)); save(); });
      w.on('error', (e) => { console.error('act', act + 1, e); });
      w.on('exit', () => { live--; launch(); });
    };
    for (let i = 0; i < 4; i++) launch();
  });
  save();
  console.log('DONE');
} else {
  const { act, seeds } = workerData;
  const { createSim, step } = await import('../src/logic/sim.js');
  const { getStage, knobHp } = await import('../src/logic/stages.js');
  const { TUNE } = await import('../src/logic/tune.js');
  const { runSkySync } = await import('../src/logic/bots.js');
  const { humanTarget } = await import('./targets.mjs');
  // every seed's kit, carried sky to sky
  let kits = Array.from({ length: seeds }, () => ({ build: {}, level: 0, xp: 0, free: act }));
  for (let slot = 1; slot <= 10; slot++) {
    const id = act * 10 + slot;
    const target = humanTarget(id);
    const g0 = TUNE[id] ?? 1, st = getStage(id);
    const raw = st.pressure / g0, hp0 = st.hpMult / knobHp(g0);   // pressure and HP without any earlier tune
    const run = (s, m, n = 0, bot = 'human') => runSkySync(createSim, step, { stageId: id, seed: 100 + s * 13 + n * 7919, bot, kit: kits[s], pressure: raw * m, hpMult: hp0 * knobHp(m) });
    const evalM = (m) => { let w = 0, T = 0; for (let s = 0; s < seeds; s++) { const r = run(s, m); w += r.won; T += r.t; } return { win: w / seeds, t: T / seeds }; };
    let lo = 0.15, hi = 6, m = TUNE[id] ?? 1, best = null;
    for (let it = 0; it < 9; it++) {
      const r = evalM(m);
      const err = r.win - target;
      if (!best || Math.abs(err) < Math.abs(best.err)) best = { m, err, ...r };
      if (Math.abs(err) <= 0.05) break;
      if (err > 0) lo = m; else hi = m;
      m = Math.sqrt(lo * hi);
    }
    const mm = Math.round(best.m * 1000) / 1000;
    // carry each seed's kit on: retry until won (as a player would); a seed the sloppy bot can't clear in 6 tries
    // is finished by the skilled bot, so the chain goes on
    kits = kits.map((k, s) => {
      for (let n = 1; n <= 6; n++) { const r = run(s, mm, n); if (r.won) return r.kit; }
      const r = run(s, mm, 9, 'skilled');
      return r.won ? r.kit : k;
    });
    parentPort.postMessage({ id, m: mm, win: Math.round(best.win * 100) / 100, target: Math.round(target * 100) / 100, t: Math.round(best.t), level: Math.round(kits.reduce((a, k) => a + k.level, 0) / seeds * 10) / 10 });
  }
}
