// The rainy-night street in front of Kopi Contoh (a made-up café): a shophouse, neon and a wet street made only of
// Gaussian splats placed by code (scene.js), drawn by Spark inside three.js, with rain as plain line segments.
// Phones get fewer, slightly bigger splats and less rain; a governor trims the pixel ratio when frames run slow.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import { pickTier, createGovernor } from '../cafe-3d/perf.js';
import { TIERS, STREET_FAR, SIGN, CAMERA, homeDistance, cameraPosition, seeded, buildHouse, buildNeon, buildStreet } from './scene.js';
import { guardLoop } from './guard.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const DEG = Math.PI / 180;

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

// the still picture, for when 3D can't run here (no WebGL2, or an error while building or drawing)
function showFallback() {
  $('#fallback p').textContent = "The 3D scene couldn't start on this browser.";
  $('#fallback').hidden = false;
  $('#loading')?.remove();
}

// text drawn on a small 2D canvas; every lit pixel becomes a point of the neon sign, in -0.5..0.5
function textPoints(text, font, w, h, fill = false) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.strokeStyle = g.fillStyle = '#fff';
  if (fill) g.fillText(text, w / 2, h / 2);
  else g.strokeText(text, w / 2, h / 2);
  const d = g.getImageData(0, 0, w, h).data, pts = [];
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 128) pts.push([x / w - 0.5, 0.5 - y / h]);
  return pts;
}

async function start(gpu) {
  const main = $('#stage');
  const canvas = $('#view');
  // ?motion=reduce imitates the system setting, ?quality=low|mid|high picks a tier, for testing
  const reduceMotion = params.get('motion') === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const tierName = pickTier({ isMobile, deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, maxTextureSize: gpu.maxTextureSize, override: params.get('quality') });
  const tier = TIERS[tierName];
  const maxDpr = Math.min(devicePixelRatio, tier.maxDpr);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(maxDpr);
  const governor = createGovernor({ minDpr: Math.min(0.75, maxDpr), maxDpr });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07080d);
  const camera = new THREE.PerspectiveCamera(CAMERA.fovDeg, 1, 0.05, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...CAMERA.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minAzimuthAngle = -CAMERA.maxAzimuthDeg * DEG;
  controls.maxAzimuthAngle = CAMERA.maxAzimuthDeg * DEG;
  controls.minPolarAngle = CAMERA.minPolarDeg * DEG;
  controls.maxPolarAngle = CAMERA.maxPolarDeg * DEG;
  controls.minDistance = CAMERA.minDistance;
  controls.maxDistance = CAMERA.maxDistance;
  scene.add(new SparkRenderer({ renderer }));

  // the splats: scene.js decides where, this hands them to Spark
  const rand = seeded(11);
  const V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), C = new THREE.Color();
  const lights = []; // bright splats, mirrored into the wet street
  const putter = (splats) => (x, y, z, sx, sy, sz, r, g, b, a) => splats.pushSplat(V.set(x, y, z), S.set(sx, sy, sz), Q, a, C.setRGB(r, g, b));
  const litter = (put) => (...a) => { put(...a); lights.push(a); };
  const signs = [
    { points: textPoints('KOPI CONTOH', 'bold 44px ui-sans-serif, Arial, sans-serif', 420, 60), cx: SIGN.x, cy: SIGN.y, z: SIGN.z, width: 2.4, height: 0.34, col: [1, 0.2, 0.55], tube: 0.012 },
    // a vertical sign on the right column, like the ones that hang over a five-foot way
    { points: textPoints('茶', '80px "PingFang SC", "Heiti SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif', 100, 100, true), cx: 2.05, cy: 1.5, z: 1.27, width: 0.5, height: 0.5, col: [0.25, 0.9, 1], tube: 0.009 },
  ];
  const house = new SplatMesh({ constructSplats: (s) => { const put = putter(s); buildHouse(put, litter(put), tier.step); } });
  const neon = new SplatMesh({ constructSplats: (s) => { const put = putter(s); buildNeon(put, litter(put), signs, rand); } });
  await Promise.all([house.initialized, neon.initialized]); // the reflections need every light collected first
  const street = new SplatMesh({ constructSplats: (s) => buildStreet(putter(s), lights, tier.streetStep, STREET_FAR, rand) });
  await street.initialized;
  scene.add(house, neon, street);

  // rain: cheap line segments falling at 6–9 m/s in front of the shop
  const DROPS = tier.drops, rain = new Float32Array(DROPS * 6), speeds = new Float32Array(DROPS);
  for (let i = 0; i < DROPS; i++) {
    const x = (rand() - 0.5) * 7, y = rand() * 4.5, z = 0.9 + rand() * 5;
    rain.set([x, y, z, x - 0.01, y - 0.16, z], i * 6);
    speeds[i] = 6 + rand() * 3;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rain, 3));
  scene.add(new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x9db2cc, transparent: true, opacity: 0.32, depthWrite: false })));

  // the home view fits the shop front on any screen; until the first drag it sways gently (not under reduced motion)
  let interacted = false;
  const hint = $('#hint');
  const homeAt = (azimuthDeg) => camera.position.set(...cameraPosition({ azimuthDeg, polarDeg: CAMERA.polarDeg, distance: homeDistance(camera.aspect) }));
  controls.addEventListener('start', () => {
    if (interacted) return;
    interacted = true;
    hint.classList.add('done');
  });
  const resize = () => {
    const w = main.clientWidth, h = main.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!interacted) homeAt(CAMERA.azimuthDeg);
  };
  new ResizeObserver(resize).observe(main);
  resize();

  let last = 0, t = 0, frames = 0, fps = 0, fpsFrames = 0, fpsAt = performance.now();
  const loop = (now) => {
    const raw = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const dt = Math.min(0.05, raw);
    t += dt;
    if (!reduceMotion) {
      for (let i = 0; i < DROPS; i++) {
        const o = i * 6;
        let y = rain[o + 1] - speeds[i] * dt;
        if (y < 0) y += 4.5;
        rain[o + 1] = y;
        rain[o + 4] = y - 0.16;
      }
      rainGeo.attributes.position.needsUpdate = true;
      neon.opacity = 0.9 + 0.1 * Math.sin(t * 31) * (Math.sin(t * 1.7) > 0.97 ? 1 : 0); // a rare flicker
      if (!interacted) homeAt(CAMERA.azimuthDeg + 7 * Math.sin(t * 0.22));
    }
    controls.update();
    renderer.render(scene, camera);
    frames++;
    fpsFrames++;
    // ignore stalls (a hidden or throttled page) so they don't drag the pixel ratio down
    if (frames > 30 && raw < 0.25) {
      const next = governor.sample(raw);
      if (next) {
        renderer.setPixelRatio(next);
        resize();
      }
    }
    if (now - fpsAt > 500) {
      fps = Math.round((fpsFrames * 1000) / (now - fpsAt));
      fpsFrames = 0;
      fpsAt = now;
    }
  };

  // The page counts as started only once a frame is drawn: until then the page's watchdog may show the still picture.
  // An error in any frame stops the loop and shows the picture instead of a black screen.
  let running = false, lost = false;
  const guarded = guardLoop(loop, {
    onFirstFrame: () => {
      window.__rainStarted = true;
      $('#loading')?.remove();
      $('#fallback').hidden = true; // in case a slow network tripped the watchdog first
    },
    onError: (err) => {
      console.error(err);
      lost = true;
      renderer.setAnimationLoop(null);
      showFallback();
    },
  });
  // run only while the page is visible and the GPU context is alive
  const setRunning = () => {
    const should = !lost && !document.hidden;
    if (should === running) return;
    running = should;
    last = 0; // don't count the pause as one long frame
    renderer.setAnimationLoop(should ? guarded : null);
  };
  document.addEventListener('visibilitychange', setRunning);
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    setRunning();
    $('#lost').hidden = false;
  });
  $('#lost').addEventListener('click', () => location.reload());
  setRunning();

  window.__rain = {
    get stats() {
      return { tier: tierName, splats: [house, neon, street].map((m) => m.packedSplats?.numSplats), drops: DROPS, fps, frames, dpr: renderer.getPixelRatio(), interacted };
    },
  };
}

const gpu = probeWebGL();
if (!gpu) showFallback();
else {
  try {
    await start(gpu);
  } catch (err) {
    console.error(err);
    showFallback();
  }
}
