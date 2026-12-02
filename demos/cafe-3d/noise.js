// Seeded random numbers and tiling value noise for the code-drawn textures (no three.js import, unit-tested).

// mulberry32: a small fast seeded generator, values in [0, 1).
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const wrap = (i, p) => (p ? ((i % p) + p) % p : i);

// Value noise in [0, 1]. With an integer `period`, it repeats every `period` units in x and y
// (or `periodY` in y), so a texture drawn over one period tiles without a seam. 0 = no repeat.
export function makeNoise(seed) {
  const r = rng(seed);
  const perm = new Uint8Array(512);
  const vals = new Float64Array(256);
  for (let i = 0; i < 256; i++) {
    perm[i] = i;
    vals[i] = r();
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const at = (ix, iy) => vals[perm[(perm[ix & 255] + iy) & 255]];

  return (x, y, period = 0, periodY = period) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = fade(x - x0);
    const fy = fade(y - y0);
    const xa = wrap(x0, period);
    const xb = wrap(x0 + 1, period);
    const ya = wrap(y0, periodY);
    const yb = wrap(y0 + 1, periodY);
    const top = at(xa, ya) + (at(xb, ya) - at(xa, ya)) * fx;
    const bottom = at(xa, yb) + (at(xb, yb) - at(xa, yb)) * fx;
    return top + (bottom - top) * fy;
  };
}

// Fractal sum of octaves, normalised to [0, 1]. Each octave doubles the frequency and the period,
// so the sum still tiles on the base period.
export function fbm(noise, x, y, { octaves = 4, period = 0, periodY = period, gain = 0.5 } = {}) {
  return fbmP(noise, x, y, octaves, period, periodY, gain);
}

// The same, with positional arguments: no object per call, for per-pixel loops.
export function fbmP(noise, x, y, octaves = 4, period = 0, periodY = period, gain = 0.5) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(x * f, y * f, period * f, periodY * f);
    norm += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / norm;
}

// Sample fn(u, v) on a gw×gh grid, to be read back with sampleField. Smooth noise fields are cheap
// this way: a few thousand noise calls instead of one per pixel. With wrapY (the default) the grid
// tiles in both directions; with wrapY off, the rows span v = 0..1 and reads clamp at top and bottom.
export function makeField(gw, gh, fn, wrapY = true) {
  const data = new Float32Array(gw * gh);
  const rows = wrapY ? gh : gh - 1;
  for (let y = 0; y < gh; y++) {
    const v = y / rows;
    for (let x = 0; x < gw; x++) data[y * gw + x] = fn(x / gw, v);
  }
  return { gw, gh, wrapY, data };
}

// Bilinear read of a field at u, v in [0, 1]; u always wraps.
export function sampleField({ gw, gh, wrapY, data }, u, v) {
  const x = u * gw;
  let x0 = Math.floor(x);
  const fx = x - x0;
  x0 = ((x0 % gw) + gw) % gw;
  const x1 = (x0 + 1) % gw;
  let y0;
  let y1;
  let fy;
  if (wrapY) {
    const y = v * gh;
    y0 = Math.floor(y);
    fy = y - y0;
    y0 = ((y0 % gh) + gh) % gh;
    y1 = (y0 + 1) % gh;
  } else {
    const y = Math.min(Math.max(v, 0), 1) * (gh - 1);
    y0 = Math.min(Math.floor(y), gh - 2);
    fy = y - y0;
    y1 = y0 + 1;
  }
  const a = data[y0 * gw + x0];
  const b = data[y0 * gw + x1];
  const c = data[y1 * gw + x0];
  const d = data[y1 * gw + x1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
