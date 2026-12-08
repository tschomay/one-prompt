import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyGesture, pullPower, GESTURE } from '../../src/input/gestures.js';

test('a short, quick touch is a tap', () => {
  assert.equal(classifyGesture({ px: 5, ms: 100 }), 'tap');
  assert.equal(classifyGesture({ px: GESTURE.tapPx, ms: GESTURE.tapMs }), 'tap');
});

test('a touch that moves past the tap radius but is too slow to be a swipe is nothing', () => {
  assert.equal(classifyGesture({ px: 20, ms: 100 }), 'none');
  assert.equal(classifyGesture({ px: 30, ms: 250 }), 'none');
});

test('a quick flick of 36 px or more is a swipe (the dodge)', () => {
  assert.equal(classifyGesture({ px: 40, ms: 200 }), 'swipe');
  assert.equal(classifyGesture({ px: GESTURE.swipePx, ms: GESTURE.swipeMs }), 'swipe');
});

test('a slow drag of 40 px or more, held past 300 ms, is a pull (the sling)', () => {
  assert.equal(classifyGesture({ px: 40, ms: 320 }), 'pull');
  assert.equal(classifyGesture({ px: 60, ms: 500 }), 'pull');
});

test('the Damp cloth widens the swipe window to 450 ms, so a 350 ms flick is a dodge', () => {
  assert.equal(classifyGesture({ px: 60, ms: 350 }), 'pull');
  assert.equal(classifyGesture({ px: 60, ms: 350, assist: true }), 'swipe');
  assert.equal(classifyGesture({ px: 60, ms: 500, assist: true }), 'pull');
});

test('a long press without movement does nothing', () => {
  assert.equal(classifyGesture({ px: 2, ms: 900 }), 'none');
});

test('pull power grows with the pull, and is clamped to 0..1', () => {
  assert.equal(pullPower(0), 0);
  assert.equal(pullPower(GESTURE.pullMaxPx / 2), 0.5);
  assert.equal(pullPower(9999), 1);
  assert.equal(pullPower(-5), 0);
});
