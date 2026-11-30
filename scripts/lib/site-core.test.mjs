import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitWords, litCount, statementProgress, sectionProgress, onFirstScreen } from '../../assets/site-core.js';

test('anything on the first screen at load is revealed at once, even in the bottom strip', () => {
  assert.equal(onFirstScreen(746, 790, 806), true); // the hero buttons: bottom 12% of the viewport
  assert.equal(onFirstScreen(900, 1000, 806), false); // below the fold: waits for scrolling
  assert.equal(onFirstScreen(-300, -10, 806), false); // already scrolled past
});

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
