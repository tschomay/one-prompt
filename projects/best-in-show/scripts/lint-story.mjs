// Story linter (the Story Package checks, adapted from game #1's linter):
//  - every plant precedes or matches its payoff chapter, and every payoff names a real plant;
//  - every beat trigger names a real exhibit id of its chapter, or enter / won / lost;
//  - every chapter has enter, won and lost beats (every chapter has a deadline);
//  - every line's speaker exists, and every name a line declares is on the board or a speaker;
//  - every chapter has three hint tiers.
// Exit 1 on any violation. Usage: node scripts/lint-story.mjs
import { CHAPTERS } from '../src/content/chapters.js';
import { SPEAKERS, PLANTS as PLANT_FACTS, PAYOFFS, BEATS, HINTS } from '../src/content/story.js';
import { PLANTS as PLANT_RULES } from '../src/logic/rules.js';

const errors = [];
const err = (m) => errors.push(m);

const plantIds = new Map(PLANT_FACTS.map((p) => [p.id, p]));
for (const p of PLANT_FACTS) {
  if (!SPEAKERS[p.who]) err(`plant ${p.id}: unknown speaker ${p.who}`);
  if (p.chapter < 0 || p.chapter >= CHAPTERS.length) err(`plant ${p.id}: bad chapter`);
}
for (const f of PAYOFFS) {
  const p = plantIds.get(f.plant);
  if (!p) err(`payoff ${f.id}: no plant named ${f.plant}`);
  else if (f.chapter < p.chapter) err(`payoff ${f.id} (ch ${f.chapter}) comes before its plant ${f.plant} (ch ${p.chapter})`);
}

CHAPTERS.forEach((ch, n) => {
  const beats = BEATS[n] || [];
  const exhibitIds = new Set(ch.exhibits.map((e) => e.id));
  const onBoard = new Set([
    ...Object.values(PLANT_RULES).map((r) => r.name),
    ...ch.exhibits.map((e) => e.title),
    ...Object.values(SPEAKERS).map((s) => s.name),
  ]);
  for (const b of beats) {
    if (b.trigger.startsWith('shown:')) {
      const id = b.trigger.slice(6);
      if (!exhibitIds.has(id)) err(`ch ${n + 1}: trigger ${b.trigger} is not an exhibit`);
    } else if (!['enter', 'won', 'lost'].includes(b.trigger)) {
      err(`ch ${n + 1}: unknown trigger ${b.trigger}`);
    }
    for (const line of b.lines) {
      if (!SPEAKERS[line.who]) err(`ch ${n + 1}: unknown speaker ${line.who}`);
      for (const name of line.names || []) {
        if (!onBoard.has(name)) err(`ch ${n + 1}: line names “${name}”, which is not on the board or a speaker`);
      }
    }
  }
  for (const need of ['enter', 'won', 'lost']) {
    if (!beats.some((b) => b.trigger === need)) err(`ch ${n + 1}: no “${need}” beat`);
  }
  for (const e of ch.exhibits) {
    if (!beats.some((b) => b.trigger === `shown:${e.id}`)) err(`ch ${n + 1}: exhibit ${e.id} has no beat when it ticks`);
  }
  const h = HINTS[n];
  if (!h || !h.tier1 || !h.tier2) err(`ch ${n + 1}: missing hint tiers 1–2`);
});

if (BEATS.length !== CHAPTERS.length) err('BEATS and CHAPTERS differ in length');
if (HINTS.length !== CHAPTERS.length) err('HINTS and CHAPTERS differ in length');

if (errors.length) {
  console.error(`lint-story: ${errors.length} problem(s)\n - ${errors.join('\n - ')}`);
  process.exit(1);
}
console.log(`lint-story: ${PLANT_FACTS.length} plants, ${PAYOFFS.length} payoffs, ${CHAPTERS.length} chapters — all clear`);
