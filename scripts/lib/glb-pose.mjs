// Test helper: pose a GLB's node tree from one of its clips at a time t, in plain JS (no three.js). Handles node TRS or
// matrix, and LINEAR, STEP and CUBICSPLINE samplers for translation, rotation and scale. Matrices are column-major
// Float64Array(16), as in glTF.
import { accessor } from './glb-read.mjs';

export function multiply(a, b) {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}

export function pointOf(m, [x, y, z]) {
  return [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
}

function compose(t, q, s) {
  const [x, y, z, w] = q;
  const m = new Float64Array(16);
  m[0] = (1 - 2 * (y * y + z * z)) * s[0]; m[1] = 2 * (x * y + z * w) * s[0]; m[2] = 2 * (x * z - y * w) * s[0];
  m[4] = 2 * (x * y - z * w) * s[1]; m[5] = (1 - 2 * (x * x + z * z)) * s[1]; m[6] = 2 * (y * z + x * w) * s[1];
  m[8] = 2 * (x * z + y * w) * s[2]; m[9] = 2 * (y * z - x * w) * s[2]; m[10] = (1 - 2 * (x * x + y * y)) * s[2];
  m[12] = t[0]; m[13] = t[1]; m[14] = t[2]; m[15] = 1;
  return m;
}

const normalize = (q) => {
  const l = Math.hypot(...q) || 1;
  return q.map((v) => v / l);
};

function slerp(a, b, u) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const bb = d < 0 ? b.map((v) => -v) : b;
  d = Math.abs(d);
  if (d > 0.9995) return normalize(a.map((v, k) => v + (bb[k] - v) * u));
  const th = Math.acos(d), s = Math.sin(th);
  return a.map((v, k) => (v * Math.sin((1 - u) * th) + bb[k] * Math.sin(u * th)) / s);
}

const decoded = new WeakMap(); // glb -> Map(accessor index -> array), so sampling many times stays quick
function data(glb, index) {
  if (!decoded.has(glb)) decoded.set(glb, new Map());
  const m = decoded.get(glb);
  if (!m.has(index)) m.set(index, accessor(glb, index).array);
  return m.get(index);
}

// a sampler's value at time t (clamped to its keys)
function sample(glb, sampler, t, size, isRotation) {
  const times = data(glb, sampler.input);
  const values = data(glb, sampler.output);
  const cubic = sampler.interpolation === 'CUBICSPLINE';
  const at = (i, part = 1) => { // part: 0 in-tangent, 1 value, 2 out-tangent (cubic only)
    const base = cubic ? (i * 3 + part) * size : i * size;
    return Array.from(values.subarray(base, base + size));
  };
  const n = times.length;
  if (t <= times[0]) return at(0);
  if (t >= times[n - 1]) return at(n - 1);
  let i = 0;
  while (times[i + 1] < t) i++;
  const t0 = times[i], t1 = times[i + 1], dt = t1 - t0, u = (t - t0) / dt;
  if (sampler.interpolation === 'STEP') return at(i);
  if (!cubic) return isRotation ? slerp(at(i), at(i + 1), u) : at(i).map((v, k) => v + (at(i + 1)[k] - v) * u);
  const p0 = at(i), m0 = at(i, 2), p1 = at(i + 1), m1 = at(i + 1, 0);
  const u2 = u * u, u3 = u2 * u;
  const h = [2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u, -2 * u3 + 3 * u2, u3 - u2];
  const out = p0.map((v, k) => h[0] * v + h[1] * dt * m0[k] + h[2] * p1[k] + h[3] * dt * m1[k]);
  return isRotation ? normalize(out) : out;
}

/** World matrices of every named node, with `clipName` (or none, for the rest pose) applied at time t. */
export function poseAt(glb, clipName, t) {
  const { json } = glb;
  const local = json.nodes.map((n) => ({ t: n.translation ?? [0, 0, 0], r: n.rotation ?? [0, 0, 0, 1], s: n.scale ?? [1, 1, 1], m: n.matrix }));
  const clip = clipName ? json.animations.find((a) => a.name === clipName) : null;
  if (clipName && !clip) throw new Error(`no clip ${clipName}`);
  for (const c of clip?.channels ?? []) {
    const L = local[c.target.node], p = c.target.path;
    if (p === 'translation') L.t = sample(glb, clip.samplers[c.sampler], t, 3, false);
    else if (p === 'rotation') L.r = sample(glb, clip.samplers[c.sampler], t, 4, true);
    else if (p === 'scale') L.s = sample(glb, clip.samplers[c.sampler], t, 3, false);
    L.m = undefined;
  }
  const parent = new Map();
  json.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)));
  const world = new Map();
  const worldOf = (i) => {
    if (world.has(i)) return world.get(i);
    const L = local[i];
    const m = L.m ? Float64Array.from(L.m) : compose(L.t, L.r, L.s);
    const w = parent.has(i) ? multiply(worldOf(parent.get(i)), m) : m;
    world.set(i, w);
    return w;
  };
  const out = new Map();
  json.nodes.forEach((n, i) => { if (n.name) out.set(n.name, worldOf(i)); });
  return out;
}
