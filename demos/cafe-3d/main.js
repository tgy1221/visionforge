// Kopi Contoh in 3D — entry point: renderer, camera, controls and the frame loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA, MOODS, DEFAULT_MOOD } from './data.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const DEG = Math.PI / 180;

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
  $('#loading').classList.add('done');
} else {
  start();
}

function start() {
  const main = $('#scene');
  const canvas = $('#view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MOODS[DEFAULT_MOOD].sky.top);

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 200);
  const target = new THREE.Vector3(...CAMERA.target);
  const { home } = CAMERA;
  camera.position.setFromSpherical(new THREE.Spherical(home.distance, home.polarDeg * DEG, home.azimuthDeg * DEG)).add(target);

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

  // Placeholder until the shop is built.
  scene.add(new THREE.HemisphereLight('#cfd8ff', '#3a2a20', 2));
  const box = new THREE.Mesh(new THREE.BoxGeometry(6, 3.6, 8), new THREE.MeshStandardMaterial({ color: '#e9d6a8' }));
  box.position.set(0, 1.8, -4);
  scene.add(box);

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

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
    if (frames === 0) $('#loading').classList.add('done');
    frames++;
    if (debug && performance.now() - last > 500) {
      const now = performance.now();
      debug.textContent = `calls ${renderer.info.render.calls}\nframes ${frames}`;
      last = now;
    }
  });
}
