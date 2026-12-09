// The test helper that poses a GLB's skeleton from one of its clips (scripts/lib/glb-pose.mjs), checked on the
// character's model file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readGlb, accessor } from './glb-read.mjs';
import { poseAt, pointOf, multiply } from './glb-pose.mjs';

const glb = readGlb(readFileSync(new URL('../../demos/character/abang-tapi.glb', import.meta.url)));
const { json } = glb;
const joints = json.skins[0].joints.map((j) => json.nodes[j].name);

test('with no clip, each joint sits where its inverse bind matrix says', () => {
  const pose = poseAt(glb, null, 0);
  const ibm = accessor(glb, json.skins[0].inverseBindMatrices).array;
  joints.forEach((name, i) => {
    const m = multiply(pose.get(name), ibm.subarray(i * 16, i * 16 + 16));
    for (let k = 0; k < 16; k++) {
      assert.ok(Math.abs(m[k] - (k % 5 === 0 ? 1 : 0)) < 1e-4, `${name}: world · inverse bind is not identity at ${k} (${m[k]})`);
    }
  });
});

test('a looping clip poses alike at its start and its end', () => {
  const end = Math.max(...json.animations.find((a) => a.name === 'idle').channels.map((c) => {
    const a = json.animations.find((x) => x.name === 'idle');
    return json.accessors[a.samplers[c.sampler].input].max[0];
  }));
  const a = poseAt(glb, 'idle', 0), b = poseAt(glb, 'idle', end);
  for (const name of joints) {
    const p = pointOf(a.get(name), [0, 0.1, 0]), q = pointOf(b.get(name), [0, 0.1, 0]);
    assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-3, `${name} differs`);
  }
});

test('a clip moves the joints it animates', () => {
  const rest = poseAt(glb, null, 0), wave = poseAt(glb, 'wave', 0.6);
  const p = pointOf(rest.get('hand.R'), [0, 0, 0]), q = pointOf(wave.get('hand.R'), [0, 0, 0]);
  assert.ok(q[1] - p[1] > 0.3, `the waving hand rose only ${q[1] - p[1]} m`);
});
