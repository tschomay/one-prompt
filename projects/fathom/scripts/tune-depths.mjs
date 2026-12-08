#!/usr/bin/env node
// Coordinate-descent tuner: for depths 3..12, in order, finds the pressure knob (hpMult / fireMul / mamaMul)
// at which the SLOPPY bot's first-try clear rate lands on the target curve, given everything before it.
// Prints the numbers to paste into depths.js. This is how the difficulty curve was *searched*, not guessed.
//   node scripts/tune-depths.mjs [seeds=40]
import { DEPTHS } from '../src/logic/depths.js';
import { runDive } from '../src/logic/bots.js';

const N = parseInt(process.argv[2] || '40', 10);
const TARGET = [1, 1, 0.95, 0.85, 0.8, 0.75, 0.75, 0.65, 0.65, 0.6, 0.6, 0.55];

function firstTry(d) {
  let ok = 0;
  for (let s = 1; s <= N; s++) {
    const dive = runDive({ botKind: 'human', seed: s * 101, upTo: d });
    if (dive[d - 1].first === 'clear') ok++;
  }
  return ok / N;
}
function knobFor(def) { return def.mode === 'mama' ? 'mamaMul' : def.mode === 'chorus' ? 'fireMul' : 'hpMult'; }
// For rateScale / for the boss knobs "harder" goes in opposite directions.
function apply(def, v) { const k = knobFor(def); def[k] = v; }

const out = [];
for (let d = 3; d <= 12; d++) {
  const def = DEPTHS[d - 1];
  let lo = knobFor(def) === 'hpMult' ? 0.8 : 0.35, hi = knobFor(def) === 'hpMult' ? 70 : 3.6, best = 1, bestErr = 9;
  for (let it = 0; it < 8; it++) {
    const mid = Math.sqrt(lo * hi);
    apply(def, knobFor(def) === 'hpMult' ? mid : 1 / mid);
    const r = firstTry(d), err = Math.abs(r - TARGET[d - 1]);
    if (err < bestErr) { bestErr = err; best = mid; }
    if (r > TARGET[d - 1]) lo = mid; else hi = mid;   // too easy → raise pressure
  }
  const v = knobFor(def) === 'hpMult' ? best : 1 / best;
  apply(def, +v.toFixed(2));
  out.push(`depth ${d} ${def.name.padEnd(16)} ${knobFor(def)}: ${v.toFixed(2)}  (first-try ≈ target ${TARGET[d - 1]}, off by ${bestErr.toFixed(2)})`);
  console.log(out[out.length - 1]);
}
