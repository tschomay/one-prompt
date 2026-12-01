import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEVEL_LIST } from '../../src/content/levels.js';
import { compileLevel, tryMove, isGoal } from '../../src/logic/rules.js';
import { solve } from '../../src/logic/solver.js';
import { lintStory } from '../../src/logic/story-lint.js';

test('every level replays its own shortest solution to the goal', () => {
  for (const L of LEVEL_LIST) {
    const lv = compileLevel(L.def);
    const p = solve(lv);
    assert.ok(p, `${L.id} unsolvable`);
    let st = lv.start;
    for (const m of p) { const r = tryMove(lv, st, m.e, m.to); assert.ok(r.ok, `${L.id}: ${r.reason}`); st = r.next; }
    assert.ok(isGoal(lv, st), L.id);
  }
});

test('the story lints clean against the boards', () => {
  const story = JSON.parse(fs.readFileSync(new URL('../../src/content/story.json', import.meta.url)));
  const { errors } = lintStory(story, { levels: LEVEL_LIST.map((L) => L.def) });
  assert.deepEqual(errors, []);
});

test('the linter catches a prop named in dialogue that is not on the board', () => {
  const story = JSON.parse(fs.readFileSync(new URL('../../src/content/story.json', import.meta.url)));
  const b = story.beats.find((x) => x.id === 'b_1_2_start');
  b.lines.push({ who: 'gran', text: 'And mind the bakery hatch.' });
  b.mentions.push('boat');
  const { errors } = lintStory(story, { levels: LEVEL_LIST.map((L) => L.def) });
  assert.ok(errors.some((e) => e.code === 'name_not_on_board'));
  assert.ok(errors.some((e) => e.code === 'mention_not_on_board'));
});
