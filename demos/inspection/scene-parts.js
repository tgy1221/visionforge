// The still parts of the 3D sorting scene (three.js): the lights, the AOI machine at the back, its belt, the two trays
// with their signs, the 24 boards and the atlas of their drawings. scene3d.js puts them together and moves the boards.
import * as THREE from 'three';
import { COLS, ROWS, PITCH, BOARD, TRAY_X, TRAY_Z, signText } from './layout.js';
import { boardSvg } from './draw.js';

export const TRAYS = ['people', 'cleared'];
const SHADOW_SIZE = { mid: 1024, high: 2048 }; // the low tier draws no shadows
const RIM_COLOUR = { people: '#62cc86', cleared: '#5b6068' };
const SIGN_INK = { people: '#62cc86', cleared: '#d4d8dd' };
const AMBER = '#ffb020';
const LAMP_GREEN = '#62cc86'; // a calm "running" light; amber is kept for missed defects
const ATLAS = { cols: 6, rows: 4 }; // one tile per board

// Sizes in tray units: a slot is PITCH.x by PITCH.z, a board BOARD.w by BOARD.d and BOARD.h thick
export const TRAY_W = COLS * PITCH.x, TRAY_D = ROWS * PITCH.z; // inside of a tray
export const RIM = { t: 0.08, h: 0.16 };
export const FLOOR_Y = 0.04; // top of a tray's floor, where the boards lie
export const MACHINE = { w: 3.2, h: 1.4, d: 1.4, z: -3.5 };
export const MACHINE_FRONT = MACHINE.z + MACHINE.d / 2;
export const BELT = { w: 1, h: 0.12, from: MACHINE_FRONT - 0.3, to: 0 }; // from inside the machine to between the trays
const MARK = { frame: 0.12, stick: 0.7, ball: 0.14 }; // a missed board: frame margin, stick height, ball radius

// The camera looks down at the front from ELEV above it (scene3d.js); the signs stand square to it
export const ELEV = Math.PI / 4, SIN = Math.sin(ELEV), COS = Math.cos(ELEV);

// A sign stands in front of each tray, far enough forward that it never covers the front row
export const SIGN = { w: 4.4, h: 1.1, z: TRAY_Z + TRAY_D / 2 + 1.14 };
SIGN.y = 0.03 + (SIGN.h / 2) * COS; // its bottom edge just above the floor

const solid = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
const mesh = (geometry, material, { cast = true, receive = true } = {}) => {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
};

/** A board's top: a plane whose UVs pick tile `i` of the atlas, the drawing's top edge towards the machine. */
function tileGeometry(i) {
  const geo = new THREE.PlaneGeometry(BOARD.w, BOARD.d).rotateX(-Math.PI / 2);
  const col = i % ATLAS.cols, row = Math.floor(i / ATLAS.cols);
  const inset = 0.01; // a hair inside the tile, so a neighbour never bleeds in at small sizes
  const u0 = (col + inset) / ATLAS.cols, u1 = (col + 1 - inset) / ATLAS.cols;
  const v0 = 1 - (row + 1 - inset) / ATLAS.rows, v1 = 1 - (row + inset) / ATLAS.rows; // the canvas's top row is v = 1
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0));
  return geo;
}

/** A flat rectangular frame lying on the floor: outer size w × d, hole wi × di. */
function frameGeometry(w, d, wi, di) {
  const rect = (path, hw, hd) => path.moveTo(-hw, -hd).lineTo(hw, -hd).lineTo(hw, hd).lineTo(-hw, hd).closePath();
  const shape = rect(new THREE.Shape(), w / 2, d / 2);
  shape.holes.push(rect(new THREE.Path(), wi / 2, di / 2));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

/** One board drawing as a decoded image. */
async function picture(svg) {
  const img = new Image();
  const loaded = new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('A board drawing did not load'));
  });
  loaded.catch(() => {}); // awaited only if decode() is refused
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  try {
    await img.decode();
  } catch {
    await loaded; // some browsers refuse decode() for SVG; the load event still works there
  }
  return img;
}

function addLights(scene, tier, shadows) {
  scene.add(new THREE.HemisphereLight('#eef2f6', '#3a3f46', 1.2)); // a soft fill: light sky, dark floor
  const key = new THREE.DirectionalLight('#fff4e6', 2.4); // the key, from the right and high up
  key.position.set(7, 11, 4);
  if (shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(SHADOW_SIZE[tier], SHADOW_SIZE[tier]);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
  }
  scene.add(key);
}

// A plain grey box with a dark opening for the belt and a small green status light. No text, no logo.
function addMachine(scene) {
  const body = mesh(new THREE.BoxGeometry(MACHINE.w, MACHINE.h, MACHINE.d), solid('#8b929b', 0.5));
  body.position.set(0, MACHINE.h / 2, MACHINE.z);
  const opening = new THREE.Mesh(new THREE.PlaneGeometry(BELT.w + 0.3, 0.5), new THREE.MeshBasicMaterial({ color: '#0a0b0d' }));
  opening.position.set(0, 0.27, MACHINE_FRONT + 0.002);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshStandardMaterial({ color: LAMP_GREEN, emissive: LAMP_GREEN, emissiveIntensity: 1 }));
  lamp.position.set(MACHINE.w / 2 - 0.35, MACHINE.h - 0.3, MACHINE_FRONT + 0.05);
  scene.add(body, opening, lamp);
}

// A dark strip with two side rails, from the machine's opening to between the trays, ending in a roller
function addBelt(scene) {
  const len = BELT.to - BELT.from, z = (BELT.from + BELT.to) / 2;
  const belt = mesh(new THREE.BoxGeometry(BELT.w, BELT.h, len), solid('#2c3036', 0.85));
  belt.position.set(0, BELT.h / 2, z);
  const steel = solid('#5b6068', 0.5);
  const railGeo = new THREE.BoxGeometry(0.05, BELT.h + 0.05, len);
  for (const sx of [-1, 1]) {
    const rail = mesh(railGeo, steel);
    rail.position.set(sx * (BELT.w / 2 + 0.025), (BELT.h + 0.05) / 2, z);
    scene.add(rail);
  }
  const roller = mesh(new THREE.CylinderGeometry(BELT.h / 2, BELT.h / 2, BELT.w, 16), steel);
  roller.rotation.z = Math.PI / 2;
  roller.position.set(0, BELT.h / 2, BELT.to);
  scene.add(belt, roller);
}

// A shallow tray: a dark floor and a rim in the tray's colour (green to people, grey cleared)
function addTray(scene, tray, floorMat) {
  const g = new THREE.Group();
  g.position.set(TRAY_X[tray], 0, TRAY_Z);
  const outerW = TRAY_W + 2 * RIM.t, outerD = TRAY_D + 2 * RIM.t;
  const floor = mesh(new THREE.BoxGeometry(outerW, FLOOR_Y, outerD), floorMat);
  floor.position.y = FLOOR_Y / 2;
  const rim = solid(RIM_COLOUR[tray], 0.5);
  const long = new THREE.BoxGeometry(outerW, RIM.h, RIM.t), short = new THREE.BoxGeometry(RIM.t, RIM.h, TRAY_D);
  for (const s of [-1, 1]) {
    const a = mesh(long, rim), b = mesh(short, rim);
    a.position.set(0, RIM.h / 2, s * (TRAY_D + RIM.t) / 2);
    b.position.set(s * (TRAY_W + RIM.t) / 2, RIM.h / 2, 0);
    g.add(a, b);
  }
  g.add(floor);
  scene.add(g);
}

/** A tray's sign; returns draw(n), which redraws it only when the count changes. Both signs share one text size, the
 * one that fits the longest text. */
function addSign(scene, renderer, tray, tier, textures) {
  const c = document.createElement('canvas');
  c.width = tier === 'low' ? 256 : 512;
  c.height = c.width / 4;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  textures.push(texture);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(SIGN.w, SIGN.h), new THREE.MeshBasicMaterial({ map: texture }));
  m.rotation.x = -ELEV; // square to the camera
  m.position.set(TRAY_X[tray], SIGN.y, SIGN.z);
  scene.add(m);
  let shown = -1;
  return (n) => {
    if (shown === n) return;
    shown = n;
    const g = c.getContext('2d'), w = c.width, h = c.height;
    const font = (px) => `700 ${px}px system-ui, sans-serif`;
    let size = Math.round(h * 0.56);
    g.font = font(size);
    while (g.measureText(signText('people', 24)).width > w * 0.9 && size > 8) g.font = font(--size);
    g.fillStyle = '#1f2226';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#343940';
    g.lineWidth = Math.max(2, h * 0.03);
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
    g.fillStyle = SIGN_INK[tray];
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(signText(tray, n), w / 2, h / 2);
    texture.needsUpdate = true;
  };
}

// Under the scene, an invisible floor that only shows the shadows (mid and high tiers)
function addShadowFloor(scene) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.receiveShadow = true;
  scene.add(floor);
}

/** Everything that never moves: the lights, the machine, the belt, both trays and the shadow floor. Returns each tray's
 * sign as draw(n). Textures it makes go into `textures`, for dispose. */
export function addSet(scene, renderer, { tier, shadows, textures }) {
  addLights(scene, tier, shadows);
  addMachine(scene);
  addBelt(scene);
  const trayFloor = solid('#2a2e34', 0.8);
  const signs = {};
  for (const tray of TRAYS) {
    addTray(scene, tray, trayFloor);
    signs[tray] = addSign(scene, renderer, tray, tier, textures);
  }
  if (shadows) addShadowFloor(scene);
  return signs;
}

/** Each board: a thin green slab with its drawing on top, and the missed marks (hidden until it is missed): an amber
 * frame on the floor just larger than the board, and the marker, an amber stick with a ball standing above its
 * neighbours. The marker's origin is the board's top, so it grows upwards when it pulses. Returns, per board id,
 * { group, marks, marker, hits } (hits: the meshes a tap can hit), and the material that gets the atlas. */
export function addBoards(scene, boards) {
  const slab = new THREE.BoxGeometry(BOARD.w, BOARD.h, BOARD.d);
  const edgeMat = solid('#1f6b3a', 0.6);
  const topMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 }); // gets the atlas once it is drawn
  const frameGeo = frameGeometry(BOARD.w + 2 * MARK.frame, BOARD.d + 2 * MARK.frame, BOARD.w - 0.02, BOARD.d - 0.02);
  const stickGeo = new THREE.CylinderGeometry(0.03, 0.03, MARK.stick, 8);
  const ballGeo = new THREE.SphereGeometry(MARK.ball, 16, 12);
  const amber = new THREE.MeshBasicMaterial({ color: AMBER });
  const parts = new Map();
  boards.forEach((b, i) => {
    const group = new THREE.Group();
    const edge = mesh(slab, edgeMat);
    const top = mesh(tileGeometry(i), topMat, { cast: false });
    top.position.y = BOARD.h / 2 + 0.002;
    const frame = new THREE.Mesh(frameGeo, amber);
    frame.position.y = -BOARD.h / 2 + 0.004;
    const stick = new THREE.Mesh(stickGeo, amber);
    stick.position.y = MARK.stick / 2;
    const ball = new THREE.Mesh(ballGeo, amber);
    ball.position.y = MARK.stick + MARK.ball * 0.5;
    const marker = new THREE.Group();
    marker.position.y = BOARD.h / 2;
    marker.add(stick, ball);
    const marks = new THREE.Group();
    marks.add(frame, marker);
    marks.visible = false;
    group.userData.id = edge.userData.id = top.userData.id = b.id;
    group.add(edge, top, marks);
    scene.add(group);
    parts.set(b.id, { group, marks, marker, hits: [edge, top] });
  });
  return { parts, topMat };
}

/** One canvas of 6 × 4 tiles, each board's drawing from draw.js, decoded in parallel, as a texture. */
export async function loadAtlas(boards, tier, renderer) {
  const size = tier === 'low' ? 128 : 256, tileH = size * 0.75;
  const pictures = await Promise.all(boards.map((b) => picture(boardSvg(b, { size }))));
  const atlas = document.createElement('canvas');
  atlas.width = ATLAS.cols * size;
  atlas.height = ATLAS.rows * tileH;
  const g = atlas.getContext('2d');
  pictures.forEach((img, i) => g.drawImage(img, (i % ATLAS.cols) * size, Math.floor(i / ATLAS.cols) * tileH, size, tileH));
  const texture = new THREE.CanvasTexture(atlas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(tier === 'low' ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}
