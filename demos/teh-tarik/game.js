// Teh tarik: the scene, drawing, input and HUD. The rules live in rules.js; the pixel renderer is engine.js,
// a classic script loaded first, whose globals (W, H, pix, zb, sphere, box, figure, …) this module draws with.
import { BAND, SPLASH, newRound, press, step, isFlowing, statusFor } from './rules.js';

/* ---------- scene ---------- */
const K = 1.8;                                   // the tea maker is drawn 1.8x the engine's default figure
const MAN = { x: -0.6, y: 0.2 };                 // stands behind the counter, facing +x
const COUNTER_TOP = 2.15;
const TEH = [176, 110, 60], FOAM = [238, 218, 182], STEEL = [170, 176, 182], MARBLE = [228, 226, 220];
const TILE_A = [228, 220, 200], TILE_B = [216, 207, 186], TILE_GREEN = [92, 138, 108], GROUT = [178, 170, 152];
const PAL = { shirt: [46, 104, 78], stripe: [232, 232, 222], legs: [58, 56, 64], hair: [34, 28, 24], skin: [196, 146, 110] };
const KIND_FLOOR = 1;

function groundColor(x, y, ix, iy, i) {
  const edge = Math.pow(Math.pow(Math.abs(x) / 7.2, 4) + Math.pow(Math.abs(y) / 6.2, 4), 0.25);
  const rough = edge + (noise(x * 1.3, y * 1.3) - 0.5) * 0.13;
  if (rough > 1.04) return 0;
  if (rough > 0.93 && hash(ix, iy) < (rough - 0.93) / 0.11) return 0;
  if (Math.abs(x) < 5.6 && Math.abs(y) < 4.6) {
    kinds[i] = KIND_FLOOR;
    const tx = Math.floor(x / 0.8), ty = Math.floor(y / 0.8), fx = x / 0.8 - tx, fy = y / 0.8 - ty;
    if (fx < 0.08 || fy < 0.08) return rgb(...GROUT);
    const base = Math.abs(x) > 4.7 || Math.abs(y) > 3.7 ? TILE_GREEN : (tx + ty) & 1 ? TILE_A : TILE_B;
    const v = 0.93 + noise(x * 2, y * 2) * 0.1 + hash(tx, ty) * 0.05;   // close tones: wide steps read as a checkerboard
    return rgb(base[0] * v, base[1] * v, base[2] * v);
  }
  kinds[i] = KIND_GRASS;
  const t = noise(x * 0.9, y * 0.9) * 1.15 + (hash(ix, iy) - 0.5) * 0.55 - 0.08;
  return rgb(...GRASS[clamp(Math.floor(t * 4.2), 0, 3)]);
}

const pristinePix = new Uint32Array(W * H);
function bake() {
  zb.fill(-1e9);
  pix.fill(PAPER);
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + 0.5, iy + 0.5), i = iy * W + ix, c = groundColor(g.x, g.y, ix, iy, i);
    if (!c) continue;
    pix[i] = c; ground[i] = 1;
    zb[i] = ((g.x + g.y) / R2) * COS;
  }
  growGrass();
  groundZ.set(zb);

  // two back walls with the green band of an old kopitiam
  box(-5.6, -4.6, 0, -5.2, 4.6, 4.4, [234, 226, 206], 1);
  box(-5.2, -4.6, 0, 5.6, -4.2, 4.4, [226, 218, 198], 2);
  box(-5.2, -4.2, 1.3, -5.12, 4.6, 1.75, TILE_GREEN, 3);
  box(-5.2, -4.2, 1.3, 5.6, -4.12, 1.75, TILE_GREEN, 4);
  // counter: wood body, marble top, a kettle and a row of cups
  box(0.7, -2.6, 0, 1.6, 2.6, 2.0, [128, 88, 56], 5);
  box(0.6, -2.7, 2.0, 1.7, 2.7, COUNTER_TOP, MARBLE, 6);
  capsule([1.15, -2.05, 2.3], [1.15, -2.05, 2.75], 0.3, 0.26, () => STEEL, 'gloss');
  capsule([1.15, -2.05, 2.85], [1.35, -1.75, 2.75], 0.07, 0.05, () => STEEL, 'gloss');
  for (const y of [1.5, 1.95, 2.4]) capsule([1.2, y, 2.25], [1.2, y, 2.4], 0.15, 0.15, () => [240, 238, 230], 'gloss');
  // marble table and red plastic stools
  box(2.8, -2.6, 1.45, 4.1, -1.3, 1.57, MARBLE, 7);
  box(3.4, -2.0, 0, 3.5, -1.9, 1.45, [62, 58, 56], 8);
  for (const [x, y] of [[3.45, -0.5], [4.8, -1.95]]) box(x - 0.3, y - 0.3, 0, x + 0.3, y + 0.3, 0.95, [182, 56, 46], 9);
  // potted plant by the wall
  box(-3.9, 2.6, 0, -3.1, 3.4, 0.8, [172, 94, 64], 10);
  growTree(-3.5, 3.0, 0.45, 180, 3);

  for (let y = -2.6; y <= 2.6; y += 0.3) castShadow(1.15, y, 1.05, 0.55);
  castShadow(3.45, -1.95, 1.5, 0.75);
  castShadow(3.45, -0.5, 0.5, 0.4); castShadow(4.8, -1.95, 0.5, 0.4);
  castShadow(-3.5, 3.0, 0.4, 0.5);
  pendingShadows.length = 0;
  flushShadows();
  bakeOcclusion();
  staticShadow.set(shadowMask);
  applyShadows(groundZ);
  pristinePix.set(pix);
  bakedPix.set(pix);
  bakedZ.set(zb);
}

/* ---------- state ---------- */
const BEST_KEY = 'kopi-contoh-teh-tarik-best';
const readBest = () => { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; } };
const G = newRound(readBest());
let drops = [], time = 0, lastPhase = G.phase;

// the left hand, worked out the same way engine.js's figure() places it (yaw 0, no lean or crouch)
function leftHand(armL) {
  const a = Math.sin(armL + 0.2) * 0.9, c = 2.2 - Math.cos(armL + 0.2) * 0.9;
  return [MAN.x + a * K, MAN.y - 0.43 * K, c * K];
}
// 2.3, not higher: above that the raised mug sits behind the head and the start of the pour is lost
const armsFor = (pull) => ({ armR: lerp(1.55, 2.3, ease(pull)), armL: 1.1 });

function setHolding(down) {
  const wasDone = G.phase === 'done';
  press(G, down);
  if (down && wasDone) { bakedPix.set(pristinePix); drops = []; }   // a new round wipes the old stains
}

function update(dt) {
  time += dt;
  if (step(G, dt)) {
    const b = leftHand(armsFor(G.pull).armL), a = Math.random() * 6.283, sp = 1 + Math.random() * 1.6;
    drops.push({ x: b[0], y: b[1], z: b[2] + 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 1.5 + Math.random() * 1.5 });
  }
  for (const d of drops) {
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vz -= 14 * dt;
    const onCounter = d.x > 0.6 && d.x < 1.7 && Math.abs(d.y) < 2.7, floor = onCounter ? COUNTER_TOP : 0;
    if (d.z <= floor) { d.done = true; stain(d.x, d.y, floor); }
  }
  drops = drops.filter((d) => !d.done);
  if (G.phase !== lastPhase) {
    if (G.phase === 'done') { try { localStorage.setItem(BEST_KEY, String(G.best)); } catch { /* private mode */ } }
    lastPhase = G.phase;
  }
}
function stain(x, y, z) {
  const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
  for (const dx of [0, 1]) {
    const i = iy * W + ix + dx;
    if (ix + dx >= 0 && ix + dx < W && iy >= 0 && iy < H && bakedPix[i] !== PAPER) bakedPix[i] = rampOf(TEH)[1];
  }
}

/* ---------- drawing ---------- */
function mug(h) {
  const a = [h[0] + 0.06, h[1], h[2] - 0.24], b = [h[0] + 0.06, h[1], h[2] + 0.2];
  capsule(a, b, 0.2, 0.2, () => STEEL, 'gloss');
  pendingShadows.push(a, 0.2, b, 0.2);
}
function draw() {
  pix.set(bakedPix);
  zb.set(bakedZ);
  pendingShadows.length = 0;
  const { armR, armL } = armsFor(G.pull);
  const top = figure(MAN.x, MAN.y, 0, { armR, armL, stance: 0.12, scale: K }, PAL, dynamicAdd);
  const bot = leftHand(armL);
  mug(top); mug(bot);
  if (G.poured > 0) {
    const f = G.foam / G.poured;
    sphere(bot[0] + 0.06, bot[1], bot[2] + 0.26 + 0.1 * f, 0.16, f > 0.35 ? FOAM : TEH, 'solid');
  }
  if (isFlowing(G)) {
    // the tea leaves the lip sideways, then falls: x/y linear along the path, z quadratic, so the angle reads
    const s = [top[0] + 0.1, top[1] - 0.14, top[2] + 0.3], e = [bot[0] + 0.06, bot[1], bot[2] + 0.36];
    const wob = STILL ? 0 : 0.025;
    for (let k = 0; k <= 48; k++) {
      const t = k / 48;
      sphere(lerp(s[0], e[0], t), lerp(s[1], e[1], t) + Math.sin(time * 31 + t * 9) * wob * t,
        s[2] + (e[2] - s[2]) * t * t, 0.06, TEH, 'solid');
    }
    if (!STILL) for (let k = 0; k < 3; k++) {
      sphere(e[0] + (Math.random() - 0.5) * 0.3, e[1] + (Math.random() - 0.5) * 0.3, e[2] + Math.random() * 0.15, 0.05, FOAM, 'solid');
    }
  }
  for (const d of drops) { sphere(d.x, d.y, d.z, 0.07, TEH, 'solid'); castShadow(d.x, d.y, d.z, 0.07, 1, 0); }
  const windT = STILL ? 0 : Math.floor(time * WIND_FPS) / WIND_FPS;
  drawLeaves(windT);
  drawTufts(windT);
  flushShadows();
  applyShadows(bakedZ);
  shadeEdges();
  if (G.phase === 'ready') { const p = project(top[0], top[1], top[2] + 0.9); drawArrow(p.sx, p.sy, time); }
  ctx.putImageData(image, 0, 0);
  hud();
}

/* ---------- HUD ---------- */
const stage = document.getElementById('stage');
const meter = document.getElementById('meter'), statusNode = document.getElementById('status'), bestNode = document.getElementById('best');
for (let k = 0; k < 10; k++) meter.appendChild(document.createElement('i'));
let lastStatus = '', lastBest = -1, lastLeft = -1;
function hud() {
  const left = Math.ceil(G.tea * 10);
  if (left !== lastLeft) { [...meter.children].forEach((n, k) => n.classList.toggle('off', k >= left)); lastLeft = left; }
  if (G.best !== lastBest) { bestNode.textContent = G.best ? `Best ${G.best}%` : ''; lastBest = G.best; }
  const s = statusFor(G);
  if (s !== lastStatus) { statusNode.textContent = s; lastStatus = s; }
}

/* ---------- fit: frame the diorama itself (not the white canvas around it), whole device pixels only ---------- */
let bounds = { x0: 0, y0: 0, x1: W, y1: H };
function measureBounds() {                        // the baked scene's non-white box, plus room for splashes
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    if (bakedPix[iy * W + ix] === PAPER) continue;
    if (ix < x0) x0 = ix; if (ix > x1) x1 = ix; if (iy < y0) y0 = iy; if (iy > y1) y1 = iy;
  }
  const m = 6;
  bounds = { x0: Math.max(0, x0 - m), y0: Math.max(0, y0 - m), x1: Math.min(W, x1 + m), y1: Math.min(H, y1 + m) };
}
function fitStage() {
  const dpr = window.devicePixelRatio || 1, w = stage.clientWidth, h = stage.clientHeight;
  const bw = bounds.x1 - bounds.x0, bh = bounds.y1 - bounds.y0;
  // leave room for the HUD lines above and below the diorama
  const room = Math.min((w * 0.94) / bw, (h - 110) / bh);
  const scale = Math.max(1, Math.floor(room * dpr)) / dpr;
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  canvas.style.left = `${Math.round(w / 2 - ((bounds.x0 + bounds.x1) / 2) * scale)}px`;
  canvas.style.top = `${Math.round(h / 2 - ((bounds.y0 + bounds.y1) / 2) * scale)}px`;
}

/* ---------- input: hold anywhere on the stage, or hold Space ---------- */
stage.addEventListener('pointerdown', (e) => {
  if (e.button > 0 || e.target.closest('a')) return;
  e.preventDefault();
  setHolding(true);
});
addEventListener('pointerup', () => setHolding(false));
addEventListener('pointercancel', () => setHolding(false));
addEventListener('blur', () => setHolding(false));
stage.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  if (e.target.closest?.('a')) return;
  e.preventDefault();
  if (!e.repeat) setHolding(true);
});
addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') setHolding(false); });

/* ---------- boot ---------- */
bake();
measureBounds();
addEventListener('resize', fitStage);
fitStage();
let last = performance.now();
function frame(now) {
  update(Math.min(0.04, (now - last) / 1000));
  last = now;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.documentElement.classList.add('ready');
// for checks in the browser console
window.__tehTarik = { G, step: (dt) => { update(dt); draw(); }, press: setHolding };
