import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lintStory } from '../../src/logic/story-lint.js';
import { LEVELS } from '../../src/content/levels.js';

const story = JSON.parse(readFileSync(new URL('../../src/content/story.json', import.meta.url)));

test('story package lints clean against the shipped puzzles', () => {
  const { errors, warnings } = lintStory(story, { puzzleIds: LEVELS.map((l) => l.id) });
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test('the linter catches a plant that comes after its payoff', () => {
  const bad = structuredClone(story);
  bad.beats.find((b) => b.id === 'b_1_2_start').pays_off = [{ fact_ref: 'f_dot_stars', plant: 'b_1_3_start' }];
  const { errors } = lintStory(bad);
  assert.ok(errors.some((e) => e.code === 'plant_after_payoff'));
});

test('the linter catches an undeclared plant', () => {
  const bad = structuredClone(story);
  bad.beats.find((b) => b.id === 'b_4_2_end').pays_off.push({ fact_ref: 'f_pale_one', plant: 'b_1_1_end' });
  const { errors } = lintStory(bad);
  assert.ok(errors.some((e) => e.code === 'plant_not_declared'));
});

test('every chapter has a card and every level a chapter', () => {
  for (const l of LEVELS) assert.ok(story.chapters.some((c) => c.id === l.chapter));
});
