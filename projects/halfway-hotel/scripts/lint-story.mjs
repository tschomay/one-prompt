// Story linter: speakers exist and are present; places named in lines exist on that case's board;
// each case's intro names its goal object; plants precede payoffs; hidden facts don't leak early.
import { CASES, ENDING } from '../src/content/cases.js';
import { PLANTS, HIDDEN } from '../src/content/story.js';
import { ROOMS, SUSPECTS } from '../src/logic/rules.js';
import { PROP_KINDS } from '../src/content/props.js';

const errors = [];
const SPEAKERS = new Set(['ermine', 'ledger', 'hopwood', ...Object.keys(SUSPECTS)]);
const order = [...CASES.map((c) => c.id), 'ending'];
const linesOf = (c) => [
  ...c.intro, ...(c.testimony || []).map((t) => ({ who: t.speaker, text: t.text })),
  ...c.evidence.flatMap((e) => e.find), ...(c.deduce || []), ...c.reveal,
];
const endingLines = [...ENDING.found, ENDING.sign, ...ENDING.after];
const textAt = (id) => (id === 'ending' ? endingLines : linesOf(CASES.find((c) => c.id === id))).map((l) => l.text).join('\n');

for (const c of CASES) {
  const rooms = c.rooms || ROOMS.map((r) => r.id);
  const present = new Set(['ermine', 'ledger', 'hopwood', ...c.suspects]);
  for (const l of linesOf(c)) {
    if (!SPEAKERS.has(l.who)) errors.push(`${c.id}: unknown speaker ${l.who}`);
    else if (!present.has(l.who) && l.who !== 'tobias') errors.push(`${c.id}: ${l.who} speaks but isn't in this case`);
    for (const r of ROOMS) if (l.text.includes(r.name) && !rooms.includes(r.id)) errors.push(`${c.id}: line names ${r.name}, not on this board: "${l.text.slice(0, 50)}…"`);
  }
  if (!c.intro.some((l) => l.text.toLowerCase().includes(c.goal.id === 'fuse' ? 'fuse box' : c.goal.name.replace(/^the /, '').split(' ').pop()))) errors.push(`${c.id}: intro never names the goal (${c.goal.name})`);
  if (c.goal.room !== c.crimeRoom) errors.push(`${c.id}: goal object not in the crime room`);
  for (const e of c.evidence) {
    if (!rooms.includes(e.room)) errors.push(`${c.id}/${e.id}: evidence in ${e.room}, not on this board`);
    if (!PROP_KINDS.includes(e.prop)) errors.push(`${c.id}/${e.id}: unknown prop ${e.prop}`);
    if (!e.find?.length) errors.push(`${c.id}/${e.id}: no find lines`);
  }
  const perRoom = {};
  for (const e of c.evidence) perRoom[e.room] = (perRoom[e.room] || 0) + 1;
  for (const [r, n] of Object.entries(perRoom)) if (n > 2) errors.push(`${c.id}: ${n} clues in ${r} (max 2, they must be tappable)`);
  if (c.hints.length !== 2) errors.push(`${c.id}: needs 2 written hints (tier 3 is the solver)`);
}
for (const p of PLANTS) {
  const pi = order.indexOf(p.plant.at), qi = order.indexOf(p.payoff.at);
  if (!textAt(p.plant.at).includes(p.plant.match)) errors.push(`plant_not_declared: ${p.id} ("${p.plant.match}" not in ${p.plant.at})`);
  if (!textAt(p.payoff.at).includes(p.payoff.match)) errors.push(`dropped_setup: ${p.id} payoff "${p.payoff.match}" not in ${p.payoff.at}`);
  if (pi >= qi && !(pi === qi && p.plant.at === 'ending')) errors.push(`plant_after_payoff: ${p.id}`);
}
for (const h of HIDDEN) {
  const until = order.indexOf(h.until);
  for (let i = 0; i < until; i++) if (h.leak.test(textAt(order[i]))) errors.push(`hidden_fact_leaked: ${h.id} in ${order[i]}`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`story lint ok: ${CASES.length} cases, ${PLANTS.length} plants paid off, ${HIDDEN.length} hidden facts kept`);
