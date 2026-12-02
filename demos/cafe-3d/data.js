// Kopi Contoh in 3D — everything the scene says or tunes, with no three.js import
// (unit-tested in scripts/cafe3d.test.mjs). Menu and hours mirror demos/cafe/index.html.

export const MENU = [
  { name: 'Kopi O', note: 'Dark roast, local beans', price: 'RM 3.50' },
  { name: 'Kaya butter toast', note: 'House kaya, charcoal-toasted', price: 'RM 6.00' },
  { name: 'Flat white', note: 'Single origin, oat milk available', price: 'RM 11.00' },
  { name: 'Half-boiled eggs', note: 'Two eggs, soy and white pepper', price: 'RM 4.50' },
  { name: 'Pandan chiffon', note: 'Baked every morning', price: 'RM 7.50' },
  { name: 'Iced teh tarik', note: 'Pulled to order', price: 'RM 5.00' },
];

export const HOURS = [
  { days: 'Monday', time: '7.30am – 6pm' },
  { days: 'Tuesday', time: 'Closed' },
  { days: 'Wednesday – Friday', time: '7.30am – 6pm' },
  { days: 'Saturday – Sunday', time: '8am – 8pm' },
];

// Metres; +x along the front street, +z toward the street and camera, +y up.
// Azimuth 0° looks at the shop from the front (+z); positive turns toward the side street (+x).
export const CAMERA = {
  fov: 30,
  target: [-0.6, 3.5, -1.8],
  home: { azimuthDeg: 28, polarDeg: 71, distance: 28.5 },
  minAzimuthDeg: -50,
  maxAzimuthDeg: 75,
  minPolarDeg: 52,
  maxPolarDeg: 84,
  minDistance: 11,
  maxDistance: 34,
  intro: { from: { azimuthDeg: 6, polarDeg: 86, distance: 14 }, seconds: 3.5 },
};

export const HOTSPOTS = [
  { id: 'menu', label: 'Menu' },
  { id: 'kopi', label: 'Pull a kopi' },
  { id: 'hours', label: 'Opening hours' },
];

export const DEFAULT_MOOD = 'dusk';

export const MOODS = {
  dusk: {
    label: 'Rainy dusk',
    sky: { top: '#121831', horizon: '#5b4a6c' },
    fog: { color: '#262a42', near: 20, far: 65 },
    sun: { color: '#7d92cc', intensity: 0.35, position: [-15, 14, 4] },
    hemi: { sky: '#4b5788', ground: '#1e1916', intensity: 0.36 },
    interior: { color: '#ffb46a', intensity: 1.5, fill: 1 },
    lantern: 1.2,
    streetLamp: 1,
    rain: true,
    wetness: 1,
    exposure: 1,
    props: { chairsUp: false, cat: false, dust: false },
  },
  morning: {
    label: 'Sunny morning',
    sky: { top: '#76a9dd', horizon: '#f3dbb6' },
    fog: { color: '#e6d9c3', near: 30, far: 95 },
    sun: { color: '#ffd9a0', intensity: 3.4, position: [-16, 11, 5] },
    hemi: { sky: '#cfe3ff', ground: '#8a7660', intensity: 0.6 },
    interior: { color: '#ffd7a0', intensity: 0.35, fill: 0.5 },
    lantern: 0.15,
    streetLamp: 0,
    rain: false,
    wetness: 0.1,
    exposure: 1,
    props: { chairsUp: false, cat: false, dust: true },
  },
  night: {
    label: 'Night',
    sky: { top: '#04060d', horizon: '#191c33' },
    fog: { color: '#0a0c17', near: 16, far: 55 },
    sun: { color: '#6f86c9', intensity: 0.22, position: [-13, 16, 3] },
    hemi: { sky: '#26304f', ground: '#120e0c', intensity: 0.2 },
    interior: { color: '#ffb060', intensity: 1, fill: 0 },
    lantern: 0.9,
    streetLamp: 1.6,
    rain: false,
    wetness: 0.55,
    exposure: 0.95,
    props: { chairsUp: true, cat: true, dust: false },
  },
};

// Picked per device in perf.js; ?quality=low|mid|high overrides.
export const QUALITY = {
  low: { maxDpr: 1, rainDrops: 500, shadowMapSize: 512, photo: 'low', textureSize: 512 },
  mid: { maxDpr: 1.5, rainDrops: 1200, shadowMapSize: 1024, photo: 'low', textureSize: 1024 },
  high: { maxDpr: 2, rainDrops: 2500, shadowMapSize: 2048, photo: 'high', textureSize: 1024 },
};

// CC0 photo textures from Poly Haven, layered over the code-drawn ones after the first frame
// (Yuan approved the download 2026-12-02). Files: textures/<id>-<map>-<size>.webp. `code` is the code
// texture each replaces or adds relief to; `metres` is the photo's real-world size.
const SIZES = { high: 1024, low: 512 };
export const PHOTO_TEXTURES = [
  { id: 'wood', code: 'wood', maps: ['color', 'normal'], normalStrength: 0.8, metres: [1.5, 1.5], sizes: SIZES, source: 'https://polyhaven.com/a/wood_table_001', licence: 'CC0' },
  // Normal map only: the code still draws the painted dado, damp and flaking paint.
  { id: 'plaster', code: 'plaster', maps: ['normal'], normalOn: ['plaster', 'plasterUpper', 'column', 'neighbourUpper'], normalStrength: 0.6, metres: [1, 1], sizes: SIZES, source: 'https://polyhaven.com/a/white_plaster_02', licence: 'CC0' },
  { id: 'roof', code: 'roof', maps: ['color', 'normal'], normalStrength: 1, metres: [2.5, 2.5], sizes: SIZES, source: 'https://polyhaven.com/a/clay_roof_tiles_02', licence: 'CC0' },
  // The code surface map stays: it carries the puddle mask for the wet road.
  { id: 'asphalt', code: 'asphalt', maps: ['color', 'normal'], normalStrength: 0.7, metres: [2.1, 2.1], sizes: SIZES, source: 'https://polyhaven.com/a/clean_asphalt', licence: 'CC0' },
];
