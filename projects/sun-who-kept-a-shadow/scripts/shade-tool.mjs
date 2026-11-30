// Design aid: print a level's shade map at every sun stop.
// Usage: node scripts/shade-tool.mjs <levelId>   or   node scripts/shade-tool.mjs --map "row|row|row" [--sun winter]
import { parseLevel } from '../src/logic/level.js';
import { shadeMap, isGroundFor } from '../src/logic/rules.js';
import { stopCount } from '../src/logic/sun.js';

const args = process.argv.slice(2);
let def;
if (args[0] === '--map') {
  def = { id: 'tmp', map: args[1].split('|'), sun: args.includes('--sun') ? args[args.indexOf('--sun') + 1] : 'day' };
  if (!def.map.some((r) => r.includes('D'))) def.map[def.map.length - 1] = def.map.at(-1).replace('.', 'D');
  if (!def.map.some((r) => r.includes('G'))) def.map[0] = def.map[0].replace('.', 'G');
} else {
  const { LEVELS } = await import('../src/content/levels.js');
  def = LEVELS.find((l) => l.id === args[0]);
}
const L = parseLevel(def);
const s = { ...L.start };
const n = stopCount(L);
const blocks = [];
for (let k = 0; k < n; k++) {
  const m = shadeMap(L, { ...s, sun: k });
  const rows = [`stop ${k}`.padEnd(L.W + 2)];
  for (let z = 0; z < L.H; z++) {
    let r = '';
    for (let x = 0; x < L.W; x++) {
      const i = z * L.W + x;
      const t = L.tiles[i];
      if (!isGroundFor(L, s, i)) r += t.ch;
      else r += m[i] ? '▒' : '·';
    }
    rows.push(r.padEnd(L.W + 2));
  }
  blocks.push(rows);
}
for (let r = 0; r < blocks[0].length; r++) console.log(blocks.map((b) => b[r]).join(' '));
