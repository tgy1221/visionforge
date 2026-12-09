// The character's texture maths (demos/character/textures.js): a seeded random source so every visit draws the same
// tiles, the copies a mark needs so a tile wraps, and a seamless weave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng, wrapCopies, weaveHeight } from '../../demos/character/textures.js';

test('rng repeats from a seed and stays in [0, 1)', () => {
  const a = rng(42), b = rng(42), c = rng(43);
  const xs = Array.from({ length: 1000 }, a), ys = Array.from({ length: 1000 }, b), zs = Array.from({ length: 1000 }, c);
  assert.deepEqual(xs, ys);
  assert.notDeepEqual(xs, zs);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  assert.ok(Math.abs(mean - 0.5) < 0.05, `mean ${mean}`);
});

const has = (list, pair) => list.some(([x, y]) => x === pair[0] && y === pair[1]);

test('wrapCopies adds the far-side copies near an edge', () => {
  assert.ok(has(wrapCopies(5, 300, 10, 512), [512, 0]));
  assert.ok(!has(wrapCopies(5, 300, 10, 512), [0, 512]));
  const corner = wrapCopies(5, 5, 10, 512);
  for (const p of [[0, 0], [512, 0], [0, 512], [512, 512]]) assert.ok(has(corner, p), `corner lacks ${p}`);
  assert.ok(has(wrapCopies(508, 300, 10, 512), [-512, 0]));
  assert.deepEqual(wrapCopies(256, 256, 10, 512), [[0, 0]]);
});

test('weave tiles seamlessly and stays in [0, 1]', () => {
  for (let i = 0; i < 200; i++) {
    const x = (i * 37) % 256, y = (i * 91) % 256;
    const h = weaveHeight(x, y, 256, 16);
    assert.ok(h >= 0 && h <= 1, `${h} at ${x},${y}`);
    assert.ok(Math.abs(h - weaveHeight(x + 256, y, 256, 16)) < 1e-9);
    assert.ok(Math.abs(h - weaveHeight(x, y + 256, 256, 16)) < 1e-9);
  }
  // threads rise and fall: not flat
  const hs = Array.from({ length: 64 }, (_, i) => weaveHeight(i * 4, 7, 256, 16));
  assert.ok(Math.max(...hs) - Math.min(...hs) > 0.5);
});
