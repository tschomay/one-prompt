// CLI: lint the baked Story Package. `--ledger` prints the told-ledger as a markdown table.
import { readFileSync, existsSync } from 'node:fs';
import { lintStory, toldLedger } from '../src/logic/story-lint.js';

const story = JSON.parse(readFileSync(new URL('../src/content/story.json', import.meta.url)));
let puzzleIds = null;
const levelsPath = new URL('../src/content/levels.js', import.meta.url);
if (existsSync(levelsPath)) {
  const { LEVELS } = await import(levelsPath.href);
  puzzleIds = LEVELS.map((l) => l.id);
}
const { errors, warnings } = lintStory(story, { puzzleIds });

if (process.argv.includes('--ledger')) {
  console.log('| # | Beat | Player learns | Must stay hidden | Pays off |');
  console.log('|---|---|---|---|---|');
  toldLedger(story).forEach((r, i) => {
    const f = (a) => (a.length ? a.map((x) => '`' + x + '`').join(', ') : '—');
    console.log(`| ${i + 1} | \`${r.beat}\` | ${f(r.learned)} | ${f(r.hidden)} | ${f(r.paysOff)} |`);
  });
  process.exit(0);
}

for (const w of warnings) console.log(`warning ${w.code}: ${w.msg}`);
for (const e of errors) console.log(`ERROR   ${e.code}: ${e.msg}`);
const lines = story.beats.reduce((n, b) => n + b.lines.filter((l) => l.who && !l.cmd).length, 0)
  + Object.values(story.barks).reduce((n, a) => n + a.length, 0);
console.log(`story: ${story.beats.length} beats, ${story.facts.length} facts, ${lines} lines of dialogue; ${errors.length} errors, ${warnings.length} warnings${puzzleIds ? '' : ' (puzzle references not checked: no levels yet)'}`);
process.exit(errors.length ? 1 : 0);
