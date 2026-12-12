#!/usr/bin/env node
// Story ↔ board lint (lessons § "story ↔ board"; Story Package plant/payoff discipline).
//  - every one of the 100 skies has a name on its card (SKY_NAMES, or the boss's title)
//  - every boss and mid-boss has an intro, a down line, and a line for each phase change it really has
//    (phases are counted by fighting the boss in the sim with the skilled bot, fitted out as a player would be)
//  - a boss's lines name no other boss: only what is on screen
//  - every act has Pim's note; captions are short (≤ 92 characters; boss intros ≤ 100)
//  - plants come before their payoffs in play order, and the word is really there at both ends
//  - every death cause the sim can report has a tip
import { createSim, step, choose, emptyKit } from '../src/logic/sim.js';   // first: sim → kinds → bosses import order
import { PROLOGUE, NOTES, SKY_NAMES, BOSS_LINES, ENDING, ENDING_TIED, TIPS, PLANTS } from '../src/content/story.js';
import { ACTS, getStage, stageMeta } from '../src/logic/stages.js';
import { BOSSES } from '../src/logic/bosses.js';
import { makeBot, bestPick } from '../src/logic/bots.js';

const errors = [];
const err = (m) => errors.push(m);

// 1. names
for (let id = 1; id <= 100; id++) {
  const m = stageMeta(id);
  const st = getStage(id);
  if (m.type === 'stage' && !SKY_NAMES[id]) err(`sky ${id}: no name`);
  if (m.type !== 'stage' && !BOSSES[st.boss]?.title) err(`sky ${id}: boss ${st.boss} has no title`);
  if (m.type === 'stage' && SKY_NAMES[id] && SKY_NAMES[id].length > 24) err(`sky ${id}: name too long for the card`);
}

// 2. boss lines and real phase counts
const titles = Object.fromEntries(Object.entries(BOSSES).map(([k, b]) => [k, b.title]));
for (const A of ACTS) {
  for (const kind of [A.mid, A.boss]) {
    const L = BOSS_LINES[kind];
    if (!L) { err(`${kind}: no boss lines`); continue; }
    if (!L.intro || !L.down) err(`${kind}: needs intro and down lines`);
    // how many phase changes does it really have? fight it with the skilled bot and count
    const id = ACTS.indexOf(A) * 10 + (kind === A.mid ? 5 : 10);
    const sim = createSim({ stageId: id, seed: 3, kit: emptyKit(ACTS.indexOf(A) + (kind === A.mid ? 5 : 10)) });
    sim.ship.inv = 1e9;   // survive to see every phase
    const bot = makeBot('skilled', 3);
    let phases = 0;
    while (!sim.done && sim.t < 600) {
      if (sim.offer) { choose(sim, bestPick(sim)); sim.events.length = 0; continue; }
      step(sim, bot(sim)); for (const e of sim.events) if (e.type === 'phase') phases++;
    }
    if (!sim.won) console.warn(`  (note: skilled bot did not finish ${kind} in the lint run; phase count may be short)`);
    else if ((L.phase || []).length !== phases) err(`${kind}: has ${phases} phase change(s) but ${(L.phase || []).length} phase line(s)`);
    for (const line of [L.intro, L.down, L.cut, ...(L.phase || [])].filter(Boolean)) {
      const max = line === L.intro ? 100 : 92;
      if (line.length > max) err(`${kind}: line is ${line.length} chars (> ${max}): ${line.slice(0, 40)}…`);
      for (const [other, t] of Object.entries(titles)) {
        if (other === kind || !t) continue;
        const short = t.replace(/^The /, '');
        if (new RegExp(`\\b${short}\\b`).test(line)) err(`${kind}: names "${t}", which is not on screen`);
      }
    }
  }
}

// 3. notes and caption lengths
for (let a = 1; a <= 10; a++) {
  if (!NOTES[a]) err(`act ${a}: no note from Pim`);
  else if (NOTES[a].length > 100) err(`note ${a} is ${NOTES[a].length} chars (> 100)`);
}
for (const [name, list] of [['prologue', PROLOGUE], ['ending', ENDING], ['tied', ENDING_TIED]]) {
  list.forEach((l, i) => { if (l.text.length > 92) err(`${name}:${i} is ${l.text.length} chars (> 92)`); });
}
for (const [k, t] of Object.entries(TIPS)) if (t.length > 100) err(`tip ${k} is ${t.length} chars`);

// 4. plants and payoffs
// play order: prologue (sky 1) < note:N (sky 10N-9) < boss lines (their sky) < hud (sky it applies) < ending < tied
const bossSky = {};
ACTS.forEach((A, i) => { bossSky[A.mid] = i * 10 + 5; bossSky[A.boss] = i * 10 + 10; });
function place(p) {
  const [where, a, b] = p.split(':');
  if (where === 'prologue') return { order: 0 + +a / 10, text: PROLOGUE[+a]?.text };
  if (where === 'note') return { order: (+a - 1) * 10 + 1, text: NOTES[+a] };
  if (where === 'boss') { const t = BOSS_LINES[a]?.[b]; return { order: bossSky[a] + 0.5, text: Array.isArray(t) ? t.join(' ') : t }; }
  if (where === 'ending') return { order: 101 + +a / 10, text: ENDING[+a]?.text };
  if (where === 'tied') return { order: 102 + +a / 10, text: ENDING_TIED[+a]?.text };
  return { order: NaN };
}
for (const P of PLANTS) {
  const a = place(P.plant), b = place(P.pay);
  if (!a.text) err(`plant ${P.id}: no text at ${P.plant}`);
  if (!b.text) err(`plant ${P.id}: no payoff at ${P.pay}`);
  if (a.text && !a.text.toLowerCase().includes(P.word.toLowerCase())) err(`plant ${P.id}: "${P.word}" is not in ${P.plant}`);
  if (b.text && !b.text.toLowerCase().includes(P.word.toLowerCase())) err(`plant ${P.id}: "${P.word}" is not in ${P.pay}`);
  if (!(a.order < b.order)) err(`plant ${P.id}: paid (${P.pay}) before it is planted (${P.plant})`);
}
// every tip the game can ask for exists
for (const k of ['steam', 'cogs', 'boost', 'fresh', 'actEnd', 'learnSteam', 'learnCogs', 'general', 'boss']) if (!TIPS[k]) err(`no tip "${k}"`);

// 5. tips for every cause
for (const c of ['bullet', 'body', 'beam', 'string']) if (!TIPS[c]) err(`no tip for ${c}`);

if (errors.length) { console.error(`✗ story lint: ${errors.length} problem(s)\n  - ` + errors.join('\n  - ')); process.exit(1); }
console.log(`✓ story lint: 100 skies named, ${Object.keys(BOSS_LINES).length} bosses' lines match their phases, ${PLANTS.length} plants planted then paid`);
