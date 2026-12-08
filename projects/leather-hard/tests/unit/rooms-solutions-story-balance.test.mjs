import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ROOMS } from '../../src/logic/rooms.js';
import { parseMap, findPath, isWalkableCell } from '../../src/logic/grid.js';
import { replayRoom } from '../../src/logic/replay.js';
import { BEATS, PLANTS, HIDDEN, TILE_PROPS, TRIGGERS, SILENT_ROOMS } from '../../src/logic/story.js';
import { lintStory } from '../../src/logic/story-lint.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const solutions = JSON.parse(readFileSync(new URL('../../src/logic/solutions.json', import.meta.url), 'utf8'));
const BOSS_GLYPH = { dish: 'D', vase: 'V', ash: 'A', warden: 'W' };

test('every room has unique id, a valid clear kind, and the right size', () => {
  const ids = new Set();
  for (const r of ROOMS) {
    assert.ok(!ids.has(r.id), `duplicate id ${r.id}`);
    ids.add(r.id);
    assert.ok(['clear', 'boss', 'run', 'kiln'].includes(r.clear), `${r.id} clear`);
    assert.equal(r.map.length, 9, `${r.id} is 9 tall`);
    for (const row of r.map) assert.equal(row.length, 11, `${r.id} row is 11 wide`);
  }
});

test('every room has one start, and an exit or a kiln mouth to reach', () => {
  for (const r of ROOMS) {
    const grid = parseMap(r.map);
    assert.ok(grid.start, `${r.id} has a start`);
    if (r.clear === 'kiln') assert.ok(grid.kiln, `${r.id} has a kiln mouth`);
    else assert.ok(grid.exit, `${r.id} has an exit`);
  }
});

test('boss rooms place their boss glyph; the kiln places the Warden', () => {
  for (const r of ROOMS.filter((x) => x.boss)) {
    const glyph = BOSS_GLYPH[r.boss];
    assert.ok(glyph, `${r.id} boss kind known`);
    assert.ok(r.map.some((row) => row.includes(glyph)), `${r.id} places ${r.boss}`);
  }
});

test('every rib glyph has a facing entry, and every entry sits on a rib glyph', () => {
  for (const r of ROOMS) {
    const glyphs = [];
    r.map.forEach((row, z) => [...row].forEach((ch, x) => { if (ch === 'r') glyphs.push(`${x},${z}`); }));
    const entries = r.ribs.map((rib) => `${rib.x},${rib.z}`);
    assert.deepEqual([...entries].sort(), [...glyphs].sort(), `${r.id} ribs match its r glyphs`);
    for (const rib of r.ribs) assert.ok(rib.facing === 'x' || rib.facing === 'z', `${r.id} facing`);
  }
});

test('every room is reachable from its start to its exit or kiln mouth', () => {
  for (const r of ROOMS) {
    const grid = parseMap(r.map);
    const goal = r.clear === 'kiln' ? grid.kiln : grid.exit;
    const path = findPath(grid, grid.start.x, grid.start.z, goal.x, goal.z);
    assert.ok(Array.isArray(path) && path.length > 0, `${r.id} can be walked`);
    for (const c of path) assert.ok(isWalkableCell(grid, c.x, c.z));
  }
});

test('every room has a stored reference solution for its seed', () => {
  for (const r of ROOMS) {
    const sol = solutions.rooms[r.id];
    assert.ok(sol, `${r.id} has a solution`);
    assert.equal(sol.assist, false);
    assert.ok(Array.isArray(sol.moves) && sol.moves.length > 0, `${r.id} has moves`);
  }
});

test('every reference solution replays to a win with no crack', () => {
  for (const r of ROOMS) {
    const result = replayRoom(r, solutions.rooms[r.id]);
    assert.equal(result.won, true, `${r.id} replays to a win (${result.reason ?? 'won'})`);
  }
});

test('the story package passes every lint rule', () => {
  const problems = lintStory({
    rooms: ROOMS, beats: BEATS, plants: PLANTS, hidden: HIDDEN, tileProps: TILE_PROPS, silentRooms: SILENT_ROOMS, triggers: TRIGGERS,
  });
  assert.deepEqual(problems, []);
});

const lintWith = (patch) => {
  const beats = JSON.parse(JSON.stringify(BEATS));
  patch(beats);
  return lintStory({
    rooms: ROOMS, beats, plants: PLANTS, hidden: HIDDEN, tileProps: TILE_PROPS, silentRooms: SILENT_ROOMS, triggers: TRIGGERS,
  });
};

test('lint catches a payoff before its plant', () => {
  const problems = lintWith((b) => { b[0].payoffs.push('P1'); });
  assert.ok(problems.some((p) => p.includes('plant_after_payoff')), problems.join('\n'));
});

test('lint catches a hidden fact said before its reveal', () => {
  const problems = lintWith((b) => { b[0].lines.push('I\'m not ready to be set.'); });
  assert.ok(problems.some((p) => p.includes('hidden_fact_leaked')), problems.join('\n'));
});

test('lint catches a plant that never pays off', () => {
  const problems = lintWith((b) => { for (const beat of b) beat.payoffs = beat.payoffs.filter((n) => n !== 'P3'); });
  assert.ok(problems.some((p) => p.includes('dropped_setup')), problems.join('\n'));
});

test('lint catches a prop the room does not have', () => {
  const problems = lintWith((b) => { b[0].props.push('kiln-door'); });
  assert.ok(problems.some((p) => p.includes('story_board')), problems.join('\n'));
});

test('lint catches a room with no beat that is not marked silent', () => {
  const problems = lintWith((b) => b.splice(b.findIndex((x) => x.room === '4-K'), 3));
  assert.ok(problems.some((p) => p.includes('room_coverage')), problems.join('\n'));
});

test('lint catches an undeclared payoff', () => {
  const problems = lintWith((b) => { b[b.length - 1].payoffs.push('P9'); });
  assert.ok(problems.some((p) => p.includes('plant_not_declared')), problems.join('\n'));
});

test('the balance script meets every difficulty target', () => {
  const run = spawnSync(process.execPath, [`${ROOT}scripts/balance.mjs`, '12'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout.slice(-1200) + run.stderr);
  assert.match(run.stdout, /all targets met/);
});
