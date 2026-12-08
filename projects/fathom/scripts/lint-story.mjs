#!/usr/bin/env node
// Story ↔ board lint (lessons § "Story ↔ board"; Story Package plant/payoff discipline from axiom-weaver).
//  - every capitalised thing a line names must be on screen at that depth (DEPTHS[].names, cumulative)
//  - every `names` entry a beat declares must really appear in its line
//  - plants are opened before they are paid; every plant is paid; no unknown plant ids
//  - every depth has intro + clear; boss depths and the finale have their tips
//  - lines are short (the user does not want to read a lot), and never gender Plink
import { BEATS, PLANTS, DEATH_TIPS } from '../src/content/story.js';
import { DEPTHS } from '../src/logic/depths.js';
import { ENEMY } from '../src/logic/config.js';

const errors = [];
const err = (m) => errors.push(m);

const ORDER = ['title', 'intro', 'howto', 'tip', 'ember1', 'ember2', 'ember3', 'clear', 'ending', 'ending2', 'ending3'];
const key = (b) => (b.when.on === 'title' ? -1 : b.when.depth ?? (b.when.on.startsWith('ending') ? 13 : 0)) * 100 + ORDER.indexOf(b.when.on);

// terms that must be on screen before a line may use them
const TERMS = ['Bloom', 'Mama Bloom', 'Glasshell', 'Fry', 'Current', 'Bloomer', 'Choir', 'Urchin', 'Hearth', 'Hush', 'Soothe'];
const onScreen = (depth) => { const set = new Set(); for (const d of DEPTHS) if (d.n <= (depth ?? 99)) for (const n of d.names) set.add(n); return set; };

const seenPlants = new Set(), paid = new Set();
for (const b of [...BEATS].sort((a, c) => key(a) - key(c))) {
  const where = `${b.id}`;
  const depth = b.when.depth ?? null;
  if (depth !== null && !DEPTHS[depth - 1]) err(`${where}: unknown depth ${depth}`);
  if (b.line.length > (b.who === 'tip' ? 110 : 92)) err(`${where}: line is ${b.line.length} chars (too much to read)`);
  if (/Plink[^.]*\b(she|her|hers|he|him|his)\b/i.test(b.line)) err(`${where}: gendered pronoun near Plink`);
  const visible = onScreen(depth ?? 99);
  const longestFirst = [...TERMS].sort((a, c) => c.length - a.length);
  let rest = b.line;
  for (const t of longestFirst) {
    const re = new RegExp(`\\b${t}s?\\b`, 'g');
    if (re.test(rest)) {
      if (!visible.has(t)) err(`${where}: names "${t}" but it is not on screen at depth ${depth ?? 'n/a'}`);
      if (!b.names.includes(t)) err(`${where}: line says "${t}" but beat.names does not declare it`);
      rest = rest.replace(re, ' ');
    }
  }
  for (const n of b.names) if (!new RegExp(`\\b${n}s?\\b`).test(b.line)) err(`${where}: declares name "${n}" that is not in the line`);
  for (const p of b.plants || []) { if (!PLANTS.includes(p)) err(`${where}: unknown plant "${p}"`); seenPlants.add(p); }
  for (const p of b.pays || []) {
    if (!PLANTS.includes(p)) err(`${where}: unknown payoff "${p}"`);
    else if (!seenPlants.has(p)) err(`${where}: pays "${p}" before it was planted (plant_after_payoff)`);
    paid.add(p);
  }
}
for (const p of PLANTS) { if (!seenPlants.has(p)) err(`plant "${p}" is declared but never planted`); if (!paid.has(p)) err(`plant "${p}" is never paid (dropped_setup)`); }

const have = (d, on) => BEATS.some((b) => b.when.depth === d && b.when.on === on);
for (const d of DEPTHS) {
  if (!have(d.n, 'intro')) err(`depth ${d.n}: no intro beat`);
  if (d.n < 12 && !have(d.n, 'clear')) err(`depth ${d.n}: no clear beat`);
  if (d.intro.length && !have(d.n, 'tip') && d.n > 1) err(`depth ${d.n}: introduces ${d.intro.join(', ')} but has no tip beat`);
}
if (!BEATS.some((b) => b.when.on === 'ending')) err('no ending beat');
for (const t of ['drifter', 'darter', 'spitter', 'glasshell', 'swarmlet', 'bloomer', 'urchin', 'mama', 'singer']) if (!DEATH_TIPS[t]) err(`no death tip for ${t}`);
for (const t of Object.keys(ENEMY)) if (!DEATH_TIPS[t] && !['boss'].includes(t)) err(`enemy ${t} has no death tip`);

if (errors.length) { console.error(`✗ story lint: ${errors.length} problem(s)\n  - ` + errors.join('\n  - ')); process.exit(1); }
console.log(`✓ story lint: ${BEATS.length} beats, ${PLANTS.length} plants all planted and paid, every named thing on screen`);
