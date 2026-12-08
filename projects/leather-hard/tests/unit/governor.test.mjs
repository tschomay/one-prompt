import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGovernor } from '../../src/render/governor.js';

// Feed a governor frames at `fps` for `seconds`, and return the scale it then renders at.
function run(g, fps, seconds) {
  const dt = 1 / fps;
  for (let t = 0; t < seconds; t += dt) g.tick(dt);
  return g.scale;
}

test('the first seconds after a room builds are not judged', () => {
  const g = createGovernor({ max: 2 });
  assert.equal(run(g, 20, 2), 2);
});

test('steps down one notch after the settle time of slow frames', () => {
  const g = createGovernor({ max: 2 });
  run(g, 30, 2);
  assert.equal(run(g, 30, 2.5), 1.75);
});

test('keeps stepping down to the minimum and no lower', () => {
  const g = createGovernor({ max: 2, min: 1 });
  assert.equal(run(g, 20, 30), 1);
});

test('steps back up only after headroom holds for twice the settle time', () => {
  const g = createGovernor({ max: 2, min: 1 });
  run(g, 20, 30);
  assert.equal(run(g, 60, 3), 1, 'three seconds of headroom are not yet enough');
  assert.equal(run(g, 60, 4), 1.25, 'seven seconds in, one notch back up');
});

test('a single long frame in fast play does not step the scale down', () => {
  const g = createGovernor({ max: 2 });
  run(g, 60, 3);
  g.tick(0.1);
  assert.equal(run(g, 60, 5), 2);
});

test('a new ceiling is never exceeded', () => {
  const g = createGovernor({ max: 2 });
  g.reset(1);
  assert.equal(run(g, 60, 10), 1);
});
