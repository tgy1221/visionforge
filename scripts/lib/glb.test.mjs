import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latheGlb } from './glb.mjs';

test('latheGlb makes a valid GLB', () => {
  const b = latheGlb({ profile: [[0, 0], [1, 0], [1, 2]], segments: 8, color: [1, 1, 1, 1] });
  assert.equal(b.toString('latin1', 0, 4), 'glTF');
  assert.equal(b.readUInt32LE(4), 2);
  assert.equal(b.readUInt32LE(8), b.length);
  const jlen = b.readUInt32LE(12);
  assert.equal(b.readUInt32LE(16), 0x4e4f534a);
  const json = JSON.parse(b.toString('utf8', 20, 20 + jlen));
  assert.equal(json.meshes.length, 1);
  const pos = json.accessors[json.meshes[0].primitives[0].attributes.POSITION];
  assert.equal(pos.count, 27);
  assert.ok(pos.min && pos.max);
  assert.deepEqual(json.materials[0].pbrMetallicRoughness.baseColorFactor, [1, 1, 1, 1]);
});
