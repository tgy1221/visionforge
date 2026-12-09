// The contract between the character's model file (built by scripts/character/build_tapir.py) and its page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { readGlb, accessor } from './glb-read.mjs';
import { CLIPS, MOVES, OUTFITS, ACCESSORIES, SPRING_CHAINS, EYES } from '../../demos/character/character.js';

const FILE = new URL('../../demos/character/abang-tapi.glb', import.meta.url);
const glb = readGlb(readFileSync(FILE));
const { json } = glb;
const nodeByName = new Map(json.nodes.map((n, i) => [n.name, { ...n, index: i }]));
const jointNames = () => json.skins[0].joints.map((j) => json.nodes[j].name);
const prims = (name) => json.meshes[nodeByName.get(name).mesh].primitives;

test('file is at most 600 KB', () => {
  assert.ok(statSync(FILE).size <= 600 * 1024, `${statSync(FILE).size} bytes`);
});

test('has exactly one skin with at most 32 joints, and at most 8 materials', () => {
  assert.equal(json.skins?.length, 1);
  assert.ok(json.skins[0].joints.length <= 32, `${json.skins[0].joints.length} joints`);
  assert.ok((json.materials?.length ?? 0) <= 8, `${json.materials?.length} materials`);
});

test('skeleton has every bone the page needs', () => {
  const joints = new Set(jointNames());
  for (const name of [...SPRING_CHAINS.flat(), 'head', 'hand.L', 'hand.R', 'hips', 'lids']) {
    assert.ok(joints.has(name), `missing bone ${name}`);
  }
});

test('clips are exactly the moves the page plays, with sensible lengths', () => {
  const names = json.animations.map((a) => a.name).sort();
  assert.deepEqual(names, [...CLIPS].sort());
  for (const m of MOVES) assert.ok(CLIPS.includes(m.id), `move ${m.id} has no clip`);
  const length = (a) => Math.max(...a.channels.map((c) => json.accessors[a.samplers[c.sampler].input].max[0]));
  for (const a of json.animations) {
    assert.ok(a.channels.length >= 10, `${a.name} moves only ${a.channels.length} channels`);
    const [lo, hi] = a.name === 'idle' || a.name === 'dance' ? [2, 6] : [1, 4];
    const t = length(a);
    assert.ok(t >= lo && t <= hi, `${a.name} lasts ${t} s`);
  }
});

test('spring bones carry no keyframes', () => {
  const springs = new Set(SPRING_CHAINS.flat());
  for (const a of json.animations) {
    for (const c of a.channels) {
      assert.ok(!springs.has(json.nodes[c.target.node].name), `${a.name} animates ${json.nodes[c.target.node].name}`);
    }
  }
});

test('every accessory is a mesh node, and outfits only show accessories', () => {
  for (const name of ACCESSORIES) {
    assert.ok(nodeByName.get(name)?.mesh !== undefined, `no mesh node ${name}`);
  }
  for (const o of OUTFITS) for (const name of o.show) assert.ok(ACCESSORIES.includes(name), `${o.id} shows ${name}`);
});

test('body has 3,000–6,000 triangles and vertex colours', () => {
  const ps = prims('body');
  const tris = ps.reduce((s, p) => s + accessor(glb, p.indices).count / 3, 0);
  assert.ok(tris >= 3000 && tris <= 6000, `${tris} triangles`);
  assert.ok(ps.every((p) => p.attributes.COLOR_0 !== undefined), 'body has no COLOR_0');
});

test('skin weights sum to 1 on every skinned vertex', () => {
  for (const mesh of json.meshes) {
    for (const p of mesh.primitives) {
      if (p.attributes.WEIGHTS_0 === undefined) continue;
      const w = accessor(glb, p.attributes.WEIGHTS_0);
      for (let v = 0; v < w.count; v++) {
        const s = w.array[v * 4] + w.array[v * 4 + 1] + w.array[v * 4 + 2] + w.array[v * 4 + 3];
        assert.ok(Math.abs(s - 1) <= 0.01, `${mesh.name} vertex ${v} weights sum to ${s}`);
      }
    }
  }
});

test('accessories are rigid: one joint per part, weight 1', () => {
  for (const name of ACCESSORIES) {
    const joints = new Set();
    for (const p of prims(name)) {
      assert.ok(p.attributes.WEIGHTS_0 !== undefined, `${name} is not skinned`);
      const w = accessor(glb, p.attributes.WEIGHTS_0), j = accessor(glb, p.attributes.JOINTS_0);
      for (let v = 0; v < w.count; v++) {
        let best = 0;
        for (let k = 1; k < 4; k++) if (w.array[v * 4 + k] > w.array[v * 4 + best]) best = k;
        assert.ok(w.array[v * 4 + best] >= 0.99, `${name} vertex ${v} is blended`);
        joints.add(j.array[v * 4 + best]);
      }
    }
    assert.equal(joints.size, 1, `${name} follows ${joints.size} joints`);
  }
});

test('he stands about 1.6 m tall', () => {
  const pos = json.accessors[prims('body')[0].attributes.POSITION];
  const h = pos.max[1] - pos.min[1];
  assert.ok(h >= 1.4 && h <= 1.9, `${h} m`);
});

// the one joint a rigid part follows (weight 1 on every vertex), or null if it is blended
function rigidJoint(name) {
  const joints = new Set();
  for (const p of prims(name)) {
    const w = accessor(glb, p.attributes.WEIGHTS_0), j = accessor(glb, p.attributes.JOINTS_0);
    for (let v = 0; v < w.count; v++) {
      let best = 0;
      for (let k = 1; k < 4; k++) if (w.array[v * 4 + k] > w.array[v * 4 + best]) best = k;
      if (w.array[v * 4 + best] < 0.99) return null;
      joints.add(j.array[v * 4 + best]);
    }
  }
  return joints.size === 1 ? jointNames()[[...joints][0]] : null;
}

test('eyes carry UVs, with the pupil pole at the front', () => {
  const ps = prims('eyes');
  assert.ok(ps.every((p) => p.attributes.TEXCOORD_0 !== undefined), 'eyes have no TEXCOORD_0');
  // each eye turns a little outward, so compare its two poles: the end at EYES.frontV must face forward (+z)
  for (const side of [1, -1]) {
    const ends = { front: [], back: [] };
    for (const p of ps) {
      const pos = accessor(glb, p.attributes.POSITION), uv = accessor(glb, p.attributes.TEXCOORD_0);
      for (let v = 0; v < pos.count; v++) {
        if (Math.sign(pos.array[v * 3]) !== side) continue;
        const d = Math.abs(uv.array[v * 2 + 1] - EYES.frontV);
        if (d < 0.1) ends.front.push(pos.array[v * 3 + 2]);
        else if (d > 0.9) ends.back.push(pos.array[v * 3 + 2]);
      }
    }
    const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
    assert.ok(ends.front.length && ends.back.length, `eye ${side} has no vertices near its poles`);
    assert.ok(mean(ends.front) > mean(ends.back) + 0.03, `eye ${side}: the v = ${EYES.frontV} end is not at the front`);
  }
});

test('lids are their own rigid part on a lids bone that no clip keys', () => {
  assert.ok(nodeByName.get('lids')?.mesh !== undefined, 'no mesh node lids');
  assert.equal(rigidJoint('lids'), 'lids');
  for (const a of json.animations) {
    for (const c of a.channels) assert.notEqual(json.nodes[c.target.node].name, 'lids', `${a.name} keys the lids`);
  }
});

test('feet have their own bones, and there are 28 joints', () => {
  const joints = jointNames();
  for (const name of ['foot.L', 'foot.R', 'lids']) assert.ok(joints.includes(name), `missing bone ${name}`);
  assert.equal(joints.length, 28);
});
