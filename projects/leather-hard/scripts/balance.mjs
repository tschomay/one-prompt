// Measures the difficulty targets in docs/design.md § Difficulty targets.
// Usage: node scripts/balance.mjs [seeds=24] [--room=2-B]
// Every bot plays every room through the same step() the game uses, with seeded RNG.

import { ROOMS } from '../src/logic/rooms.js';
import { runRoom, naivePolicy, goodPolicy } from '../src/logic/bots.js';

const args = process.argv.slice(2);
const seedsArg = args.find((a) => /^\d+$/.test(a));
const SEEDS = seedsArg ? Number(seedsArg) : 24;
const only = args.find((a) => a.startsWith('--room='))?.slice(7) ?? null;
const rooms = ROOMS.filter((r) => !only || r.id === only);

const RUNS = {
  naive: { policy: naivePolicy, reaction: 0, assist: false },
  good: { policy: goodPolicy, reaction: 0, assist: false },
  goodSlow: { policy: goodPolicy, reaction: 0.6, assist: false },
  goodSlowAssist: { policy: goodPolicy, reaction: 0.6, assist: true },
  assistNaive: { policy: naivePolicy, reaction: 0, assist: true },
};

function rate(list) {
  return list.length ? list.filter((r) => r.won).length / list.length : NaN;
}

const pct = (x) => (Number.isNaN(x) ? '  n/a' : `${Math.round(x * 100).toString().padStart(4)}%`);

const results = {};
for (const room of rooms) {
  results[room.id] = {};
  for (const [name, spec] of Object.entries(RUNS)) {
    const list = [];
    for (let s = 1; s <= SEEDS; s++) {
      list.push(runRoom(room, spec.policy, { seed: s, assist: spec.assist, reaction: spec.reaction, maxTime: 240 }));
    }
    results[room.id][name] = list;
  }
  const r = results[room.id];
  const deaths = r.good.reduce((a, b) => a + b.deaths, 0) / SEEDS;
  const won = r.good.filter((x) => x.won);
  const t = won.reduce((a, b) => a + b.time, 0) / Math.max(1, won.length);
  console.log(
    `${room.id.padEnd(5)} ${room.clear.padEnd(6)} ${room.title.padEnd(26)}` +
    ` naive ${pct(rate(r.naive))}  good ${pct(rate(r.good))}  good0.6s ${pct(rate(r.goodSlow))}` +
    `  good0.6s+assist ${pct(rate(r.goodSlowAssist))}  assistNaive ${pct(rate(r.assistNaive))}` +
    `  goodDeaths ${deaths.toFixed(2)}  goodTime ${Number.isNaN(t) ? 'n/a' : t.toFixed(0) + 's'}`,
  );
}

// Aggregate checks against the targets.
const agg = (filter, name) => {
  const all = [];
  for (const room of rooms) if (filter(room)) all.push(...results[room.id][name]);
  return rate(all);
};
const mid = (room) => room.shelf >= 2 && room.clear !== 'kiln' && !room.boss;
const bosses = (room) => room.clear === 'boss';
const everyRoom = () => true;

const checks = [
  ['naive loses >= 60% on shelves 2-4 (non-boss)', 1 - agg(mid, 'naive'), 0.6, 'ge'],
  ['naive loses >= 80% of boss rooms', 1 - agg(bosses, 'naive'), 0.8, 'ge'],
  ['good wins >= 90% of all rooms', agg(everyRoom, 'good'), 0.9, 'ge'],
  ['good with 0.6 s reaction wins >= 85% of all rooms', agg(everyRoom, 'goodSlow'), 0.85, 'ge'],
  ['good with 0.6 s reaction, assist on, wins >= 85% of all rooms', agg(everyRoom, 'goodSlowAssist'), 0.85, 'ge'],
  ['assist naive wins >= 95% of all rooms', agg(everyRoom, 'assistNaive'), 0.95, 'ge'],
];
console.log('\n--- targets (docs/design.md) ---');
let ok = true;
for (const [label, value, target, op] of checks) {
  const pass = op === 'ge' ? value >= target : value <= target;
  if (!pass) ok = false;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}: ${(value * 100).toFixed(1)}%`);
}
console.log(ok ? '\nall targets met' : '\nsome targets not met');
process.exitCode = ok ? 0 : 1;
