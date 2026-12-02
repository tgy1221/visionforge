// Kopi Contoh in 3D — entry point: renderer, camera, controls and the frame loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMERA, MOODS, DEFAULT_MOOD, QUALITY } from './data.js';
import { createTapir } from './tapir.js';
import { makeCodeTextures } from './textures-code.js';
import { createMaterials } from './materials.js';
import { createShop } from './shop.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const DEG = Math.PI / 180;

// Fade the loading cover out; in debug views remove it at once (a hidden pane never runs the fade).
function hideLoading() {
  const el = $('#loading');
  if (params.has('debug')) el.remove();
  else {
    el.classList.add('done');
    setTimeout(() => el.remove(), 1200);
  }
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch {
    return false;
  }
}

if (!webglAvailable()) {
  $('#no-webgl').hidden = false;
  hideLoading();
} else if (params.get('debug') === 'tapir') {
  tapirStudio();
} else if (params.get('debug') === 'textures') {
  textureStudio();
} else {
  start();
}

// ?debug=tapir — Abang Tapi alone on a turntable under studio light (&angle=<deg> to hold a view).
function tapirStudio() {
  const main = $('#scene');
  const canvas = $('#view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2b2f45');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight('#ffe2bf', 2.2);
  key.position.set(2.5, 4, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -2;
  key.shadow.camera.right = key.shadow.camera.top = 2;
  key.shadow.bias = -0.0004;
  scene.add(key, new THREE.HemisphereLight('#bcc8ff', '#3a2a20', 0.6));
  const rim = new THREE.DirectionalLight('#9fb6ff', 1.2);
  rim.position.set(-3, 2.5, -3);
  scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 48), new THREE.MeshStandardMaterial({ color: '#6e5a48', roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const tapir = createTapir();
  scene.add(tapir.group);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.8, 0.5), new THREE.MeshStandardMaterial({ color: '#7a5034', roughness: 0.6 }));
  counter.position.set(0, 0.4, 0.55);
  counter.castShadow = counter.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.6), new THREE.MeshStandardMaterial({ color: '#efe9df', roughness: 0.3 }));
  top.position.set(0, 0.825, 0.55);
  top.receiveShadow = top.castShadow = true;
  const turn = new THREE.Group();
  turn.add(tapir.group, counter, top);
  scene.add(turn);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 1.45, 4.4);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1.05, 0.2);
  controls.update();
  const angle = params.get('angle');
  const resize = () => {
    const { width, height } = main.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(main);
  resize();
  const clock = new THREE.Clock();
  let t = 0;
  const frame = (dt) => {
    t += dt;
    turn.rotation.y = angle !== null ? +angle * DEG : t * 0.35;
    tapir.update(dt, t);
    controls.update();
    renderer.render(scene, camera);
  };
  // Debug hooks: step time by hand when the tab is throttled.
  window.__tapir = tapir;
  window.__advance = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) frame(1 / 60);
  };
  hideLoading();
  renderer.setAnimationLoop(() => frame(Math.min(clock.getDelta(), 0.05)));
}

// ?debug=textures — every code texture on a lit plane, repeated 2×2 so seams would show (&size=512|1024).
function textureStudio() {
  const main = $('#scene');
  const canvas = $('#view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b1f2e');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const sun = new THREE.DirectionalLight('#fff1dc', 2.2);
  sun.position.set(-3, 4, 6);
  scene.add(sun);
  const size = +(params.get('size') || 1024);
  const t0 = performance.now();
  const tex = makeCodeTextures({ size, anisotropy: renderer.capabilities.getMaxAnisotropy() });
  const ms = performance.now() - t0;
  console.log(`makeCodeTextures(${size}) ${ms.toFixed(0)} ms`);
  const names = Object.keys(tex);
  const cols = 4;
  names.forEach((name, i) => {
    const t = tex[name];
    const flat = name === 'menuBoard' || name === 'sign';
    const [mw, mh] = t.metres;
    const aspect = mw / mh;
    const repeat = flat ? [1, 1] : name.startsWith('plaster') || name === 'column' ? [2, 1] : [2, 2];
    for (const m of [t.map, t.roughnessMap]) if (m) m.repeat.set(...repeat);
    const mat = new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.roughnessMap, bumpMap: t.bumpMap, bumpScale: 1.5,
      metalnessMap: name === 'sign' ? t.roughnessMap : null, metalness: name === 'sign' ? 1 : 0 });
    const pw = Math.min(1.8, 1.8 * aspect * (repeat[0] / repeat[1]));
    const ph = pw / (aspect * (repeat[0] / repeat[1]));
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(pw, Math.min(ph, 1.8)), mat);
    plane.position.set((i % cols) * 2 - 3, 2.9 - Math.floor(i / cols) * 2.05, 0);
    scene.add(plane);
  });
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(0, 0.85, 11.5);
  const resize = () => {
    const { width, height } = main.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(main);
  resize();
  const debug = $('#debug');
  debug.hidden = false;
  debug.textContent = `makeCodeTextures(${size}) ${ms.toFixed(0)} ms\n${names.map((n, i) => `${i + 1}. ${n}`).join('  ')}`;
  window.__textures = tex;
  hideLoading();
  tex.ready.then(() => renderer.render(scene, camera));
  renderer.setAnimationLoop(() => renderer.render(scene, camera));
}

function start() {
  const main = $('#scene');
  const canvas = $('#view');
  const quality = QUALITY.high; // Task 9 picks the tier per device.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.maxDpr));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const mood = MOODS[DEFAULT_MOOD];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(mood.sky.top);
  scene.fog = new THREE.Fog(mood.fog.color, mood.fog.near, mood.fog.far);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.25;

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 200);
  const target = new THREE.Vector3(...CAMERA.target);
  const view = { azimuthDeg: +(params.get('az') ?? CAMERA.home.azimuthDeg), polarDeg: +(params.get('polar') ?? CAMERA.home.polarDeg), distance: +(params.get('dist') ?? CAMERA.home.distance) };
  camera.position.setFromSpherical(new THREE.Spherical(view.distance, view.polarDeg * DEG, view.azimuthDeg * DEG)).add(target);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minAzimuthAngle = CAMERA.minAzimuthDeg * DEG;
  controls.maxAzimuthAngle = CAMERA.maxAzimuthDeg * DEG;
  controls.minPolarAngle = CAMERA.minPolarDeg * DEG;
  controls.maxPolarAngle = CAMERA.maxPolarDeg * DEG;
  controls.minDistance = CAMERA.minDistance;
  controls.maxDistance = CAMERA.maxDistance;
  controls.update();

  // The shop. Lighting here is provisional until the mood controller (Task 6).
  const tex = makeCodeTextures({ size: quality.textureSize, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const mats = createMaterials(tex);
  const shop = createShop({ mats, quality });
  scene.add(shop.group);
  const hemi = new THREE.HemisphereLight(mood.hemi.sky, mood.hemi.ground, mood.hemi.intensity);
  const sun = new THREE.DirectionalLight(mood.sun.color, mood.sun.intensity);
  sun.position.set(...mood.sun.position);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun);
  if (params.get('night') !== null) shop.setProps({ chairsUp: true, cat: true });
  renderer.shadowMap.needsUpdate = true;
  tex.ready.then(() => (renderer.shadowMap.needsUpdate = true));

  const resize = () => {
    const { width, height } = main.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(main);
  resize();

  const debug = params.has('debug') ? $('#debug') : null;
  if (debug) debug.hidden = false;
  let frames = 0;
  let last = performance.now();
  window.__scene = { scene, camera, renderer, shop, controls, mats };
  const clock = new THREE.Clock();
  let t = 0;
  // Debug: step time by hand when the tab is throttled (hidden pane), then draw one frame.
  window.__advance = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) shop.update(1 / 60, (t += 1 / 60));
    controls.update();
    renderer.render(scene, camera);
  };

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    t += dt;
    shop.update(dt, t);
    controls.update();
    renderer.render(scene, camera);
    if (frames === 0) hideLoading();
    frames++;
    if (debug && performance.now() - last > 500) {
      const now = performance.now();
      debug.textContent = `calls ${renderer.info.render.calls}  tris ${renderer.info.render.triangles}\nframes ${frames}`;
      last = now;
    }
  });
}
