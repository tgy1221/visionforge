import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio } from './contrast.mjs';
import { colors, contrastPairs } from './tokens.mjs';

test('black on white is 21:1', () => {
  assert.equal(Math.round(contrastRatio('#000000', '#FFFFFF') * 10) / 10, 21);
});

test('order does not matter', () => {
  assert.equal(contrastRatio('#0B0B0C', '#FF5B1F'), contrastRatio('#FF5B1F', '#0B0B0C'));
});

test('every token pair meets its minimum', () => {
  for (const [fg, bg, min] of contrastPairs) {
    assert.ok(contrastRatio(colors[fg], colors[bg]) >= min, `${fg} on ${bg} is below ${min}:1`);
  }
});

test('ember on paper is below text contrast (stays a fill colour)', () => {
  assert.ok(contrastRatio(colors.ember, colors.paper) < 4.5);
});
