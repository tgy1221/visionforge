import { test } from 'node:test';
import assert from 'node:assert/strict';
import { videoProblems, overBudget, MEDIA_BUDGET } from './media-rules.mjs';

const MB = 2 ** 20;
const KB = 2 ** 10;

test('autoplay without muted is a problem', () => {
  const p = videoProblems('<video autoplay playsinline preload="none" src="a.mp4"></video>');
  assert.equal(p.length, 1);
  assert.match(p[0], /autoplay without muted/);
});

test('unmuted video without captions is a problem', () => {
  const p = videoProblems('<video playsinline preload="metadata" src="a.mp4"></video>');
  assert.equal(p.length, 1);
  assert.match(p[0], /no captions track/);
});

test('missing playsinline is a problem', () => {
  const p = videoProblems('<video muted preload="metadata" src="a.mp4"></video>');
  assert.equal(p.length, 1);
  assert.match(p[0], /playsinline/);
});

test('preload other than none/metadata is a problem', () => {
  const p = videoProblems('<video muted playsinline preload="auto" src="a.mp4"></video>');
  assert.equal(p.length, 1);
  assert.match(p[0], /preload/);
});

test('a well-formed muted looping autoplay video passes', () => {
  assert.deepEqual(videoProblems('<video muted autoplay loop playsinline preload="none" src="a.mp4"></video>'), []);
});

test('an unmuted video with a captions track passes', () => {
  assert.deepEqual(
    videoProblems('<video playsinline preload="metadata" src="a.mp4"><track kind="captions" src="a.vtt" srclang="en"></video>'),
    [],
  );
});

test('over-size mp4 and webp are reported by path', () => {
  const a = overBudget([{ path: 'demos/ads/media/x.mp4', size: 5 * MB }]);
  assert.equal(a.length, 1);
  assert.match(a[0], /x\.mp4/);
  const b = overBudget([{ path: 'demos/ads/media/p.webp', size: 200 * KB }]);
  assert.equal(b.length, 1);
  assert.match(b[0], /p\.webp/);
});

test('glb over 3 MB is reported', () => {
  assert.equal(overBudget([{ path: 'assets/m.glb', size: 3 * MB + 1 }]).length, 1);
});

test('demos/ads/ folder total over 40 MB is reported once', () => {
  const files = Array.from({ length: 11 }, (_, i) => ({ path: `demos/ads/media/v${i}.mp4`, size: 3.9 * MB }));
  const p = overBudget(files);
  assert.equal(p.length, 1);
  assert.match(p[0], /demos\/ads\//);
});

test('files within budget pass', () => {
  assert.deepEqual(
    overBudget([{ path: 'demos/ads/a.mp4', size: 1 * MB }, { path: 'demos/ads/b.webp', size: 100 * KB }]),
    [],
  );
});

test('budget constants', () => {
  assert.equal(MEDIA_BUDGET.folders['demos/ads/'], 40 * MB);
});
