// The contract between the character's model file (built by scripts/character/build_tapir.py) and its page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { readGlb, accessor } from './glb-read.mjs';
import { poseAt, pointOf } from './glb-pose.mjs';
import { CLIPS, MOVES, OUTFITS, ACCESSORIES, SPRING_CHAINS } from '../../demos/character/character.js';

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

test('the eyes are cartoon eyes: a white, a dark pupil and a shine on each side, and no eyelids', () => {
  assert.equal(nodeByName.get('eyelids'), undefined, 'there should be no eyelids');
  for (const side of [1, -1]) {
    const shades = [];
    for (const p of prims('eyes')) {
      const pos = accessor(glb, p.attributes.POSITION), col = accessor(glb, p.attributes.COLOR_0);
      const k = col.array.length / col.count;
      for (let v = 0; v < pos.count; v++) {
        if (Math.sign(pos.array[v * 3]) === side) shades.push((col.array[v * k] + col.array[v * k + 1] + col.array[v * k + 2]) / 3);
      }
    }
    assert.ok(shades.some((c) => c > 0.8), `eye ${side} has no white`);
    assert.ok(shades.some((c) => c < 0.05), `eye ${side} has no dark pupil`);
  }
});

test('every node has its own name (the page finds parts and bones by name)', () => {
  const seen = new Set();
  for (const n of json.nodes) {
    assert.ok(!seen.has(n.name), `two nodes are called ${n.name}`);
    seen.add(n.name);
  }
});

test('the eyes ride on an upright lids bone at eye height that no clip keys, so the page can squash them to blink', () => {
  assert.equal(rigidJoint('eyes'), 'lids');
  const m = poseAt(glb, null, 0).get('lids'), eyeY = pointOf(m, [0, 0, 0])[1];
  assert.ok(Math.abs(m[5] - 1) < 1e-3 && Math.abs(m[4]) < 1e-3 && Math.abs(m[6]) < 1e-3, 'the lids bone\'s own y axis is not straight up');
  const ys = [];
  for (const p of prims('eyes')) {
    const pos = accessor(glb, p.attributes.POSITION);
    for (let v = 0; v < pos.count; v++) ys.push(pos.array[v * 3 + 1]);
  }
  const mid = (Math.min(...ys) + Math.max(...ys)) / 2;
  assert.ok(Math.abs(eyeY - mid) < 0.01, `the lids bone is at ${eyeY}, the eyes' middle at ${mid}`);
  for (const a of json.animations) {
    for (const c of a.channels) assert.notEqual(json.nodes[c.target.node].name, 'lids', `${a.name} keys the lids`);
  }
});

test('feet have their own bones, and there are 28 joints', () => {
  const joints = jointNames();
  for (const name of ['foot.L', 'foot.R', 'lids']) assert.ok(joints.includes(name), `missing bone ${name}`);
  assert.equal(joints.length, 28);
});

// ---------------------------------------------------------------- the dance, posed in plain JS at 120 samples a second
const clipLength = (name) => {
  const a = json.animations.find((x) => x.name === name);
  return Math.max(...a.channels.map((c) => json.accessors[a.samplers[c.sampler].input].max[0]));
};
const ibm = (name) => {
  const i = jointNames().indexOf(name);
  return accessor(glb, json.skins[0].inverseBindMatrices).array.subarray(i * 16, i * 16 + 16);
};
// each foot's sole: its joint (the ankle) and its toe tip, at (±0.16, 0.04, 0.17) in the rest pose (y up, facing +z)
const TOE = { 'foot.L': pointOf(ibm('foot.L'), [0.16, 0.04, 0.17]), 'foot.R': pointOf(ibm('foot.R'), [-0.16, 0.04, 0.17]) };
// two points on each sole, either side of the foot's long axis (inner, outer), at floor level in the rest pose
const SOLE = {
  'foot.L': [[0.10, 0, 0.08], [0.22, 0, 0.08]].map((q) => pointOf(ibm('foot.L'), q)),
  'foot.R': [[-0.10, 0, 0.08], [-0.22, 0, 0.08]].map((q) => pointOf(ibm('foot.R'), q)),
};
let dance = null;
function danceSamples() {
  if (dance) return dance;
  const length = clipLength('dance'), n = Math.round(length * 120);
  const frames = [];
  for (let i = 0; i <= n; i++) {
    const pose = poseAt(glb, 'dance', (length * i) / n);
    const feet = {};
    for (const f of ['foot.L', 'foot.R']) {
      feet[f] = { heel: pointOf(pose.get(f), [0, 0, 0]), toe: pointOf(pose.get(f), TOE[f]), sole: SOLE[f].map((q) => pointOf(pose.get(f), q)) };
    }
    frames.push({ hips: pointOf(pose.get('hips'), [0, 0, 0]), feet });
  }
  const floor = {};
  for (const f of ['foot.L', 'foot.R']) {
    floor[f] = { heel: Math.min(...frames.map((x) => x.feet[f].heel[1])), toe: Math.min(...frames.map((x) => x.feet[f].toe[1])) };
  }
  const lift = (x, f) => Math.min(x.feet[f].heel[1] - floor[f].heel, x.feet[f].toe[1] - floor[f].toe);
  const planted = (x, f) => x.feet[f].heel[1] < floor[f].heel + 0.005 && x.feet[f].toe[1] < floor[f].toe + 0.005;
  return (dance = { length, frames, lift, planted });
}
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('the dance lasts 4 s and loops', () => {
  const { length, frames } = danceSamples();
  assert.ok(Math.abs(length - 4) <= 0.05, `${length} s`);
  const a = frames[0], b = frames.at(-1);
  assert.ok(gap(a.hips, b.hips) < 0.005, 'the hips end where they started');
  for (const f of ['foot.L', 'foot.R']) assert.ok(gap(a.feet[f].toe, b.feet[f].toe) < 0.005, `${f} ends where it started`);
});

test('the hips sway and bounce', () => {
  const { frames } = danceSamples();
  const range = (k) => Math.max(...frames.map((x) => x.hips[k])) - Math.min(...frames.map((x) => x.hips[k]));
  assert.ok(range(0) >= 0.08, `side to side ${range(0)} m`);
  assert.ok(range(1) >= 0.02, `up and down ${range(1)} m`);
});

test('a planted foot does not slide', () => {
  const { frames, planted } = danceSamples();
  const flat = (p) => [p[0], 0, p[2]];
  for (const f of ['foot.L', 'foot.R']) {
    let start = null;
    frames.forEach((x, i) => {
      if (!planted(x, f)) { start = null; return; }
      if (start === null) { start = x; return; }
      for (const k of ['heel', 'toe']) {
        const d = gap(flat(x.feet[f][k]), flat(start.feet[f][k]));
        assert.ok(d < 0.01, `${f} ${k} slid ${(d * 1000).toFixed(1)} mm by sample ${i}`);
      }
    });
  }
});

test('a planted foot stays flat: no rocking from edge to edge', () => {
  const { frames, planted } = danceSamples();
  for (const f of ['foot.L', 'foot.R']) {
    frames.forEach((x, i) => {
      if (!planted(x, f)) return;
      const [inner, outer] = x.feet[f].sole;
      const tilt = Math.abs(inner[1] - outer[1]);
      assert.ok(tilt < 0.005, `${f} rocks: its sole edges are ${(tilt * 1000).toFixed(1)} mm apart in height at sample ${i}`);
    });
  }
});

test('the free foot taps, and the hop lifts both feet', () => {
  const { frames, lift, planted } = danceSamples();
  const tapL = frames.some((x) => lift(x, 'foot.L') >= 0.025 && planted(x, 'foot.R'));
  const tapR = frames.some((x) => lift(x, 'foot.R') >= 0.025 && planted(x, 'foot.L'));
  assert.ok(tapL && tapR, `taps: left ${tapL}, right ${tapR}`);
  assert.ok(frames.some((x) => lift(x, 'foot.L') >= 0.02 && lift(x, 'foot.R') >= 0.02), 'no hop');
});

test('the build script defines each function once (a second def silently replaces the first for every later call)', () => {
  const py = readFileSync('scripts/character/build_tapir.py', 'utf8');
  const defs = [...py.matchAll(/^def (\w+)\(/gm)].map((m) => m[1]);
  assert.deepEqual(defs.filter((d, i) => defs.indexOf(d) !== i), []);
});
