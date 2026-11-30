import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rng,
  sampleBottle,
  scanHeight,
  STILL_T,
  timecode,
  projector,
  bounds,
  isDetected,
  PRESETS,
} from '../../assets/scene-core.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`);

test('scan sweeps, holds, repeats', () => {
  near(scanHeight(0), -1.05);
  near(scanHeight(4.2), 1.05);
  near(scanHeight(5.5), 1.05);
  near(scanHeight(6), -1.05);
});

test('still frame is fully scanned', () => near(scanHeight(STILL_T), 1.05));

test('timecode', () => {
  assert.equal(timecode(0), '00:00:00:00');
  assert.equal(timecode(6.5), '00:00:06:15');
  assert.equal(timecode(3661), '01:01:01:00');
});

test('samplers are deterministic and stand on the floor', () => {
  const a = sampleBottle(500, { x: 0, z: 0, scale: 1 }, rng(1));
  const b = sampleBottle(500, { x: 0, z: 0, scale: 1 }, rng(1));
  assert.deepEqual(a, b);
  assert.ok(a.every(([, y]) => y >= -1 && y <= 1));
});

test('presets stay within the point budget', () => {
  for (const [name, p] of Object.entries(PRESETS)) {
    const n = p.groups.reduce((s, g) => s + g.sample(rng(7)).length, 0);
    assert.ok(n <= 3600, `${name} has ${n}`);
  }
});

test('nosignal has no objects; home has three labelled detections', () => {
  assert.equal(PRESETS.nosignal.groups.length, 0);
  assert.deepEqual(
    PRESETS.home.groups.map((g) => g.label),
    ['BOTTLE 0.98', 'BOX 0.96', 'BALL 0.93'],
  );
});

test('detection appears only once the band passes the top', () => {
  assert.equal(isDetected({ top: 0.4 }, 0.41), false);
  assert.equal(isDetected({ top: 0.4 }, 0.43), true);
});

test('projector puts the origin at the chosen centre and bounds encloses points', () => {
  const p = projector({ width: 800, height: 600, yaw: 0.3, pitch: -0.3, dist: 5, zoom: 0.8, cx: 400, cy: 250 });
  const [sx, sy] = p([0, 0, 0]);
  near(sx, 400);
  near(sy, 250);
  assert.deepEqual(bounds([[3, 9], [1, 4], [7, 2]]), [1, 2, 7, 9]);
});
