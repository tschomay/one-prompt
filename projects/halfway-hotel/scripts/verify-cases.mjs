// Verify every case: unique solution equal to the story's truth, every non-herring clue
// necessary, difficulty targets met. Exits non-zero on any failure.
import { CASES } from '../src/content/cases.js';
import { metrics } from '../src/logic/solver.js';
import { culpritOf } from '../src/logic/rules.js';

export const TARGETS = {
  // tier: [minCluesForCulprit, naiveFail]
  tutorial: { mc: 3, nf: 0.3 },
  mid: { mc: 4, nf: 0.6 },
  finale: { mc: 5, nf: 0.9, herring: true },
};

let bad = 0;
const rows = [];
for (const c of CASES) {
  const m = metrics(c);
  const t = TARGETS[c.tier];
  const errs = [];
  if (m.solutions !== 1) errs.push(`${m.solutions} solutions`);
  else {
    for (const g of c.suspects) if (m.solution[g] !== c.truth[g]) errs.push(`solution puts ${g} in ${m.solution[g]}, story says ${c.truth[g]}`);
    if (culpritOf(c, m.solution) !== c.culprit) errs.push(`culprit ${culpritOf(c, m.solution)} != ${c.culprit}`);
  }
  const herrings = c.clues.filter((x) => x.herring).map((x) => x.id);
  const unexpected = m.redundant.filter((id) => !herrings.includes(id));
  if (unexpected.length) errs.push(`redundant clues not marked herring: ${unexpected.join(', ')}`);
  if (m.minCluesForCulprit < t.mc) errs.push(`culprit fixed by only ${m.minCluesForCulprit} clues (target ≥ ${t.mc})`);
  if (m.naiveFail < t.nf) errs.push(`naive agent fails ${(m.naiveFail * 100).toFixed(0)}% (target ≥ ${t.nf * 100}%)`);
  if (t.herring && !herrings.length) errs.push('finale needs a red herring');
  rows.push(`| ${c.n} ${c.title} | ${c.tier} | ${c.suspects.length} | ${c.clues.length} | ${m.space} | ${m.solutions} | ${m.minCluesForCulprit} | ${(m.naiveFail * 100).toFixed(0)}% | ${herrings.length} | ${errs.length ? '✗ ' + errs.join('; ') : '✓'} |`);
  if (errs.length) bad++;
}
console.log('| Case | Tier | Suspects | Clues | Arrangements | Solutions | Clues to fix culprit | Naive agent fails | Herrings | Verdict |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
console.log(rows.join('\n'));
if (bad) { console.error(`\n${bad} case(s) fail`); process.exit(1); }
console.log('\nall cases verified');
