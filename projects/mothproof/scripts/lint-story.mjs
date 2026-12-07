// Story linter (Axiom Weaver discipline): speakers exist, plants precede payoffs, hidden facts don't leak early,
// and anything dialogue names exists on screen (tools, enemies, props).
import { NIGHTS, CAST, ENDING, PLANTS, HIDDEN, LABEL_BACK } from '../src/content/story.js';
import { LEVELS } from '../src/content/levels.js';
import { DEFENDERS, ENEMIES } from '../src/content/units.js';

const errors = [];
const order = [...LEVELS.map((l) => l.id), 'ending'];
const linesOf = (id) => id === 'ending' ? [...ENDING.land, ...ENDING.after] : [...NIGHTS[id].intro, ...NIGHTS[id].waves, ...NIGHTS[id].clear, ...NIGHTS[id].fail, ...NIGHTS[id].hints.map((t) => ({ who: 'tuppence', text: t }))];
const textAt = (id) => linesOf(id).map((l) => l.text).join('\n');

for (const id of order) for (const l of linesOf(id)) { if (!CAST[l.who]) errors.push(`${id}: unknown speaker ${l.who}`); if (!l.text || l.text.length > 190) errors.push(`${id}: line empty or too long (${l.text?.length}): ${l.text?.slice(0, 30)}`); }
for (const lv of LEVELS) {
  const n = NIGHTS[lv.id];
  if (!n) { errors.push(`night ${lv.id} has no story`); continue; }
  if (n.waves.length < lv.waves.length) errors.push(`night ${lv.id}: ${lv.waves.length} waves but only ${n.waves.length} taunts`);
  if (n.hints.length !== 2) errors.push(`night ${lv.id}: needs 2 written hints (tier 3 is the planner)`);
  if (!n.intro.length || !n.clear.length || !n.fail.length) errors.push(`night ${lv.id}: missing intro/clear/fail`);
  // "story and board are the same place": tools named in a night's text must be unlocked by then
  const text = textAt(lv.id).toLowerCase();
  for (const [t, d] of Object.entries(DEFENDERS)) {
    const word = { pin: 'pincushion', button: 'button', spool: 'spool', sachet: 'lavender', shears: 'shears', thimble: 'thimble' }[t];
    const firstNight = LEVELS.find((l) => l.tools.includes(t)).id;
    if (text.includes(word) && lv.id < firstNight) errors.push(`night ${lv.id}: names ${d.name} before it's unlocked (night ${firstNight})`);
  }
  // enemies named in the text must appear on or before this night
  const first = (type) => LEVELS.find((l) => l.waves.some((w) => w.groups.some((g) => g[0] === type)))?.id;
  for (const [t, w] of [['beetle', 'beetle'], ['cocoon', 'cocoon'], ['dusty', 'dusty'], ['moth', 'moths']]) { const f = first(t); if (f && lv.id < f && text.includes(w) && !(t === 'moth' && lv.id < 4 && false)) errors.push(`night ${lv.id}: names ${w} before they appear (night ${f})`); }
}
// per-night intro should name its new tool/enemy in the same night it appears
for (const [id, w] of [[2, 'button'], [3, 'spool'], [4, 'lavender'], [7, 'shears'], [9, 'cocoon'], [10, 'dust']]) if (!textAt(id).toLowerCase().includes(w)) errors.push(`night ${id}: intro never names "${w}"`);
for (const p of PLANTS) {
  const pi = order.indexOf(p.plant.at), qi = order.indexOf(p.payoff.at);
  if (!textAt(p.plant.at).includes(p.plant.match)) errors.push(`plant_not_declared: ${p.id} ("${p.plant.match}" not in ${p.plant.at})`);
  if (!textAt(p.payoff.at).includes(p.payoff.match)) errors.push(`dropped_setup: ${p.id} payoff "${p.payoff.match}" not in ${p.payoff.at}`);
  if (pi >= qi) errors.push(`plant_after_payoff: ${p.id}`);
}
for (const h of HIDDEN) { const until = order.indexOf(h.until); for (let i = 0; i < until; i++) if (h.leak.test(textAt(order[i]))) errors.push(`hidden_fact_leaked: ${h.id} in ${order[i]}`); }
if (!ENDING.land.some((l) => l.text === LABEL_BACK.text)) errors.push('ending: label reveal missing');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`story lint ok: ${LEVELS.length} nights, ${PLANTS.length} plants paid off, ${HIDDEN.length} hidden facts kept`);
