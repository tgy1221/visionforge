import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { LANGS, SCREENS, MEDIA, episode, ending, shouldAutoplay } from '../../demos/ads/ads.js';
import { overBudget } from './media-rules.mjs';

const EXPECTED = [
  ...['bm', 'zh', 'en'].map((l) => `media/ep1-${l}.mp4`),
  ...['bm', 'zh', 'en'].map((l) => `media/ep1-${l}.vtt`),
  ...['bm', 'zh', 'en'].map((l) => `media/ep1-mall-${l}.mp4`),
  ...['a', 'b', 'c'].map((c) => `media/open-${c}.mp4`),
  'media/cny.mp4', 'media/cny.vtt', 'media/end-setup.mp4', 'media/end-setup.vtt',
  'media/end-a.mp4', 'media/end-b.mp4', 'media/end-a.vtt', 'media/end-b.vtt',
  'media/preview.mp4',
  ...['ep1', 'cny', 'end', 'preview', 'character', 'story-1', 'story-2', 'story-3'].map((n) => `media/${n}.webp`),
  'media/cup.glb',
];

test('MEDIA is the 30-path list', () => {
  assert.equal(MEDIA.length, 30);
  assert.deepEqual(MEDIA, EXPECTED);
});
test('every MEDIA file exists and is within budget', () => {
  const files = MEDIA.map((p) => {
    const path = `demos/ads/${p}`;
    assert.ok(existsSync(path), `${path} missing`);
    return { path, size: statSync(path).size };
  });
  assert.deepEqual(overBudget(files), []);
});
test('episode() paths are listed; phone has same-lang track, mall none', () => {
  for (const lang of LANGS) for (const screen of SCREENS) {
    const e = episode(lang, screen);
    assert.ok(MEDIA.includes(e.video));
    if (screen === 'phone') { assert.ok(MEDIA.includes(e.track)); assert.match(e.track, new RegExp(`-${lang}\\.vtt$`)); }
    else assert.equal(e.track, null);
  }
});
test('unknown lang/screen throw', () => {
  assert.throws(() => episode('fr', 'phone'));
  assert.throws(() => episode('en', 'tv'));
});
test('ending() maps choices', () => {
  assert.equal(ending('kopi').video, 'media/end-a.mp4');
  assert.equal(ending('teh').video, 'media/end-b.mp4');
  assert.ok(MEDIA.includes(ending('kopi').track));
  assert.throws(() => ending('milo'));
});
test('ending() throws for inherited object keys, not just unknown words', () => {
  for (const key of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) assert.throws(() => ending(key), /unknown ending/, key);
});
test('shouldAutoplay follows reduced-motion', () => {
  assert.equal(shouldAutoplay((q) => ({ matches: q === '(prefers-reduced-motion: no-preference)' })), true);
  assert.equal(shouldAutoplay(() => ({ matches: false })), false);
});
