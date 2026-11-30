import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitWords, litCount, statementProgress, sectionProgress } from '../../assets/site-core.js';

test('splitWords', () => {
  assert.deepEqual(splitWords('  Two  lines.\nHonest pricing. '), ['Two', 'lines.', 'Honest', 'pricing.']);
});

test('litCount clamps', () => {
  assert.equal(litCount(-1, 10), 0);
  assert.equal(litCount(0.55, 10), 6);
  assert.equal(litCount(2, 10), 10);
});

test('statement starts unlit below the fold and ends lit above it', () => {
  assert.equal(statementProgress(1000, 300, 800), 0);
  assert.equal(statementProgress(-400, 300, 800), 1);
});

test('section progress runs 0 → 1 across the viewport', () => {
  assert.equal(sectionProgress(800, 400, 800), 0);
  assert.equal(sectionProgress(-400, 400, 800), 1);
});
