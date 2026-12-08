import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS, roomById } from '../../src/logic/rooms.js';
import { createRoomState, respawnState, step, snapshot, squishable, DT, BASE, ASSIST, cfg } from '../../src/logic/sim.js';

const room = (id) => roomById(id);
const first = (state, kind) => state.enemies.find((e) => e.kind === kind);

test('the same room, seed and commands replay to the same snapshot', () => {
  const cmds = [[0, [{ type: 'walk', x: 4.5, z: 2.5 }]], [120, [{ type: 'dodge', dx: 1, dz: 0 }]]];
  const run = () => {
    const state = createRoomState(room('2-B'), { seed: 11 });
    const script = new Map(cmds);
    for (let i = 0; i < 600; i++) step(state, script.get(i) ?? []);
    return JSON.stringify(snapshot(state));
  };
  assert.equal(run(), run());
});

test('a different seed changes a seeded boss pattern', () => {
  // Ash's glaze lines are drawn from the seeded RNG; record every line as it is drawn.
  const trace = (seed) => {
    const state = createRoomState(room('3-B'), { seed });
    const ash = first(state, 'ash');
    const drawn = [];
    let seen = 0;
    for (let i = 0; i < 900; i++) {
      step(state, []);
      while (seen < ash.lashCount) {
        seen += 1;
        const l = state.lashes[state.lashes.length - 1];
        drawn.push({ axis: l.axis, pos: l.pos });
      }
    }
    return JSON.stringify(drawn);
  };
  assert.ok(JSON.parse(trace(1)).length > 0, 'Ash lashes within 15 s');
  assert.notEqual(trace(1), trace(2));
});

test('the assist config keeps the base numbers it does not override', () => {
  const normal = cfg(false);
  const assisted = cfg(true);
  assert.equal(normal.squishRange, BASE.squishRange);
  assert.equal(assisted.lumps, ASSIST.lumps);
  assert.equal(assisted.squishRange, BASE.squishRange);
  assert.equal(normal.lumps, 3);
  assert.equal(assisted.lumps, 5);
});

test('squishable: slumps always, bisque only while wet, bosses only while wet, Ash also while she inspects', () => {
  const s = createRoomState(room('1-3'), { seed: 1 });
  const bisque = first(s, 'bisque');
  bisque.wetT = 0;
  assert.equal(squishable(s, bisque), false);
  bisque.wetT = 1;
  assert.equal(squishable(s, bisque), true);

  const a = createRoomState(room('3-B'), { seed: 1 });
  const ash = first(a, 'ash');
  ash.wetT = 0;
  ash.state = 'move';
  assert.equal(squishable(a, ash), false);
  ash.state = 'inspect';
  assert.equal(squishable(a, ash), true);
});

test('a normal-mode boss hit uses up the wet; an assisted hit leaves it wet for the window', () => {
  for (const assist of [false, true]) {
    const s = createRoomState(room('1-B'), { seed: 1, assist });
    const dish = first(s, 'dish');
    dish.wetT = 3;
    const hp = dish.hp;
    for (let i = 0; i < 240 && dish.hp === hp; i++) step(s, i === 0 ? [{ type: 'attack', id: dish.id }] : []);
    assert.equal(dish.hp, hp - 1, `assist=${assist}: one squish takes one hit point`);
    if (assist) assert.ok(dish.wetT > 0, 'assist keeps the boss wet');
    else assert.equal(dish.wetT, 0, 'normal mode uses up the wet');
  }
});

test('the exit opens once every must enemy in a clear room is dead', () => {
  const s = createRoomState(room('1-1'), { seed: 1 });
  assert.equal(s.exitOpen, false);
  for (const e of s.enemies) if (e.must) e.alive = false;
  step(s, []);
  assert.equal(s.exitOpen, true);
});

test('run and kiln rooms start with the exit open', () => {
  for (const r of ROOMS.filter((x) => x.clear === 'run' || x.clear === 'kiln')) {
    assert.equal(createRoomState(r, { seed: 1 }).exitOpen, true, r.id);
  }
});

test('standing on a kiln tile after the Warden wins the kiln room', () => {
  const s = createRoomState(room('4-K'), { seed: 1 });
  s.player.x = 4.5;
  s.player.z = 8.5;
  step(s, []);
  assert.equal(s.status, 'won');
});

test('a crack restarts from the checkpoint with full lumps and one more death', () => {
  const s = createRoomState(room('1-1'), { seed: 1 });
  s.player.lumps = 0;
  s.status = 'dead';
  const next = respawnState(s);
  assert.equal(next.status, 'play');
  assert.equal(next.deaths, s.deaths + 1);
  assert.equal(next.player.lumps, next.C.lumps);
});

test('the sim advances by the fixed step', () => {
  const s = createRoomState(room('1-1'), { seed: 1 });
  step(s, []);
  step(s, []);
  assert.ok(Math.abs(s.t - 2 * DT) < 1e-9);
});
