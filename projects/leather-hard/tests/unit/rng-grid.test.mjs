import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, hashSeed } from '../../src/logic/rng.js';
import { parseMap, findPath, cellCode, isWalkableCell, nearestWalkable, T } from '../../src/logic/grid.js';

test('the seeded RNG replays the same sequence for the same seed', () => {
  const a = makeRng(7);
  const b = makeRng(7);
  const seqA = Array.from({ length: 8 }, () => a.next());
  const seqB = Array.from({ length: 8 }, () => b.next());
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((v) => v >= 0 && v < 1));
  assert.notDeepEqual(makeRng(8).next(), makeRng(7).next());
});

test('range, int and pick stay in bounds and cover their domain', () => {
  const r = makeRng(3);
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    const n = r.int(5);
    assert.ok(n >= 0 && n < 5);
    seen.add(n);
    const v = r.range(2, 3);
    assert.ok(v >= 2 && v < 3);
    assert.ok(['a', 'b', 'c'].includes(r.pick(['a', 'b', 'c'])));
  }
  assert.equal(seen.size, 5);
});

test('hashSeed is stable and depends on every part', () => {
  assert.equal(hashSeed('1-1', 1, 0), hashSeed('1-1', 1, 0));
  assert.notEqual(hashSeed('1-1', 1, 0), hashSeed('1-1', 1, 1));
  assert.notEqual(hashSeed('1-1', 1, 0), hashSeed('1-2', 1, 0));
});

const SMALL = ['#####', '#S..#', '#.#.#', '#...#', '#####'];

test('parseMap rejects uneven rows and unknown glyphs', () => {
  assert.throws(() => parseMap(['###', '##']), /wide/);
  assert.throws(() => parseMap(['###', '#?#', '###']), /unknown map glyph/);
});

test('parseMap finds the start, exit, floors and spawns', () => {
  const g = parseMap(['#####', '#S.X#', '#####']);
  assert.deepEqual(g.start, { x: 1, z: 1 });
  assert.deepEqual(g.exit, { x: 3, z: 1 });
  assert.equal(g.floors.length, 3, 'start, floor and exit are all walkable');
  assert.equal(cellCode(g, -1, 0), T.SOLID, 'outside the map is solid');
  assert.equal(isWalkableCell(g, 0, 0), false);
});

test('findPath walks 8-way around walls and never through them', () => {
  const g = parseMap(SMALL);
  const path = findPath(g, 1, 1, 3, 3);
  assert.ok(Array.isArray(path) && path.length > 0);
  for (const c of path) assert.ok(isWalkableCell(g, c.x, c.z), `path crosses a wall at ${c.x},${c.z}`);
  assert.deepEqual(path[path.length - 1], { x: 3, z: 3 });
});

test('findPath refuses to cut a corner between two walls', () => {
  const g = parseMap(['####', '#.##', '##.#', '####']);
  assert.equal(findPath(g, 1, 1, 2, 2), null);
});

test('findPath returns an empty route to the start cell and null to a wall', () => {
  const g = parseMap(SMALL);
  assert.deepEqual(findPath(g, 1, 1, 1, 1), []);
  assert.equal(findPath(g, 1, 1, 0, 0), null);
});

test('nearestWalkable snaps to a floor cell within reach, or to nothing', () => {
  const g = parseMap(SMALL);
  const near = nearestWalkable(g, 0.2, 0.5, 0.4);
  assert.ok(near === null || isWalkableCell(g, Math.floor(near.x), Math.floor(near.z)));
  assert.equal(nearestWalkable(g, 0.2, 0.2, 0.05), null);
});
