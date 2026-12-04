// The live 3D enamel mug (three.js, loaded only by a dynamic import from main.js, so the form works without it).
// Everything is built in code: a lathe for the body, a coloured rolled rim and foot, a handle, kopi inside, and the
// print (Abang Tapi and the name) drawn on a canvas and wrapped round the front. Frames are drawn only when something
// moves or changes; the mug turns by itself until the first drag, never under reduced motion.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { pickTier, wantsAntialias } from '../cafe-3d/perf.js';
import { BODY, RIM, colour, cleanName, inkFor } from './price.js';

const DEG = Math.PI / 180;
const R = 0.4, H = 0.8;                       // a 350 ml enamel mug, in decimetres
const MAX_DPR = { low: 1.5, mid: 2, high: 2 };
const SEGMENTS = { low: 48, mid: 96, high: 128 };
// the print covers 120° of the wall and 70% of its height; its canvas has the same shape, so nothing is squashed
const PRINT_ARC = 120 * DEG, PRINT_H = H * 0.7;
const PW = 1024, PH = Math.round((PW * PRINT_H) / (R * PRINT_ARC));

// Abang Tapi as a one-colour stamp, a tapir head in profile facing left: an oval head, a long drooping snout, a small
// ear, with the eye and the ear's rim cut out in the enamel colour
function drawTapir(g, cx, cy, s, ink, paper) {
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  g.fillStyle = ink;
  const blob = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
  blob(0, 0, 1, 0.8, -0.08);            // head
  blob(-1.05, 0.3, 0.85, 0.36, -0.42);  // snout
  blob(-1.72, 0.66, 0.24, 0.2);         // the snout's drooping tip
  blob(0.5, -0.78, 0.22, 0.32, 0.3);    // ear
  blob(0.15, 0.62, 0.62, 0.32);         // jaw
  g.fillStyle = paper;
  blob(0.5, -0.76, 0.1, 0.18, 0.3);     // inside of the ear
  blob(-0.3, -0.18, 0.1, 0.1);          // eye
  g.restore();
}

const FONT = '"DM Sans", ui-sans-serif, system-ui, sans-serif';

// drawn in a PW × PH space whatever the canvas size (phones on the low tier get half)
function drawPrint(canvas, { print, name, body }) {
  const g = canvas.getContext('2d'), w = PW, h = PH;
  const paper = colour(BODY, body).hex, ink = inkFor(paper);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.setTransform(canvas.width / w, 0, 0, canvas.width / w, 0, 0);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = ink;
  const text = cleanName(name);
  const top = text ? h * 0.34 : h * 0.42;
  if (print) {
    drawTapir(g, w / 2 + 40, top, 100, ink, paper);
    g.font = `500 40px ${FONT}`;
    g.letterSpacing = '9px';
    g.fillText('KOPI CONTOH', w / 2 + 4, top + 150);
    g.letterSpacing = '0px';
  }
  if (text) {
    let size = 100;
    g.font = `700 ${size}px ${FONT}`;
    while (g.measureText(text).width > w * 0.7 && size > 44) g.font = `700 ${(size -= 4)}px ${FONT}`;
    g.fillText(text, w / 2, print ? h * 0.82 : h * 0.5);
  }
}

export function createMugView({ canvas, gpu, reduceMotion, quality, onFirstFrame, onError }) {
  const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const tier = pickTier({ isMobile, deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, maxTextureSize: gpu.maxTextureSize, override: quality });
  const maxDpr = Math.min(devicePixelRatio, MAX_DPR[tier]);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: wantsAntialias(devicePixelRatio, MAX_DPR[tier]), alpha: false });
  renderer.setPixelRatio(maxDpr);
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps product colours close to their swatches
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f4ede2');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environmentIntensity = 0.85;
  const sun = new THREE.DirectionalLight('#fff4e0', 0.6);
  sun.position.set(2, 3, 2);
  scene.add(sun);

  const seg = SEGMENTS[tier];
  const enamel = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.22, metalness: 0 });
  const bodyMat = enamel(BODY[0].hex), rimMat = enamel(RIM[0].hex);
  const mug = new THREE.Group();
  // outer wall: up from the foot to just under the rolled rim
  const outer = [new THREE.Vector2(0, 0), new THREE.Vector2(R - 0.012, 0), new THREE.Vector2(R, 0.012), new THREE.Vector2(R, H - 0.012)];
  mug.add(new THREE.Mesh(new THREE.LatheGeometry(outer, seg), bodyMat));
  // inside: cream-white enamel, as on most enamel mugs
  const inner = [new THREE.Vector2(R - 0.014, H - 0.006), new THREE.Vector2(R - 0.014, 0.04), new THREE.Vector2(0, 0.04)];
  mug.add(new THREE.Mesh(new THREE.LatheGeometry(inner, seg), new THREE.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.25, side: THREE.DoubleSide })));
  const kopi = new THREE.Mesh(new THREE.CircleGeometry(R - 0.015, seg), new THREE.MeshStandardMaterial({ color: '#3a2112', roughness: 0.12 }));
  kopi.rotation.x = -Math.PI / 2;
  kopi.position.y = H * 0.74;
  mug.add(kopi);
  const ring = (y, tube) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(R - 0.002, tube, 10, seg), rimMat);
    m.rotation.x = Math.PI / 2;
    m.position.y = y;
    return m;
  };
  mug.add(ring(H - 0.008, 0.014), ring(0.008, 0.009));
  const handlePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(R - 0.01, H * 0.82, 0), new THREE.Vector3(R + 0.17, H * 0.8, 0), new THREE.Vector3(R + 0.24, H * 0.55, 0),
    new THREE.Vector3(R + 0.17, H * 0.3, 0), new THREE.Vector3(R - 0.01, H * 0.26, 0),
  ]);
  mug.add(new THREE.Mesh(new THREE.TubeGeometry(handlePath, 40, 0.028, 10), bodyMat));
  // the print: a canvas wrapped round the front, 120° of the wall, facing +z (the handle is at +x)
  const printCanvas = document.createElement('canvas');
  printCanvas.width = tier === 'low' ? PW / 2 : PW;
  printCanvas.height = Math.round((printCanvas.width * PH) / PW);
  const printTex = new THREE.CanvasTexture(printCanvas);
  printTex.colorSpace = THREE.SRGBColorSpace;
  printTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const decal = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.002, R + 0.002, PRINT_H, seg, 1, true, -PRINT_ARC / 2, PRINT_ARC),
    new THREE.MeshStandardMaterial({ map: printTex, transparent: true, roughness: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  decal.position.y = H * 0.5;
  mug.add(decal);
  scene.add(mug);
  // a soft contact shadow, painted (no shadow maps)
  const sh = document.createElement('canvas');
  sh.width = sh.height = 128;
  const sg = sh.getContext('2d'), grad = sg.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(60,40,25,0.38)');
  grad.addColorStop(1, 'rgba(60,40,25,0)');
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.08, 0.001, 0);
  scene.add(shadow);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 30);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0.06, H * 0.48, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.1;
  controls.enablePan = false;
  controls.minPolarAngle = 20 * DEG;
  controls.maxPolarAngle = 100 * DEG;
  controls.minDistance = 1.5;
  controls.maxDistance = 4.5;
  // one slow turn by itself (about 24 s), then still, so a phone isn't kept busy; never under reduced motion
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 2.5;
  setTimeout(() => { controls.autoRotate = false; }, 24000);
  let interacted = false;
  controls.addEventListener('start', () => { interacted = true; controls.autoRotate = false; });

  const home = (aspect) => {
    const d = Math.min(4.5, Math.max(2.6, 2.5 / aspect)); // short, wide views (the phone strip) keep room for the hint
    const az = 24 * DEG, pol = 72 * DEG, t = controls.target;
    camera.position.set(t.x + d * Math.sin(pol) * Math.sin(az), t.y + d * Math.cos(pol), t.z + d * Math.sin(pol) * Math.cos(az));
  };

  // draw only when needed: a change, a drag, damping, or the idle turn
  let queued = false, frames = 0, dead = false;
  const request = () => {
    if (queued || dead || document.hidden) return;
    queued = true;
    requestAnimationFrame(frame);
  };
  function frame() {
    queued = false;
    try {
      const moved = controls.update();
      renderer.render(scene, camera);
      if (frames++ === 0) onFirstFrame();
      if (moved || controls.autoRotate) request();
    } catch (err) {
      dead = true;
      onError(err);
    }
  }
  controls.addEventListener('change', request);
  document.addEventListener('visibilitychange', request);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    dead = true;
    onError(new Error('WebGL context lost'));
  });

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!interacted) home(camera.aspect);
    request();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  let lastKey = '', lastState = null;
  const api = {
    update(state) {
      lastState = state;
      bodyMat.color.set(colour(BODY, state.body).hex);
      rimMat.color.set(colour(RIM, state.rim).hex);
      const key = `${state.print}|${cleanName(state.name)}|${state.body}`;
      if (key !== lastKey) {
        drawPrint(printCanvas, state);
        printTex.needsUpdate = true;
        decal.visible = state.print || !!cleanName(state.name);
        lastKey = key;
      }
      request();
    },
    get stats() {
      return { tier, frames, dpr: renderer.getPixelRatio(), interacted, autoRotate: controls.autoRotate };
    },
  };
  // the print is drawn again once the brand font has arrived
  document.fonts?.load(`700 92px ${FONT}`).then(() => document.fonts.load(`500 34px ${FONT}`)).then(() => {
    lastKey = '';
    if (lastState) api.update(lastState);
  }, () => {});
  return api;
}
