// Pure maths for the viewfinder scene (no DOM): point sampling, the scan band,
// camera projection, detection timing and the presets each page uses.
// Unit-tested in scripts/lib/scene-core.test.mjs; drawn by assets/scene.js.

/** Deterministic random numbers in [0, 1) (mulberry32). */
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

const FLOOR = -1;
const TAU = Math.PI * 2;

/** Bottle surface (2 units tall at scale 1) standing on the floor, plus its base disc. */
export function sampleBottle(n, { x = 0, z = 0, scale = 1 }, rand) {
  const radius = (y) => {
    if (y < 0.3) return 0.42;
    if (y < 0.62) {
      const u = (y - 0.3) / 0.32;
      return 0.42 - 0.27 * u * u * (3 - 2 * u);
    }
    return y < 0.9 ? 0.15 : 0.17;
  };
  const pts = [];
  while (pts.length < n) {
    const y = -1 + rand() * 2;
    if (rand() * 0.42 > radius(y)) continue; // area-weighted: fewer points where it narrows
    const a = rand() * TAU;
    const r = radius(y) + (rand() - 0.5) * 0.01;
    pts.push([x + scale * r * Math.cos(a), FLOOR + scale * (y + 1), z + scale * r * Math.sin(a)]);
  }
  for (let i = 0; i < n * 0.06; i++) {
    const a = rand() * TAU;
    const r = 0.42 * Math.sqrt(rand());
    pts.push([x + scale * r * Math.cos(a), FLOOR, z + scale * r * Math.sin(a)]);
  }
  return pts;
}

/** Open-bottomed box (w × w footprint, h tall) standing on the floor. */
export function sampleBox(n, { x = 0, z = 0, w = 1, h = 1 }, rand) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const face = Math.floor(rand() * 5);
    const a = (rand() - 0.5) * w;
    const v = rand();
    if (face === 0) pts.push([x + a, FLOOR + h, z + (v - 0.5) * w]);
    else if (face === 1) pts.push([x - w / 2, FLOOR + v * h, z + a]);
    else if (face === 2) pts.push([x + w / 2, FLOOR + v * h, z + a]);
    else if (face === 3) pts.push([x + a, FLOOR + v * h, z - w / 2]);
    else pts.push([x + a, FLOOR + v * h, z + w / 2]);
  }
  return pts;
}

/** Sphere of radius r resting on the floor. */
export function sampleSphere(n, { x = 0, z = 0, r = 0.3 }, rand) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = TAU * rand();
    const ph = Math.acos(2 * rand() - 1);
    pts.push([x + r * Math.sin(ph) * Math.cos(t), FLOOR + r + r * Math.cos(ph), z + r * Math.sin(ph) * Math.sin(t)]);
  }
  return pts;
}

/** Floor dot grid from -ext to ext. */
export function sampleFloor(ext, step = 0.2) {
  const pts = [];
  for (let x = -ext; x <= ext + 1e-6; x += step) for (let z = -ext; z <= ext + 1e-6; z += step) pts.push([x, FLOOR - 0.01, z]);
  return pts;
}

const SCAN_PERIOD = 6; // seconds per cycle
const SCAN_SWEEP = 4.2; // seconds to sweep bottom → top; holds for the rest

/** Height of the scan band at time t (seconds). */
export function scanHeight(t) {
  return -1.05 + 2.1 * Math.min((t % SCAN_PERIOD) / SCAN_SWEEP, 1);
}

/** A moment when everything has been scanned: used for still frames. */
export const STILL_T = 4.6;

/** HH:MM:SS:FF at 30 frames per second. */
export function timecode(t) {
  const frames = Math.floor(t * 30 + 1e-6);
  const pad = (n) => String(n).padStart(2, '0');
  const s = Math.floor(frames / 30);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(frames % 30)}`;
}

/** Perspective camera orbiting the origin; returns point → [screenX, screenY, depth] (depth > 0 faces the camera). */
export function projector({ width, height, yaw, pitch, dist, zoom, cx, cy }) {
  const focal = Math.min(width, height * 1.3) * zoom;
  const [cosY, sinY, cosP, sinP] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  return ([x, y, z]) => {
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y2 = y * cosP - z1 * sinP;
    const z2 = y * sinP + z1 * cosP;
    const s = focal / (dist - z2);
    return [cx + x1 * s, cy - y2 * s, z2];
  };
}

/** [x0, y0, x1, y1] enclosing 2D points. */
export function bounds(points) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

/** A detection box shows once the scan band has passed the object's top. */
export const isDetected = (group, scanY) => scanY > group.top + 0.02;

export const PRESETS = {
  home: {
    groups: [
      { label: 'BOTTLE 0.98', sample: (r) => sampleBottle(1240, { x: -0.9, z: 0.2, scale: 0.7 }, r) },
      { label: 'BOX 0.96', sample: (r) => sampleBox(1400, { x: 0.5, z: -0.3, w: 0.8, h: 0.7 }, r) },
      { label: 'BALL 0.93', sample: (r) => sampleSphere(800, { x: 0.1, z: 0.9, r: 0.32 }, r) },
    ],
    floor: 2.4,
    detections: true,
    contacts: false,
    viewfinder: true,
    layout: { cxF: 0.7, cyF: 0.34, zoom: 0.72, dist: 5.2, narrow: { cxF: 0.5, cyF: 0.26, zoom: 0.95 } },
  },
  physical: {
    groups: [{ label: 'BOTTLE', sample: (r) => sampleBottle(2600, { x: 0, z: 0, scale: 1 }, r) }],
    floor: 1.6,
    detections: false,
    contacts: true,
    viewfinder: true,
    layout: { cxF: 0.5, cyF: 0.47, zoom: 0.95, dist: 4.4 },
  },
  nosignal: {
    groups: [],
    floor: 2.4,
    detections: false,
    contacts: false,
    viewfinder: true,
    label: 'NO SIGNAL',
    layout: { cxF: 0.5, cyF: 0.55, zoom: 0.8, dist: 5.2 },
  },
};
