#!/usr/bin/env node
// Difficulty is a number, not a feeling. Plays the real sim with bots of different skill and checks the
// measured first-attempt clear rate of every depth against the targets in docs/design.md.
//
//   node scripts/verify-balance.mjs [seeds=24] [--quick] [--bots=kiter,human,still,chase,wander] [--assist=off]
//
// Targets (first attempt, a death restarts the depth from its saved kit; see docs/design.md § Difficulty):
//   kiter (skilled)  every depth ≥ 85%, and ≥ 90% of dives finish
//   human (sloppy)   depths 1-2 ≥ 90%; every later depth ≥ 40% and the finale ≥ 30%; the mean over depths 3-12
//                    in 55-85%; at least four depths under 85% (real spikes); ≥ 60% of dives finish
//   still / chase    ≤ 25% on every depth from 3 on (depths 1-2 teach; doing nothing may scrape through)
//   wander           ≤ 35% from depth 3 on
//   assist           human + Relaxed ≥ 70% on every depth; human + Chill ≥ 85% (≥ 70% on the finale)
import { runDive } from '../src/logic/bots.js';
import { DEPTHS } from '../src/logic/depths.js';

const args = process.argv.slice(2);
const seeds = parseInt(args.find((a) => /^\d+$/.test(a)) || '24', 10);
const quick = args.includes('--quick');
const botArg = (args.find((a) => a.startsWith('--bots=')) || '').slice(7);
const assist = (args.find((a) => a.startsWith('--assist=')) || '--assist=off').slice(9);
const bots = botArg ? botArg.split(',') : ['kiter', 'human', 'still', 'chase', 'wander'];
const N = quick ? Math.min(seeds, 8) : seeds;

const pct = (x) => (x * 100).toFixed(0).padStart(3) + '%';
let failures = 0;
const t0 = Date.now();
const report = {};
for (const kind of bots) {
  const rows = DEPTHS.map(() => ({ by: {}, first: 0, tries: 0, t: 0, pips: 0, level: 0, kills: 0, pulses: 0, picks: 0 }));
  let finished = 0;
  for (let s = 1; s <= N; s++) {
    const dive = runDive({ botKind: kind, seed: s * 101, assist });
    let all = true;
    dive.forEach((r, i) => {
      const a = rows[i];
      for (const [k, v] of Object.entries(r.by || {})) a.by[k] = (a.by[k] || 0) + v;
      a.first += r.first === 'clear' ? 1 : 0; a.tries += r.tries; a.t += r.t; a.pips += r.pips; a.level += r.level; a.kills += r.kills; a.pulses += r.pulses; a.picks += r.picks;
      if (r.first !== 'clear' && r.tries >= 4) all = false;
    });
    if (all) finished++;
  }
  report[kind] = rows.map((r) => ({ clear: r.first / N, tries: r.tries / N, t: r.t / N, pips: r.pips / N, level: r.level / N, kills: r.kills / N, pulses: r.pulses / N }));
  console.log(`\n== ${kind} (${N} dives, assist ${assist}) ==  finished all 12 depths: ${finished}/${N}`);
  console.log('depth  name                 first-try  avg tries  time   end-pips  level  kills  pulses');
  const rate = rows.map((r) => r.first / N);
  rows.forEach((r, i) => {
    const d = DEPTHS[i];
    const why = args.includes('--why') ? '   ' + Object.entries(r.by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}:${(v / N).toFixed(1)}`).join(' ') : '';
    console.log(`${String(d.n).padStart(3)}    ${d.name.padEnd(20)} ${pct(rate[i])}      ${(r.tries / N).toFixed(2)}      ${(r.t / N).toFixed(0).padStart(3)}s   ${(r.pips / N).toFixed(1).padStart(5)}    ${(r.level / N).toFixed(1).padStart(5)}  ${(r.kills / N).toFixed(0).padStart(5)}  ${(r.pulses / N).toFixed(1).padStart(5)}${why}`);
  });
  const fail = (msg) => { console.log('  ✗ ' + msg); failures++; };
  const finishedRate = finished / N;
  const mean3 = rate.slice(2).reduce((a, b) => a + b, 0) / 10;
  if (assist === 'off') {
    if (kind === 'kiter') {
      rate.forEach((c, i) => { if (c < 0.85) fail(`depth ${i + 1}: skilled first-try ${pct(c)} < 85%`); });
      if (finishedRate < 0.9) fail(`only ${pct(finishedRate)} of skilled dives finish (< 90%)`);
    } else if (kind === 'human') {
      rate.forEach((c, i) => {
        if (i < 2 && c < 0.9) fail(`depth ${i + 1}: sloppy first-try ${pct(c)} < 90%`);
        if (i >= 2 && c < 0.4) fail(`depth ${i + 1}: sloppy first-try ${pct(c)} < 40% (too hard)`);
        if (i === 11 && c < 0.3) fail(`finale: sloppy first-try ${pct(c)} < 30%`);
      });
      if (mean3 < 0.55 || mean3 > 0.85) fail(`mean over depths 3-12 is ${pct(mean3)}, want 55-85%`);
      const spikes = rate.filter((c, i) => i >= 2 && c < 0.85).length;
      if (spikes < 4) fail(`only ${spikes} depths under 85% for the sloppy bot (want ≥ 4 real spikes)`);
      if (finishedRate < 0.6) fail(`only ${pct(finishedRate)} of sloppy dives finish (< 60%)`);
    } else if (kind === 'still' || kind === 'chase' || kind === 'wander') {
      const cap = kind === 'wander' ? 0.35 : 0.25;
      rate.forEach((c, i) => { if (i >= 2 && c > cap) fail(`depth ${i + 1}: naive "${kind}" clears ${pct(c)} > ${pct(cap)} (too easy)`); });
    }
  } else if (kind === 'human') {
    const need = assist === 'chill' ? 0.85 : 0.7;
    rate.forEach((c, i) => { const n = i === 11 && assist === 'chill' ? 0.7 : need; if (c < n) fail(`assist ${assist}: depth ${i + 1} sloppy first-try ${pct(c)} < ${pct(n)}`); });
  }
  if (kind === 'kiter' && finished < N && assist === 'off') console.log(`  (${N - finished} skilled dive(s) did not finish)`);
}
console.log(`\n${failures ? '✗' : '✓'} balance targets: ${failures} violation(s) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (args.includes('--json')) console.log(JSON.stringify(report));
process.exit(failures ? 1 : 0);
