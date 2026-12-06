// The 3D sorting scene at the top of the AOI review demo (three.js; start3d.js loads it with a dynamic import, so the
// page works without it): the AOI machine at the back, its belt, and two trays, "To people" and "Cleared", holding the
// 24 boards. Each board's top is its own drawing from draw.js, so the scene and the list match. Where everything sits
// comes from layout.js. There is no render loop: a frame is drawn after setup, a threshold change and a resize.
import * as THREE from 'three';
import { pickTier, wantsAntialias } from '../cafe-3d/perf.js';
import { COLS, ROWS, PITCH, BOARD, TRAY_X, TRAY_Z, placement, boardXZ, signText, fitDistance } from './layout.js';
import { boardSvg } from './draw.js';

const MAX_DPR = { low: 1.5, mid: 2, high: 2 };
const SHADOW_SIZE = { mid: 1024, high: 2048 }; // the low tier draws no shadows
const TRAYS = ['people', 'cleared'];
const RIM_COLOUR = { people: '#62cc86', cleared: '#5b6068' };
const SIGN_INK = { people: '#62cc86', cleared: '#d4d8dd' };
const AMBER = '#ffb020';
const ATLAS = { cols: 6, rows: 4 }; // one tile per board

// Sizes in tray units: a slot is PITCH.x by PITCH.z, a board BOARD.w by BOARD.d and BOARD.h thick
const TRAY_W = COLS * PITCH.x, TRAY_D = ROWS * PITCH.z; // inside of a tray
const RIM = { t: 0.08, h: 0.16 };
const FLOOR_Y = 0.04; // top of a tray's floor, where the boards lie
const MACHINE = { w: 3.2, h: 1.4, d: 1.4, z: -3.5 };
const MACHINE_FRONT = MACHINE.z + MACHINE.d / 2;
const BELT = { w: 1, h: 0.12, from: MACHINE_FRONT - 0.3, to: 0 }; // from inside the machine to between the trays
const MARK = { frame: 0.12, stick: 0.7, ball: 0.14 }; // a missed board: frame margin, stick height, ball radius

// The camera is fixed: 45° above the front, looking at TARGET. No orbit, no zoom.
const FOV = 35;
const ELEV = Math.PI / 4, SIN = Math.sin(ELEV), COS = Math.cos(ELEV);
const TARGET = new THREE.Vector3(0, 0, 0);
const FIT = 0.94; // every key point stays inside 94% of the view's half width and half height

// A sign stands in front of each tray, square to the camera, far enough forward that it never covers the front row
const SIGN = { w: 4.4, h: 1.1, z: TRAY_Z + TRAY_D / 2 + 1.14 };
SIGN.y = 0.03 + (SIGN.h / 2) * COS; // its bottom edge just above the floor

// What must stay in view: each tray's outer corners, each sign's corners and the machine's top corners
const KEY_POINTS = [];
for (const tray of TRAYS) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) KEY_POINTS.push([TRAY_X[tray] + sx * (TRAY_W / 2 + RIM.t), RIM.h, TRAY_Z + sz * (TRAY_D / 2 + RIM.t)]);
    for (const e of [-1, 1]) KEY_POINTS.push([TRAY_X[tray] + sx * SIGN.w / 2, SIGN.y + e * (SIGN.h / 2) * COS, SIGN.z - e * (SIGN.h / 2) * SIN]);
  }
}
for (const sx of [-1, 1]) for (const sz of [-1, 1]) KEY_POINTS.push([sx * MACHINE.w / 2, MACHINE.h, MACHINE.z + sz * MACHINE.d / 2]);

/** How far the camera sits from TARGET at this aspect: the nearest distance that keeps every key point inside FIT of
 * the view. fitDistance(aspect, half, FOV) is the distance at which `half` just fills half the view across (at aspect 1:
 * half the view's height). A point nearer the camera than the target, along the view, needs that much more distance.
 * Across binds on tall views (the trays' front corners); the height binds on short, wide strips (the machine's top and
 * the signs' bottom edge), so both trays, the machine and the signs fit at every aspect. */
function cameraDistance(aspect) {
  let d = 0;
  for (const [x, y, z] of KEY_POINTS) {
    const ry = y - TARGET.y, rz = z - TARGET.z;
    const nearer = ry * SIN + rz * COS; // how far in front of the target it is, along the view
    const up = Math.abs(ry * COS - rz * SIN); // how far above or below the target it is, on the view
    d = Math.max(d, fitDistance(aspect, Math.abs(x - TARGET.x) / FIT, FOV) + nearer, fitDistance(1, up / FIT, FOV) + nearer);
  }
  return d;
}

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

const solid = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
const mesh = (geometry, material, { cast = true, receive = true } = {}) => {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
};

// reduceMotion and onPick are part of the signature; the still scene has no motion and no taps.
export function createSortScene({ canvas, boards, threshold, gpu, quality, reduceMotion, onFirstFrame, onError, onPick }) {
  const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const tier = pickTier({ isMobile, deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, maxTextureSize: gpu?.maxTextureSize, override: quality });
  const shadows = tier !== 'low';
  const ranked = placement(boards, 0).map((p) => p.id); // a board's rank never changes with the threshold
  const pieces = new Map(); // board id → { group, marks }
  const signs = {}; // tray → { canvas, texture, n }
  const textures = [];
  let renderer = null, scene = null, camera = null, topMat = null, observer = null;
  let current = null, ready = false, dead = false, lost = false, queued = false, shownHidden = false, frames = 0;
  let raf = 0, timer = 0, lostTimer = 0;

  const fail = (err) => {
    if (dead) return;
    api.dispose();
    onError(err);
  };
  const safe = (fn) => (...args) => {
    try {
      fn(...args);
    } catch (err) {
      fail(err);
    }
  };

  // ------------------------------------------------------------------ drawing on demand
  function requestRender() {
    if (queued || dead || lost || !ready) return;
    queued = true;
    // The first frame is drawn even in a background tab, where animation frames wait, so the 15 s watchdog in the
    // page head never removes a scene that works. Every later frame waits for an animation frame.
    if (!frames && document.hidden) timer = setTimeout(frame, 0);
    else raf = requestAnimationFrame(frame);
  }
  function frame() {
    queued = false;
    if (dead || lost) return;
    try {
      renderer.render(scene, camera);
      if (++frames === 1) {
        shownHidden = document.hidden;
        onFirstFrame();
      }
    } catch (err) {
      fail(err);
    }
  }
  const onVisible = safe(() => {
    if (document.hidden || !shownHidden) return;
    shownHidden = false;
    requestRender(); // the first frame was drawn in a background tab: draw it once more now the tab is in front
  });

  const resize = safe(() => {
    if (dead) return;
    const box = canvas.parentElement, w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return; // hidden: the plain page is back
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_DPR[tier]));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const d = cameraDistance(camera.aspect);
    camera.position.set(TARGET.x, TARGET.y + d * SIN, TARGET.z + d * COS);
    camera.lookAt(TARGET);
    camera.far = d + 25;
    camera.updateProjectionMatrix();
    requestRender();
  });

  // A lost context gets 2 s to come back before the plain page returns
  const onLost = (e) => {
    e.preventDefault();
    lost = true;
    clearTimeout(lostTimer);
    lostTimer = setTimeout(() => {
      if (lost) fail(new Error('WebGL context lost'));
    }, 2000);
  };
  const onRestored = safe(() => {
    lost = false;
    clearTimeout(lostTimer);
    if (shadows) renderer.shadowMap.needsUpdate = true;
    requestRender();
  });

  // ------------------------------------------------------------------ the scene
  function addLights() {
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

  // A plain grey box with a dark opening for the belt and a small amber status light. No text, no logo.
  function addMachine() {
    const body = mesh(new THREE.BoxGeometry(MACHINE.w, MACHINE.h, MACHINE.d), solid('#8b929b', 0.5));
    body.position.set(0, MACHINE.h / 2, MACHINE.z);
    const opening = new THREE.Mesh(new THREE.PlaneGeometry(BELT.w + 0.3, 0.5), new THREE.MeshBasicMaterial({ color: '#0a0b0d' }));
    opening.position.set(0, 0.27, MACHINE_FRONT + 0.002);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshStandardMaterial({ color: AMBER, emissive: AMBER, emissiveIntensity: 1 }));
    lamp.position.set(MACHINE.w / 2 - 0.35, MACHINE.h - 0.3, MACHINE_FRONT + 0.05);
    scene.add(body, opening, lamp);
  }

  // A dark strip with two side rails, from the machine's opening to between the trays, ending in a roller
  function addBelt() {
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
  function addTray(tray, floorMat) {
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

  function addSign(tray) {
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
    signs[tray] = { canvas: c, texture, n: -1 };
  }

  // Redrawn only when its count changes. Both signs share one text size, the one that fits the longest text.
  function drawSign(tray, n) {
    const s = signs[tray];
    if (s.n === n) return;
    s.n = n;
    const g = s.canvas.getContext('2d'), w = s.canvas.width, h = s.canvas.height;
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
    s.texture.needsUpdate = true;
  }

  // Each board: a thin green slab with its drawing on top, and the missed marks (hidden until it is missed): an amber
  // frame on the floor just larger than the board, and an amber stick with a ball that stands above its neighbours.
  function addBoards() {
    const slab = new THREE.BoxGeometry(BOARD.w, BOARD.h, BOARD.d);
    const edgeMat = solid('#1f6b3a', 0.6);
    topMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 }); // gets the atlas once it is drawn
    const frameGeo = frameGeometry(BOARD.w + 2 * MARK.frame, BOARD.d + 2 * MARK.frame, BOARD.w - 0.02, BOARD.d - 0.02);
    const stickGeo = new THREE.CylinderGeometry(0.03, 0.03, MARK.stick, 8);
    const ballGeo = new THREE.SphereGeometry(MARK.ball, 16, 12);
    const amber = new THREE.MeshBasicMaterial({ color: AMBER });
    boards.forEach((b, i) => {
      const group = new THREE.Group();
      const edge = mesh(slab, edgeMat);
      const top = mesh(tileGeometry(i), topMat, { cast: false });
      top.position.y = BOARD.h / 2 + 0.002;
      const frame = new THREE.Mesh(frameGeo, amber);
      frame.position.y = -BOARD.h / 2 + 0.004;
      const stick = new THREE.Mesh(stickGeo, amber);
      stick.position.y = BOARD.h / 2 + MARK.stick / 2;
      const ball = new THREE.Mesh(ballGeo, amber);
      ball.position.y = BOARD.h / 2 + MARK.stick + MARK.ball * 0.5;
      const marks = new THREE.Group();
      marks.add(frame, stick, ball);
      marks.visible = false;
      group.userData.id = edge.userData.id = top.userData.id = b.id;
      group.add(edge, top, marks);
      scene.add(group);
      pieces.set(b.id, { group, marks });
    });
  }

  // Under the scene, an invisible floor that only shows the shadows (mid and high tiers)
  function addShadowFloor() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.35 }));
    floor.receiveShadow = true;
    scene.add(floor);
  }

  // One canvas of 6 × 4 tiles, each board's drawing from draw.js, decoded in parallel. The first frame waits for it.
  async function loadAtlas() {
    const size = tier === 'low' ? 128 : 256, tileH = size * 0.75;
    const pictures = await Promise.all(boards.map((b) => picture(boardSvg(b, { size }))));
    if (dead) return;
    const atlas = document.createElement('canvas');
    atlas.width = ATLAS.cols * size;
    atlas.height = ATLAS.rows * tileH;
    const g = atlas.getContext('2d');
    pictures.forEach((img, i) => g.drawImage(img, (i % ATLAS.cols) * size, Math.floor(i / ATLAS.cols) * tileH, size, tileH));
    const texture = new THREE.CanvasTexture(atlas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(tier === 'low' ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
    textures.push(texture);
    topMat.map = texture;
    topMat.needsUpdate = true;
    ready = true;
    requestRender();
  }

  // Every board straight into its slot for threshold t, the missed marks and the signs to match
  function place(t) {
    current = Number(t);
    const count = { people: 0, cleared: 0 };
    for (const p of placement(boards, current)) {
      const { group, marks } = pieces.get(p.id);
      const { x, z } = boardXZ(p.tray, p.rank);
      group.position.set(x, FLOOR_Y + BOARD.h / 2, z);
      marks.visible = p.missed;
      count[p.tray]++;
    }
    for (const tray of TRAYS) drawSign(tray, count[tray]);
    if (shadows) renderer.shadowMap.needsUpdate = true;
  }

  function build() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: wantsAntialias(devicePixelRatio, MAX_DPR[tier]), alpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (shadows) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false; // drawn again only when something moves (needsUpdate)
      renderer.shadowMap.needsUpdate = true;
    }
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#16181b'); // the page colour, so the scene sits in the page, not in a box
    camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 60);
    addLights();
    addMachine();
    addBelt();
    const trayFloor = solid('#2a2e34', 0.8);
    for (const tray of TRAYS) {
      addTray(tray, trayFloor);
      addSign(tray);
    }
    addBoards();
    if (shadows) addShadowFloor();
    place(threshold);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    document.addEventListener('visibilitychange', onVisible);
    observer = new ResizeObserver(resize);
    observer.observe(canvas.parentElement);
    resize();
    loadAtlas().catch(fail);
  }

  const api = {
    /** Boards to their trays for threshold t (a number or a numeric string). */
    setThreshold(t) {
      if (dead || Number(t) === current) return;
      try {
        place(t);
        requestRender();
      } catch (err) {
        fail(err);
      }
    },
    finishIntro() {}, // the still scene has no intro
    get stats() {
      return { tier, frames, dpr: renderer ? renderer.getPixelRatio() : 0, moving: false };
    },
    /** For browser checks: which tray each board is really in, read from where its mesh is (the people tray is on the
     * left, x < 0), in rank order. */
    trays() {
      const out = { people: [], cleared: [] };
      for (const id of ranked) {
        const piece = pieces.get(id);
        if (piece) out[piece.group.position.x < 0 ? 'people' : 'cleared'].push(id);
      }
      return out;
    },
    dispose() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      clearTimeout(lostTimer);
      observer?.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      document.removeEventListener('visibilitychange', onVisible);
      const geometries = new Set(), materials = new Set();
      scene?.traverse((o) => {
        o.shadow?.dispose(); // the key light's shadow map
        if (o.geometry) geometries.add(o.geometry);
        for (const m of [].concat(o.material ?? [])) materials.add(m);
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      if (renderer) {
        renderer.dispose();
        if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); // hand the GPU memory back
      }
    },
  };

  try {
    build();
  } catch (err) {
    fail(err);
  }
  return api;
}
