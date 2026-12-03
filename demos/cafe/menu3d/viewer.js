// Kopi Contoh menu in 3D — the viewer: one small renderer that shows one dish at a time on a marble
// tabletop, turning slowly. Loaded by entry.js only when the menu comes near the screen.
// Phone budget: the 3D café's quality tiers and pixel-ratio governor, no shadow maps (soft contact shadows
// instead), each dish built the first time it is shown, and no drawing while off screen or in a hidden tab.
// With reduced motion, nothing moves by itself and frames are drawn only when something changes.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { pickTier, createGovernor, wantsAntialias } from '../../cafe-3d/perf.js';
import { easeInOutCubic } from '../../cafe-3d/tween.js';
import { ITEMS, fitFrame } from './items.js';
import { createSpin } from './spin.js';
import { buildDish, buildTable } from './models.js';

const TIERS = {
  low: { maxDpr: 1.5, textureSize: 512 },
  mid: { maxDpr: 2, textureSize: 512 },
  high: { maxDpr: 2, textureSize: 1024 },
};
const FOV = 28;
const SWAP_OUT = 0.18; // seconds
const SWAP_IN = 0.42;
const REFRAME = 0.6;
const FILL = 0.84; // how much of the box the dish may fill

export async function createMenuViewer({ box, gpu, reducedMotion = false, onReady = () => {}, onLost = () => {} }) {
  const isMobile = window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const tier = pickTier({ isMobile, deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, maxTextureSize: gpu.maxTextureSize });
  const q = TIERS[tier];
  const maxDpr = Math.min(window.devicePixelRatio || 1, q.maxDpr);

  const renderer = new THREE.WebGLRenderer({ antialias: wantsAntialias(window.devicePixelRatio || 1, q.maxDpr), alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(maxDpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D view of the selected dish');
  box.append(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight('#fff6e8', '#b59b7c', 0.9));
  const key = new THREE.DirectionalLight('#ffe6c8', 2.4);
  key.position.set(-0.6, 1.1, 0.8);
  const rim = new THREE.DirectionalLight('#dfe8ff', 0.8);
  rim.position.set(0.7, 0.5, -0.9);
  scene.add(key, rim);

  const turn = new THREE.Group(); // the turntable: the tabletop and the dish turn together
  turn.add(buildTable({ textureSize: q.textureSize }));
  scene.add(turn);

  const camera = new THREE.PerspectiveCamera(FOV, 1.5, 0.01, 10);
  const spin = createSpin({ reducedMotion });

  // ---------------------------------------------------------------- dishes and framing
  const built = new Map();
  let current = null; // { id, dish }
  let incoming = null; // waiting for the old dish to leave
  let swapT = 0;
  let phase = 'idle'; // 'out' | 'in' | 'idle'
  const view = { from: null, to: null, t: 1 };

  // The item's camera, backed off only as far as needed for the whole turning dish to fit this box.
  const frameFor = (id, dish) => fitFrame(ITEMS.find((i) => i.id === id).frame, dish, { fovDeg: FOV, aspect: camera.aspect, fill: FILL });
  const placeCamera = (v) => {
    const flat = Math.sqrt(Math.max(1e-6, v.distance * v.distance - v.height * v.height));
    camera.position.set(0, v.height, flat);
    camera.lookAt(0, v.lookY, 0);
  };
  const lerpView = (a, b, k) => ({ distance: a.distance + (b.distance - a.distance) * k, height: a.height + (b.height - a.height) * k, lookY: a.lookY + (b.lookY - a.lookY) * k });

  function dishFor(id) {
    if (!built.has(id)) built.set(id, buildDish(id, { reducedMotion }));
    return built.get(id);
  }

  function mount(id) {
    const dish = dishFor(id);
    current = { id, dish };
    turn.add(dish.group);
    const target = frameFor(id, dish);
    const first = !view.to;
    view.from = first ? target : lerpView(view.from, view.to, easeInOutCubic(view.t)); // from wherever it is now
    view.to = target;
    view.t = first || reducedMotion ? 1 : 0;
    if (view.t === 1) placeCamera(target);
  }

  function show(id) {
    if (!ITEMS.some((i) => i.id === id)) return;
    if (current?.id === id && phase !== 'out') return;
    if (!current || reducedMotion) {
      if (current) turn.remove(current.dish.group);
      mount(id);
      current.dish.group.scale.setScalar(1);
      phase = 'idle';
    } else {
      incoming = id;
      if (phase !== 'out') {
        phase = 'out';
        swapT = 0;
      }
    }
    wake();
  }

  // ---------------------------------------------------------------- size and pointer
  let dirty = true;
  const resize = () => {
    const w = Math.max(1, box.clientWidth);
    const h = Math.max(1, box.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (current) {
      const target = frameFor(current.id, current.dish);
      view.from = target;
      view.to = target;
      view.t = 1;
      placeCamera(target);
    }
    dirty = true;
    wake();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(box);

  let lastMove = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    spin.grab(e.clientX);
    lastMove = performance.now();
    canvas.setPointerCapture?.(e.pointerId);
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!spin.held) return;
    const now = performance.now();
    spin.move(e.clientX, (now - lastMove) / 1000);
    lastMove = now;
    wake();
  });
  const letGo = () => {
    spin.release((performance.now() - lastMove) / 1000);
    wake();
  };
  canvas.addEventListener('pointerup', letGo);
  canvas.addEventListener('pointercancel', letGo); // the browser took the swipe for a page scroll

  // ---------------------------------------------------------------- loop
  let lost = false;
  let onScreen = true;
  let running = false;
  let ready = false;
  let last = 0;
  let t = 0;
  const governor = createGovernor({ maxDpr, start: maxDpr });

  const io = new IntersectionObserver((seen) => {
    onScreen = seen.some((s) => s.isIntersecting);
    if (onScreen) wake();
  });
  io.observe(box);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wake());

  function wake() {
    if (running || !onScreen || document.visibilityState === 'hidden' || lost) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function frame(now) {
    if (!onScreen || document.visibilityState === 'hidden' || lost) {
      running = false;
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    t += dt;
    let changed = spin.update(dt) || dirty;
    dirty = false;

    if (phase === 'out') {
      swapT += dt;
      const k = Math.min(1, swapT / SWAP_OUT);
      current.dish.group.scale.setScalar(1 - easeInOutCubic(k) * 0.999);
      if (k >= 1) {
        turn.remove(current.dish.group);
        current.dish.group.scale.setScalar(1);
        mount(incoming);
        incoming = null;
        current.dish.group.scale.setScalar(0.001);
        phase = 'in';
        swapT = 0;
      }
      changed = true;
    } else if (phase === 'in') {
      swapT += dt;
      const k = Math.min(1, swapT / SWAP_IN);
      const s = k < 1 ? 1 + 0.06 * Math.sin(k * Math.PI) * (1 - k) : 1; // a little settle
      current.dish.group.scale.setScalar(Math.max(0.001, easeInOutCubic(k) * s));
      if (k >= 1) phase = 'idle';
      changed = true;
    }
    if (view.t < 1) {
      view.t = Math.min(1, view.t + dt / REFRAME);
      placeCamera(lerpView(view.from, view.to, easeInOutCubic(view.t)));
      changed = true;
    }
    turn.rotation.y = spin.angle;
    if (current && !reducedMotion) {
      current.dish.update(dt, t);
      changed = true; // steam and the turntable keep it moving
    }

    if (changed) {
      renderer.render(scene, camera);
      if (!ready) {
        ready = true;
        canvas.classList.add('ready');
        onReady();
      }
      if (!reducedMotion) {
        const next = governor.sample(dt);
        if (next) {
          renderer.setPixelRatio(next);
          resize();
        }
      }
    }
    // Keep going while anything moves; under reduced motion, sleep until the next drag or change.
    if (changed || spin.held || phase !== 'idle') requestAnimationFrame(frame);
    else running = false;
  }

  // ---------------------------------------------------------------- lost graphics
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    canvas.classList.remove('ready');
    onLost();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    ready = false;
    dirty = true;
    wake();
  });

  resize();
  return { show, tier };
}
