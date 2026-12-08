import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoomState } from '../../src/logic/sim.js';
import { roomById } from '../../src/logic/rooms.js';
import { hintFor, threatText } from '../../src/logic/hints.js';

test('tier 1 names a telegraph on the floor in plain words', () => {
  const s = createRoomState(roomById('1-1'));
  const slump = s.enemies.find((e) => e.kind === 'slump');
  assert.ok(slump, 'room 1-1 has a slump');
  slump.state = 'windup';
  assert.match(threatText(s), /slump squats before it lunges/);
});

test('tier 2 draws a route to the next target; tier 3 names the next move', () => {
  const s = createRoomState(roomById('1-1'));
  const two = hintFor(s, 2);
  assert.ok(Array.isArray(two.route) && two.route.length > 1, 'a route with more than one point');
  assert.match(hintFor(s, 3).text, /^Next: /);
});

test('hints read the room and never change it', () => {
  const s = createRoomState(roomById('2-B'));
  const before = JSON.stringify(s.enemies.map((e) => [e.x, e.z, e.state]));
  for (const tier of [1, 2, 3]) hintFor(s, tier);
  assert.equal(JSON.stringify(s.enemies.map((e) => [e.x, e.z, e.state])), before);
  assert.equal(s.step, 0);
});
