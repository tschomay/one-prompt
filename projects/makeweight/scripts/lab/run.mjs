// node scripts/lab/run.mjs <specs-file> <id[,id…]> <seconds> [seed] [prefix]
// Runs the reach-based generator (gen2.mjs) for each puzzle id and writes out/<prefix><id>.{json,txt}.
import fs from 'node:fs';
import { generate2 } from './gen2.mjs';
import { render } from './gen.mjs';
import { K } from './skel.mjs';
const [file, idsArg, secs = '120', seed = '7', prefix = ''] = process.argv.slice(2);
const S = (await import('./' + file)).default;
fs.mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
for (const id of idsArg.split(',')) {
  const spec = { ...S[id], id, skeletons: S[id].sk.map((n) => K[n]) };
  const t0 = Date.now();
  const { best, tried } = generate2(spec, { iters: 1e9, seconds: +secs, seed: +seed, keep: 8 });
  const txt = `== ${id} ${spec.tier} band ${spec.minLen}-${spec.maxLen}: tried ${tried}, kept ${best.length} (${((Date.now() - t0) / 1000).toFixed(0)}s)\n` + best.map(render).join('\n');
  fs.writeFileSync(new URL(`./out/${prefix}${id}.txt`, import.meta.url), txt);
  fs.writeFileSync(new URL(`./out/${prefix}${id}.json`, import.meta.url), JSON.stringify(best.map((b) => ({ def: b.def, a: b.a, score: b.score })), null, 1));
  console.log(txt.split('\n')[0]);
}
