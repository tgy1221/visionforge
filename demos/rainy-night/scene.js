// The rainy-night shophouse as plain numbers: every Gaussian splat is placed by these builders, and main.js hands
// them to Spark. No three.js and no DOM here, so node can test the scene (scripts/rainy-night.test.mjs).
// Splats are unlit, so light is painted in: warm falloff from the open shop, neon cores with faint halos (a glow
// without post-processing), and reflections made by mirroring each bright splat under a see-through wet street.

export const TIERS = {
  low: { step: 0.065, streetStep: 0.085, drops: 700, maxDpr: 1.5 },
  mid: { step: 0.05, streetStep: 0.06, drops: 1100, maxDpr: 1.75 },
  high: { step: 0.04, streetStep: 0.05, drops: 1800, maxDpr: 2 },
};

// the street runs past the farthest home view, so the sign's reflection always lands on a puddle
export const STREET_FAR = 15;
export const SIGN = { x: 0, y: 2.3, z: 1.27 };   // the centre of the main neon sign
export const CAMERA = {
  target: [0, 0.4, 1.4], fovDeg: 50, azimuthDeg: 14, polarDeg: 80,
  minDistance: 4, maxDistance: 15, maxAzimuthDeg: 42, minPolarDeg: 62, maxPolarDeg: 88,
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rad = (d) => (d * Math.PI) / 180;

// far enough that the shop front and its side sign fit across the screen, with a margin for the side-on view
// and the sway; never closer than the composed laptop view
export function homeDistance(aspect) {
  const fit = 3.0 / (Math.tan(rad(CAMERA.fovDeg / 2)) * aspect);
  return clamp(Math.max(6.2, fit), CAMERA.minDistance, CAMERA.maxDistance);
}

// a view (azimuth from +z toward +x, polar from straight up) to a point around the target
export function cameraPosition({ azimuthDeg, polarDeg, distance }) {
  const [tx, ty, tz] = CAMERA.target, a = rad(azimuthDeg), p = rad(polarDeg);
  return [tx + distance * Math.sin(p) * Math.sin(a), ty + distance * Math.cos(p), tz + distance * Math.sin(p) * Math.cos(a)];
}

export function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, e = (t) => t * t * (3 - 2 * t);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * e(fx) + (c - a) * e(fy) + (a - b - c + d) * e(fx) * e(fy);
}

// warm light from the open shop front, falling off with distance
const shopGlow = (x, y, z) => {
  const dx = Math.max(0, Math.abs(x) - 0.9), dy = Math.max(0, Math.abs(y - 1.1) - 0.85), dz = Math.max(0, z);
  return Math.exp(-(dx * dx + dy * dy + dz * dz) * 1.4);
};

// put(x, y, z, sx, sy, sz, r, g, b, a) places a splat; lit(...) places one that also shows in the wet street
export function buildHouse(put, lit, step) {
  const s = step * 0.5;                        // splat size vs spacing: smaller shows dots, bigger blurs
  for (let x = -2.2; x <= 2.2; x += step) for (let y = 0; y <= 3.4; y += step) {
    const shop = Math.abs(x) < 0.9 && y > 0.2 && y < 1.95;
    const win = Math.abs(Math.abs(x) - 1.05) < 0.38 && y > 2.55 && y < 3.15;
    if (shop) {
      // inside the kopitiam: a warm wall, a dark counter, a round marble table top
      const counter = y > 0.2 && y < 0.95 && x > -0.3, table = Math.hypot((x + 0.5) * 2.2, (y - 0.75) * 6) < 0.9;
      const k = 0.55 + noise(x * 3, y * 3) * 0.25;
      if (counter) put(x, y, -0.35, s, s, 0.01, 0.32 * k, 0.18 * k, 0.09 * k, 1);
      else if (table) put(x, y, -0.2, s, s, 0.01, 0.9, 0.86, 0.78, 1);
      else lit(x, y, -0.45, s, s, 0.01, 1.0 * k, 0.66 * k, 0.32 * k, 1);
      continue;
    }
    if (win) {
      // timber shutters upstairs; the right-hand one is ajar with a lamp behind it
      const slat = Math.floor(y * 25) % 2;
      if (x > 0 && slat) lit(x, y, -0.02, s, s, 0.01, 0.95, 0.62, 0.3, 1);
      else put(x, y, 0.01, s, s, 0.01, 0.16, 0.1, 0.07, 1);
      continue;
    }
    const g = shopGlow(x, y, 0.3), n = 0.75 + noise(x * 2.4, y * 2.4) * 0.35 + (hash(x * 50, y * 50) - 0.5) * 0.08;
    const band = y > 2.05 && y < 2.2;           // the green band under the upper floor
    const base = band ? [0.08, 0.2, 0.15] : [0.16, 0.2, 0.22];
    put(x, y, 0, s, s, 0.012, (base[0] + g * 0.55) * n, (base[1] + g * 0.33) * n, (base[2] + g * 0.12) * n, 1);
  }
  // the five-foot way: a raised tiled walkway under the overhang, warm near the door
  for (let x = -2.2; x <= 2.2; x += step) for (let z = 0; z <= 1.2; z += step) {
    const g = shopGlow(x, 0.15, z), tile = (Math.floor(x / 0.2) + Math.floor(z / 0.2)) & 1 ? 1 : 0.9;
    put(x, 0.15, z, s, 0.006, s, (0.2 + g * 0.7) * tile, (0.17 + g * 0.45) * tile, (0.15 + g * 0.2) * tile, 1);
  }
  // kerb, two round columns, the overhang slab and its front edge
  for (let x = -2.2; x <= 2.2; x += step) for (let y = 0; y <= 0.15; y += step) put(x, y, 1.2, s, s, 0.01, 0.22, 0.22, 0.24, 1);
  for (const cx of [-2.05, 2.05]) for (let y = 0.15; y <= 2.2; y += step) for (let a = 0; a < 6.28; a += 0.45) {
    const g = shopGlow(cx, y, 1.1) * 0.6;
    put(cx + Math.cos(a) * 0.12, y, 1.1 + Math.sin(a) * 0.12, 0.03, s, 0.03, 0.2 + g, 0.23 + g * 0.6, 0.24 + g * 0.3, 1);
  }
  for (let x = -2.2; x <= 2.2; x += step) for (let z = 0; z <= 1.25; z += step) put(x, 2.2, z, s, 0.01, s, 0.1, 0.11, 0.13, 1);
  for (let x = -2.2; x <= 2.2; x += step) for (let y = 2.2; y <= 2.4; y += step) put(x, y, 1.25, s, s, 0.01, 0.12, 0.13, 0.15, 1);
}

// signs: [{ points: [[u, v] in -0.5..0.5], cx, cy, z, width, height, col: [r, g, b], tube? }], points from text on a canvas;
// tube is the coloured glass radius (thinner for dense glyphs, or the strokes run together)
export function buildNeon(put, lit, signs, rand) {
  for (const { points, cx, cy, z, width, height, col, tube = 0.016 } of signs) {
    for (const [u, v] of points) {
      const x = cx + u * width, y = cy + v * height;
      lit(x, y, z, 0.007, 0.007, 0.004, 1, 0.92, 0.96, 1);                                   // white-hot core
      put(x, y, z + 0.002, tube, tube, 0.004, col[0], col[1], col[2], 0.7);                  // coloured tube
      if (rand() < 0.18) lit(x, y, z + 0.01, 0.11, 0.11, 0.02, col[0], col[1], col[2], 0.05);  // faint halo = glow
    }
  }
}

// the wet street: dark asphalt, a little see-through where damp and mostly see-through in puddles, then every outside
// light mirrored to (x, -y, z) below it, so a reflection shows wherever the sight line lands, strongest in a puddle
export function buildStreet(put, lights, step, far, rand) {
  const s = step * 0.5;
  for (let x = -3.2; x <= 3.2; x += step) for (let z = 1.2; z <= far; z += step) {
    const wet = noise(x * 1.3 + 4, z * 1.6) > 0.5, n = 0.7 + noise(x * 6, z * 6) * 0.5, g = shopGlow(x, 0, z) * 0.5;
    put(x, 0, z, s, 0.004, s, (0.05 + g * 0.4) * n, (0.055 + g * 0.25) * n, (0.07 + g * 0.1) * n, wet ? 0.28 : 0.8);
  }
  for (const [x, y, z, sx, sy, sz, r, g, b, a] of lights) {
    if (z < -0.1) continue;                    // the shop interior is hidden from the street by the facade
    put(x, -y - 0.02, z, sx * 1.4, sy * (1.5 + rand() * 3), sz, r * 0.8, g * 0.8, b * 0.8, Math.min(1, a * 0.9));
  }
}
