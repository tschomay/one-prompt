import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { BEATS, PLANTS, DEATH_TIPS, byWhen } from '../../src/content/story.js';
import { DEPTHS } from '../../src/logic/depths.js';

test('story lint passes: plants paid, named things on screen, lines short', () => {
  const r = spawnSync('node', [fileURLToPath(new URL('../../scripts/lint-story.mjs', import.meta.url))], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('every depth has a spoken intro and the finale has three ember beats and an ending', () => {
  for (const d of DEPTHS) assert.ok(byWhen(d.n, 'intro'), `intro for ${d.n}`);
  for (const k of ['ember1', 'ember2', 'ember3']) assert.ok(byWhen(12, k), k);
  assert.ok(byWhen(null, 'ending') && byWhen(null, 'ending2') && byWhen(null, 'ending3'));
  assert.ok(PLANTS.length >= 5 && Object.keys(DEATH_TIPS).length >= 10 && BEATS.length > 30);
});
