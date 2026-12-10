// The character's texture maths (demos/character/textures.js): a seeded random source so every visit draws the same
// tiles, the copies a mark needs so a tile wraps, and a seamless weave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng, wrapCopies, weaveHeight, drawTiles } from '../../demos/character/textures.js';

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

// a stand-in 2D canvas that accepts every drawing call
const ctx = () => new Proxy({}, {
  get: (t, k) => (k in t ? t[k]
    : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
    : k === 'createRadialGradient' ? () => ({ addColorStop() {} })
    : () => {}),
});

test('drawTiles draws every tile the look uses, each in its own turn, so the page never stalls on them all at once', async () => {
  const saved = globalThis.document;
  let made = 0;
  globalThis.document = { createElement: () => { made++; return { getContext: ctx }; } };
  try {
    const seen = [];
    const tiles = await drawTiles(1221, async () => seen.push(made));
    assert.deepEqual(Object.keys(tiles).sort(), ['badge', 'braid', 'fur', 'peel', 'velvet', 'weave']);
    assert.deepEqual(seen, [0, 1, 2, 3, 4, 5], 'a pause before each tile, none drawn two to a turn');
    assert.equal(made, 6);
  } finally {
    globalThis.document = saved;
  }
});
