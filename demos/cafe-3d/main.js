// Kopi Contoh in 3D — entry point: renderer, camera, controls and the frame loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA, MOODS, DEFAULT_MOOD, QUALITY, MENU, HOURS } from './data.js';
import { createTapir } from './tapir.js';
import { makeCodeTextures } from './textures-code.js';
import { createMaterials } from './materials.js';
import { createShop } from './shop.js';
import { createMoodController, savedMood } from './moods.js';
import { createEffects } from './effects.js';
import { createCameraRig } from './camera.js';
import { createFilm } from './film.js';
import { createSound } from './sound.js';
import { initUI } from './ui.js';
import { menuCardHTML, hoursCardHTML } from './cards.js';
import { viewToPosition } from './tween.js';
import { pickTier, createGovernor, wantsAntialias } from './perf.js';
import { createTapGesture } from './gesture.js';
import { loadPhotoTextures } from './textures-photo.js';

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

// Seconds since the last call (three.js retired its Clock in favour of Timer; this is all we need).
function makeClock() {
  let last = performance.now();
  return {
    getDelta() {
      const now = performance.now();
      const d = (now - last) / 1000;
      last = now;
      return d;
    },
  };
}

// Probe WebGL2 once, read what the tier choice needs, then let the probe context go.
function probeWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = window.WebGL2RenderingContext && c.getContext('webgl2');
    if (!gl) return null;
    const info = { maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return info;
  } catch {
    return null;
  }
}

// Shown when 3D can't run here: the still illustration and the café link.
function showFallback() {
  $('#no-webgl').hidden = false;
  $('#loading')?.remove();
}

const gpu = probeWebGL();
if (!gpu) showFallback();
else {
  try {
    if (params.get('debug') === 'tapir') await tapirStudio();
    else if (params.get('debug') === 'textures') await textureStudio();
    else {
      start(gpu);
      $('#no-webgl').hidden = true; // in case a slow network tripped the page's watchdog first
    }
  } catch (err) {
    console.error(err);
    showFallback();
  }
}
window.__cafeStarted = true; // the page's watchdog stands down

// ?debug=tapir — Abang Tapi alone on a turntable under studio light (&angle=<deg> to hold a view).
async function tapirStudio() {
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const main = $('#scene');
  const canvas = $('#view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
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
  const clock = makeClock();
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
async function textureStudio() {
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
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

function start(gpu) {
  const main = $('#scene');
  const canvas = $('#view');
  // ?motion=reduce imitates the system setting for testing.
  const reduceMotion = params.get('motion') === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Quality tier per device (?quality=low|mid|high overrides), chosen before the renderer so antialiasing
  // can follow the pixel ratio actually rendered; then a governor trims that ratio when frames run slow.
  const isMobile = window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const tier = pickTier({ isMobile, deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, maxTextureSize: gpu.maxTextureSize, override: params.get('quality') });
  const quality = QUALITY[tier];
  document.body.classList.add(`tier-${tier}`);
  const maxDpr = Math.min(window.devicePixelRatio, quality.maxDpr);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: wantsAntialias(window.devicePixelRatio, quality.maxDpr), powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(maxDpr);
  const governor = createGovernor({ minDpr: Math.min(0.75, maxDpr), maxDpr });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 260);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minAzimuthAngle = CAMERA.minAzimuthDeg * DEG;
  controls.maxAzimuthAngle = CAMERA.maxAzimuthDeg * DEG;
  controls.minPolarAngle = CAMERA.minPolarDeg * DEG;
  controls.maxPolarAngle = CAMERA.maxPolarDeg * DEG;
  controls.minDistance = CAMERA.minDistance;
  controls.maxDistance = CAMERA.maxDistance;
  let simMs = 0; // scene time: tweens follow it, so they pause with the page
  const rig = createCameraRig({ camera, controls, CAMERA, reducedMotion: reduceMotion, now: () => simMs });

  // The shop, then light and mood, then the effects.
  const tex = makeCodeTextures({ size: quality.textureSize, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const mats = createMaterials(tex);
  const shop = createShop({ mats, quality });
  scene.add(shop.group);
  const firstMood = MOODS[params.get('mood')] ? params.get('mood') : savedMood() || DEFAULT_MOOD;
  const moods = createMoodController({ scene, renderer, shop, mats, quality, initial: firstMood });
  const sound = createSound();
  const effects = createEffects({ quality, shop, mats, onBike: () => sound.bike() });
  moods.subscribe((preset) => sound.setMood(preset));
  // Every kopi pull pours with sound (from a tap, a button or the film), once per pull.
  const pullOnce = shop.tapir.pull;
  let lastPull = null;
  shop.tapir.pull = () => {
    const p = pullOnce();
    if (p !== lastPull) {
      lastPull = p;
      sound.pour();
    }
    return p;
  };
  scene.add(effects.group);
  tex.ready.then(() => (renderer.shadowMap.needsUpdate = true));
  if (tier === 'low') {
    // Slow phones: cheapest shadows, and only the lights that carry the scene.
    renderer.shadowMap.type = THREE.BasicShadowMap;
    shop.lights.spill.visible = false;
    shop.lights.interiorFill.visible = false;
    moods.fill.visible = false;
  }
  // The lens vignette follows the mood the scene settles on (also during the film).
  moods.subscribe((p, id) => (document.body.dataset.mood = id));
  const film = createFilm({ rig, moods, shop, CAMERA });

  // Tap spots: the same action from the 3D view and from the Explore buttons.
  let request = 0;
  let firstTap = true;
  let backTimer = 0;
  const hotspot = (id, from) => {
    if (film.playing) return;
    const my = ++request;
    backTimer = 0;
    ui.hideHint();
    if (firstTap) {
      firstTap = false;
      effects.hideRings();
    }
    if (ui.openCard) ui.hideCard();
    document.body.classList.add('focused'); // no tilt-shift blur on close-ups
    rig.focus(shop.anchors[id]).then((r) => {
      if (r !== 'done' || my !== request) return;
      if (id === 'menu') ui.showCard('menu', menuCardHTML(MENU), from);
      else if (id === 'hours') ui.showCard('hours', hoursCardHTML(HOURS), from);
      else {
        ui.announce('Abang Tapi is pulling a kopi.');
        shop.tapir.pull().then(() => {
          if (my === request && rig.focused === shop.anchors.kopi) backTimer = 1.2; // then fly back
        });
      }
    });
  };
  const close = () => {
    if (film.playing) return stopFilm();
    if (rig.mode !== 'focus') return;
    ++request;
    backTimer = 0;
    ui.hideCard();
    document.body.classList.remove('focused');
    rig.restore();
  };
  const startFilm = () => {
    if (reduceMotion || film.playing) return;
    ++request;
    backTimer = 0;
    document.body.classList.remove('focused');
    ui.hideCard();
    ui.hideHint();
    ui.setFilm(true);
    effects.rings.forEach((r) => (r.visible = false));
    film.play(() => {
      ui.setFilm(false);
      if (!firstTap) return;
      effects.rings.forEach((r) => (r.visible = true));
    });
  };
  const stopFilm = () => film.stop();

  const ui = initUI({
    onMood: (id) => {
      ui.setMood(id);
      moods.set(id, { instant: reduceMotion });
    },
    onSound: () => sound.toggle().then((on) => ui.setSound(on)),
    onHotspot: hotspot,
    onClose: close,
    onFilm: () => (film.playing ? stopFilm() : startFilm()),
  });
  ui.setMood(moods.current);
  if (reduceMotion) $('#film').hidden = true;

  // Taps on the canvas: one finger, pressed and lifted within 6 px. Drags and pinches are not taps.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const taps = createTapGesture();
  canvas.addEventListener('pointerdown', (e) => {
    taps.down(e.pointerId, e.clientX, e.clientY);
    if (film.playing) stopFilm();
  });
  canvas.addEventListener('pointercancel', (e) => taps.cancel(e.pointerId));
  canvas.addEventListener('pointerup', (e) => {
    if (!taps.up(e.pointerId, e.clientX, e.clientY)) {
      ui.hideHint();
      return;
    }
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(shop.hitTargets, false)[0];
    if (hit) hotspot(hit.object.userData.id, null);
    else if (rig.mode === 'focus') close();
  });
  window.addEventListener('keydown', (e) => {
    if (film.playing && e.key !== 'Tab') stopFilm();
  });

  const resize = () => {
    const { width, height } = main.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    rig.setAspect(width / height);
    effects.setViewport(height * renderer.getPixelRatio(), CAMERA.fov, width / height);
  };
  new ResizeObserver(resize).observe(main);
  resize();

  // Where the camera starts: a debug view, the film, the intro, or (reduced motion) straight home.
  if (params.has('az') || params.has('dist')) {
    const view = { azimuthDeg: +(params.get('az') ?? CAMERA.home.azimuthDeg), polarDeg: +(params.get('polar') ?? CAMERA.home.polarDeg), distance: +(params.get('dist') ?? CAMERA.home.distance) };
    camera.position.set(...viewToPosition(view, CAMERA.target));
    controls.target.set(...CAMERA.target);
    controls.update();
  } else if (params.has('film') && !reduceMotion) {
    rig.goHome();
    startFilm();
  } else {
    rig.playIntro();
  }

  const debug = params.has('debug') ? $('#debug') : null;
  if (debug) debug.hidden = false;
  let frames = 0;
  let last = performance.now();
  const clock = makeClock();
  let t = 0;
  let tFx = 0; // effect time: rain and steam run slower under reduced motion
  const fxRate = reduceMotion ? 0.4 : 1;
  const step = (dt) => {
    t += dt;
    tFx += dt * fxRate;
    simMs += dt * 1000;
    shop.update(dt, t);
    moods.update(dt);
    film.update(dt);
    rig.update(dt);
    if (backTimer > 0 && (backTimer -= dt) <= 0) close();
    effects.setMood(moods.shown);
    effects.update(dt * fxRate, tFx, camera);
    if (!rig.busy) controls.update();
  };
  // ?debug only: hooks for checking the scene by hand (and stepping time when the tab is throttled).
  if (debug) {
    window.__scene = { scene, camera, renderer, shop, controls, mats, moods, rig, effects, film, hotspot, close, sound };
    window.__advance = (seconds) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) step(1 / 60);
      renderer.render(scene, camera);
    };
  }

  let firstFrameMs = 0;
  let fps = 0;
  let fpsFrames = 0;
  const loop = () => {
    const raw = clock.getDelta();
    step(Math.min(raw, 0.05));
    renderer.render(scene, camera);
    if (frames === 0) {
      firstFrameMs = performance.now();
      hideLoading();
      // Photo textures come after the first frame, so they never hold it up (?photos=0 keeps code only).
      if (params.get('photos') !== '0') setTimeout(() => loadPhotoTextures({ quality, scene, tex, renderer }), 0);
    }
    frames++;
    fpsFrames++;
    // Ignore stalls (a hidden or throttled page) so they don't drag the pixel ratio down.
    if (frames > 30 && raw < 0.25) {
      const next = governor.sample(raw);
      if (next) {
        renderer.setPixelRatio(next);
        resize();
      }
    }
    const now = performance.now();
    if (now - last > 500) {
      fps = Math.round((fpsFrames * 1000) / (now - last));
      fpsFrames = 0;
      last = now;
      if (debug) {
        debug.textContent = `${fps} fps  dpr ${renderer.getPixelRatio().toFixed(2)}  tier ${tier}\ncalls ${renderer.info.render.calls}  tris ${renderer.info.render.triangles}\nfirst frame ${(firstFrameMs / 1000).toFixed(2)} s  mood ${moods.current}\naudio ${sound.contexts} ${sound.state}`;
      }
    }
  };

  // Run only while the page is visible and the scene is on screen.
  let running = false;
  let lost = false;
  let onScreen = true;
  const setRunning = () => {
    const should = !lost && !document.hidden && onScreen;
    if (should === running) return;
    running = should;
    if (should) clock.getDelta(); // don't count the pause as one long frame
    renderer.setAnimationLoop(should ? loop : null);
  };
  document.addEventListener('visibilitychange', setRunning);
  new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    setRunning();
  }).observe(main);
  setRunning();

  // If the GPU drops the context (memory pressure, the phone backgrounded the tab), say so and let the
  // visitor reload; if the browser restores it, rebuild what lived on the GPU and carry on.
  const lostNote = $('#lost');
  lostNote.addEventListener('click', () => location.reload());
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    setRunning();
    lostNote.hidden = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    for (const t of Object.values(tex)) {
      if (t.map) t.map.needsUpdate = true;
      if (t.roughnessMap) t.roughnessMap.needsUpdate = true;
    }
    moods.rebuildEnvironment();
    renderer.shadowMap.needsUpdate = true;
    lost = false;
    lostNote.hidden = true;
    setRunning();
  });
  if (debug) window.__perf = { get tier() { return tier; }, get fps() { return fps; }, get dpr() { return renderer.getPixelRatio(); }, get firstFrameMs() { return firstFrameMs; }, get running() { return running; } };
}
