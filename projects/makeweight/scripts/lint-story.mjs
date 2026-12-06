// npm run lint:story — Story Package lint + story↔board checks. `--ledger` prints the told-ledger.
import fs from 'node:fs';
import { lintStory, toldLedger } from '../src/logic/story-lint.js';
import { LEVELS } from '../src/content/levels.js';

const story = JSON.parse(fs.readFileSync(new URL('../src/content/story.json', import.meta.url)));
const { errors, warnings } = lintStory(story, { levels: LEVELS });
if (process.argv.includes('--ledger')) {
  console.log('| # | Beat | Player learns | Must stay hidden | Pays off |\n|---|---|---|---|---|');
  toldLedger(story).forEach((r, i) => console.log(`| ${i + 1} | \`${r.beat}\` | ${r.learned.map((f) => '`' + f + '`').join(', ') || '—'} | ${r.hidden.map((f) => '`' + f + '`').join(', ') || '—'} | ${r.paysOff.map((f) => '`' + f + '`').join(', ') || '—'} |`));
}
const lines = story.beats.reduce((n, b) => n + b.lines.length, 0);
for (const w of warnings) console.log(`warning ${w.code}: ${w.msg}`);
for (const e of errors) console.log(`ERROR ${e.code}: ${e.msg}`);
console.log(`story: ${story.beats.length} beats, ${story.facts.length} facts, ${lines} lines — ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
