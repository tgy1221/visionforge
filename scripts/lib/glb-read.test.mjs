import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latheGlb } from './glb.mjs';
import { readGlb, accessor } from './glb-read.mjs';

test('readGlb returns the JSON chunk and accessor reads POSITION', () => {
  const glb = readGlb(latheGlb({ profile: [[0, 0], [1, 0], [1, 2]], segments: 8, color: [1, 1, 1, 1] }));
  assert.equal(glb.json.asset.version, '2.0');
  const pos = accessor(glb, glb.json.meshes[0].primitives[0].attributes.POSITION);
  assert.equal(pos.count, 27);
  assert.equal(pos.size, 3);
  assert.ok(pos.array instanceof Float32Array);
  assert.equal(pos.array.length, 81);
  // the first ring sits at y = 0, the last ring at y = 2
  assert.equal(pos.array[1], 0);
  assert.equal(pos.array[pos.array.length - 2], 2);
});

test('accessor reads 16-bit indices as integers', () => {
  const glb = readGlb(latheGlb({ profile: [[0, 0], [1, 0], [1, 2]], segments: 8, color: [1, 1, 1, 1] }));
  const idx = accessor(glb, glb.json.meshes[0].primitives[0].indices);
  assert.equal(idx.size, 1);
  assert.equal(idx.count, 2 * 8 * 6);
  assert.ok(Math.max(...idx.array) < 27);
});

test('accessor turns normalised unsigned bytes into 0..1 and honours byteStride', () => {
  // a hand-made GLB: one VEC4 of normalised bytes [255, 0, 51, 0] stored with a 8-byte stride (2 elements)
  const json = {
    asset: { version: '2.0' },
    accessors: [{ bufferView: 0, componentType: 5121, normalized: true, count: 2, type: 'VEC4' }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 16, byteStride: 8 }],
    buffers: [{ byteLength: 16 }],
  };
  const bin = Buffer.from([255, 0, 51, 0, 9, 9, 9, 9, 0, 255, 0, 0, 9, 9, 9, 9]);
  const j = Buffer.from(JSON.stringify(json));
  const jpad = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12);
  head.write('glTF', 0, 'latin1');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + jpad.length + 8 + bin.length, 8);
  const c0 = Buffer.alloc(8);
  c0.writeUInt32LE(jpad.length, 0);
  c0.writeUInt32LE(0x4e4f534a, 4);
  const c1 = Buffer.alloc(8);
  c1.writeUInt32LE(bin.length, 0);
  c1.writeUInt32LE(0x004e4942, 4);
  const a = accessor(readGlb(Buffer.concat([head, c0, jpad, c1, bin])), 0);
  assert.equal(a.size, 4);
  assert.equal(a.count, 2);
  assert.deepEqual([...a.array].map((v) => Math.round(v * 100) / 100), [1, 0, 0.2, 0, 0, 1, 0, 0]);
});

test('readGlb refuses a file that is not a GLB', () => {
  assert.throws(() => readGlb(Buffer.from('not a glb at all, sorry')), /not a GLB/);
});
