// Kopi Contoh in 3D — every surface texture, drawn by code on canvases as the page loads.
// Seeded, so the shop looks the same on every visit. Each texture is { map, roughnessMap, bumpMap, metres }:
// `map` is the colour (sRGB); `roughnessMap` and `bumpMap` are one packed linear "surface" texture
// (R = height for bumpMap, G = roughness, B = a per-texture extra: puddle mask on the road and walkway,
// metal mask on the sign). `metres` is how many metres one copy of the texture spans [x, y].
import * as THREE from 'three';
import { rng, makeNoise, fbmP, makeField, sampleField } from './noise.js';
import { MENU } from './data.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

const C = {
  cream: rgb('#e9dcc1'),
  ochre: rgb('#d9bf86'),
  pandan: rgb('#4d6e52'),
  greyPlaster: rgb('#b2a58f'),
  brick: rgb('#8a5a44'),
  kaya: '#d9a441',
  ink: '#2a2624',
};

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// Fill a w×h canvas pixel by pixel. fn(u, v, px) gets u, v in [0, 1) (v = 0 at the top) and writes
// px[0..3] as 0–255.
function paint(w, h, fn) {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  const d = img.data;
  const px = [0, 0, 0, 255];
  let i = 0;
  for (let y = 0; y < c.height; y++) {
    const v = (y + 0.5) / c.height;
    for (let x = 0; x < c.width; x++) {
      px[3] = 255;
      fn((x + 0.5) / c.width, v, px);
      d[i] = px[0];
      d[i + 1] = px[1];
      d[i + 2] = px[2];
      d[i + 3] = px[3];
      i += 4;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Scale a tiling canvas up through a repeating pattern, so the smoothing wraps at the edges (no seam).
function drawTiled(g, src, w, h, op = 'source-over', alpha = 1) {
  const p = g.createPattern(src, 'repeat');
  p.setTransform(new DOMMatrix().scale(w / src.width, h / src.height));
  g.save();
  g.globalCompositeOperation = op;
  g.globalAlpha = alpha;
  g.imageSmoothingQuality = 'high';
  g.fillStyle = p;
  g.fillRect(0, 0, w, h);
  g.restore();
}

// A small tile of white noise, overlaid at full size for fine surface grain.
const grainCache = new Map();
function grain(seed) {
  if (!grainCache.has(seed)) {
    const r = rng(seed);
    grainCache.set(
      seed,
      paint(128, 128, (u, v, px) => {
        const k = 90 + r() * 76;
        px[0] = px[1] = px[2] = k;
      }),
    );
  }
  return grainCache.get(seed);
}
function addGrain(g, w, h, seed, alpha, op = 'overlay') {
  const p = g.createPattern(grain(seed), 'repeat');
  g.save();
  g.globalCompositeOperation = op;
  g.globalAlpha = alpha;
  g.fillStyle = p;
  g.fillRect(0, 0, w, h);
  g.restore();
}

// A 256 px tile of mid-scale noise, overlaid so flat areas get blotches between grain and mottling.
const detailCache = new Map();
function addDetail(g, w, h, seed, alpha, scale = 1) {
  if (!detailCache.has(seed)) {
    const n = makeNoise(seed + 501);
    detailCache.set(seed, paint(256, 256, (u, v, px) => {
      const k = fbmP(n, u * 8, v * 8, 4, 8) * 255;
      px[0] = px[1] = px[2] = k;
    }));
  }
  const p = g.createPattern(detailCache.get(seed), 'repeat');
  p.setTransform(new DOMMatrix().scale(scale, scale));
  g.save();
  g.globalCompositeOperation = 'overlay';
  g.globalAlpha = alpha;
  g.fillStyle = p;
  g.fillRect(0, 0, w, h);
  g.restore();
}

// Draw a shape at (x, y) and again across any edge it is near, so it wraps on a tiling texture.
function wrapped(w, h, x, y, reach, draw, wrapY = true) {
  const xs = [0];
  const ys = [0];
  if (x < reach) xs.push(w);
  if (x > w - reach) xs.push(-w);
  if (wrapY && y < reach) ys.push(h);
  if (wrapY && y > h - reach) ys.push(-h);
  for (const dx of xs) for (const dy of ys) draw(x + dx, y + dy);
}

// ---------- plaster family: walls, upper facade, columns ----------

function plaster(o) {
  const { w, h, seed, base, dado = null, flakes = 0, damp = 0, streaks = 0.5, cracks = 0, patches = 0 } = o;
  const n = makeNoise(seed);
  const n2 = makeNoise(seed + 11);
  const n3 = makeNoise(seed + 23);
  const px0 = Math.max(1, Math.round((4 * w) / h)); // x period, so the wall repeats sideways
  const lw = w >> 1;
  const lh = h >> 1;
  const dadoTop = dado ? 0.74 : 9;
  // Per column: where the rising-damp tide line sits (v from the top).
  const tide = new Float32Array(lw);
  for (let x = 0; x < lw; x++) tide[x] = 0.63 + 0.12 * (fbmP(n2, ((x + 0.5) / lw) * px0 * 2, 0.5, 3, px0 * 2) - 0.5);
  const mF = makeField(32 * px0, 128, (u, v) => fbmP(n, u * px0, v * 4, 4, px0, 0), false);
  const sF = streaks ? makeField(96 * px0, 16, (u, v) => fbmP(n3, u * px0 * 6, v * 0.8, 3, px0 * 6, 0), false) : null;
  const surf = new Uint8ClampedArray(lw * lh * 4);
  let si = 0;
  const color = paint(lw, lh, (u, v, px) => {
    const x = u * px0;
    const y = v * 4;
    const m = sampleField(mF, u, v);
    let c = base;
    let height = 0.6 + (m - 0.5) * 0.12;
    let rough = 0.88;
    // Painted dado band near the floor.
    let k = 0.9 + (m - 0.5) * 0.35;
    if (v > dadoTop) {
      c = dado;
      rough = 0.55;
      k = 0.92 + (m - 0.5) * 0.12; // enamel paint: even, not blotchy
    }
    // Water streaks running down from the top.
    if (streaks) {
      const s = sampleField(sF, u, v);
      const streak = smooth(0.6, 0.78, s) * (1 - v) * (1 - v) * streaks;
      k *= (1 - streak * 0.25) * (1 - smooth(0.07, 0, v) * 0.2 * streaks);
    }
    let col = [c[0] * k, c[1] * k, c[2] * k];
    // Rising damp: darker, browner below a wavy tide line, with a pale salt line on it.
    if (damp) {
      const t = tide[Math.min(lw - 1, Math.floor(u * lw))];
      const below = smooth(t - 0.005, t + 0.09, v) * damp * (0.75 + 0.5 * m);
      col = lerp3(col, [col[0] * 0.8, col[1] * 0.74, col[2] * 0.62], below);
      const line = Math.exp(-(((v - t) / 0.004) ** 2)) * damp;
      col = lerp3(col, [col[0] * 0.8, col[1] * 0.75, col[2] * 0.66], line * 0.18);
      const salt = Math.exp(-(((v - t + 0.008) / 0.005) ** 2)) * damp;
      col = lerp3(col, [236, 230, 214], salt * 0.12);
      rough -= below * 0.1;
    }
    // Thin dark line along the top of the dado.
    if (dado && Math.abs(v - dadoTop) < 0.0035) {
      col = [col[0] * 0.45, col[1] * 0.45, col[2] * 0.45];
    }
    // Paint flaking off near the floor, showing grey plaster and, deeper, brick.
    if (flakes && v > 0.68) {
      const f = fbmP(n2, x * 6, y * 6, 4, px0 * 6, 0);
      const t = 0.75 - 0.45 * Math.max(0, v - 0.7) * flakes;
      if (f > t) {
        const inner = smooth(t, t + 0.025, f);
        const under = f > t + 0.14 ? C.brick : C.greyPlaster;
        const kk = (0.78 + 0.22 * inner) * (0.9 + (m - 0.5) * 0.3);
        col = [under[0] * kk, under[1] * kk, under[2] * kk];
        height = f > t + 0.14 ? 0.36 : 0.45;
        rough = 0.96;
      } else if (f > t - 0.012) {
        col = [col[0] * 1.08, col[1] * 1.08, col[2] * 1.08]; // lifted paint edge catches light
        height += 0.06;
      }
    }
    px[0] = col[0];
    px[1] = col[1];
    px[2] = col[2];
    surf[si++] = height * 255;
    surf[si++] = clamp01(rough + (m - 0.5) * 0.06) * 255;
    surf[si++] = 0;
    surf[si++] = 255;
  });

  const map = canvas(w, h);
  const g = map.getContext('2d');
  drawTiled(g, color, w, h);
  const r = rng(seed + 5);
  // Repainted patches: soft rectangles a shade off the wall colour.
  for (let i = 0; i < patches; i++) {
    const pw = (0.12 + r() * 0.2) * w;
    const ph = (0.08 + r() * 0.15) * h;
    const x = r() * w;
    const y = (0.1 + r() * 0.6) * h;
    const tone = r() > 0.5 ? 1.05 : 0.95;
    g.save();
    g.filter = `blur(${Math.round(w / 70)}px)`;
    g.fillStyle = `rgba(${base[0] * tone},${base[1] * tone},${base[2] * tone},0.3)`;
    wrapped(w, h, x, y, pw, (xx, yy) => g.fillRect(xx, yy, pw, ph), false);
    g.restore();
  }
  // Hairline cracks: short random walks, a dark line with a light lip beside it.
  for (let i = 0; i < cracks; i++) {
    let x = r() * w;
    let y = (0.05 + r() * 0.7) * h;
    let a = Math.PI / 2 + (r() - 0.5) * 1.2;
    const pts = [[x, y]];
    const steps = 10 + Math.floor(r() * 18);
    for (let s = 0; s < steps; s++) {
      a += (r() - 0.5) * 0.9;
      x += Math.cos(a) * h * 0.012;
      y += Math.sin(a) * h * 0.012;
      pts.push([x, y]);
    }
    for (const [dx, col, lw2] of [[1, 'rgba(255,250,235,0.35)', 1], [0, 'rgba(50,40,30,0.55)', 1.2]]) {
      g.strokeStyle = col;
      g.lineWidth = lw2 * (w / 1024) * 1.4;
      for (const off of [-w, 0, w]) {
        g.beginPath();
        pts.forEach(([px, py], j) => (j ? g.lineTo(px + off + dx, py + dx) : g.moveTo(px + off + dx, py + dx)));
        g.stroke();
      }
    }
  }
  addDetail(g, w, h, seed, 0.28, w / 512);
  addGrain(g, w, h, seed, 0.22);

  const s = canvas(lw, lh);
  s.getContext('2d').putImageData(new ImageData(surf, lw, lh), 0, 0);
  return { map, surf: s };
}

// ---------- floor: an original four-colour encaustic tile ----------

function drawTile(g, T, r) {
  const P = { cream: '#e4d5b6', teal: '#2d5a55', terra: '#a4462e', mustard: '#c89a3a' };
  const circle = (x, y, rad, fill) => {
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  };
  g.fillStyle = P.cream;
  g.fillRect(0, 0, T, T);
  // Diamond lattice through the edge midpoints (it joins up across tiles).
  g.strokeStyle = C.ink;
  g.lineWidth = T * 0.014;
  g.beginPath();
  g.moveTo(T / 2, 0);
  g.lineTo(T, T / 2);
  g.lineTo(T / 2, T);
  g.lineTo(0, T / 2);
  g.closePath();
  g.stroke();
  // Corner rings: four tiles meet to make a full target.
  for (const [x, y] of [[0, 0], [T, 0], [0, T], [T, T]]) {
    circle(x, y, T * 0.3, C.ink);
    circle(x, y, T * 0.292, P.teal);
    circle(x, y, T * 0.225, P.mustard);
    circle(x, y, T * 0.16, P.cream);
    circle(x, y, T * 0.08, P.terra);
  }
  // Half-discs on the edge midpoints.
  for (const [x, y] of [[T / 2, 0], [T, T / 2], [T / 2, T], [0, T / 2]]) {
    circle(x, y, T * 0.075, C.ink);
    circle(x, y, T * 0.067, P.terra);
    circle(x, y, T * 0.03, P.cream);
  }
  // Centre: an eight-point star from two squares.
  const star = (s, fill) => {
    g.fillStyle = fill;
    for (const rot of [0, Math.PI / 4]) {
      g.save();
      g.translate(T / 2, T / 2);
      g.rotate(rot);
      g.fillRect(-s, -s, 2 * s, 2 * s);
      g.restore();
    }
  };
  star(T * 0.186, C.ink);
  star(T * 0.176, P.terra);
  circle(T / 2, T / 2, T * 0.118, C.ink);
  circle(T / 2, T / 2, T * 0.11, P.mustard);
  circle(T / 2, T / 2, T * 0.065, P.cream);
  circle(T / 2, T / 2, T * 0.03, P.teal);
  // Four small teal leaves on the diagonals.
  g.fillStyle = P.teal;
  for (let k = 0; k < 4; k++) {
    g.save();
    g.translate(T / 2, T / 2);
    g.rotate(Math.PI / 4 + (k * Math.PI) / 2);
    g.beginPath();
    g.ellipse(T * 0.29, 0, T * 0.045, T * 0.02, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // Age: each tile fades a little differently.
  g.fillStyle = `rgba(226,214,192,${0.05 + r() * 0.14})`;
  g.fillRect(0, 0, T, T);
}

function floorTiles({ S, seed }) {
  const N = 4;
  const T = S / N;
  const gap = Math.max(1.5, S / 340);
  const r = rng(seed);
  const n = makeNoise(seed);
  const map = canvas(S, S);
  const g = map.getContext('2d');
  g.fillStyle = '#6a6256';
  g.fillRect(0, 0, S, S);
  const chips = [];
  for (let ty = 0; ty < N; ty++) {
    for (let tx = 0; tx < N; tx++) {
      g.save();
      g.translate(tx * T, ty * T);
      g.beginPath();
      g.rect(gap / 2, gap / 2, T - gap, T - gap);
      g.clip();
      drawTile(g, T, r);
      g.restore();
      // A chipped corner on some tiles.
      if (r() < 0.14) {
        const cx = tx * T + (r() < 0.5 ? gap : T - gap);
        const cy = ty * T + (r() < 0.5 ? gap : T - gap);
        const pts = [];
        const k = 3 + Math.floor(r() * 3);
        for (let i = 0; i < k; i++) {
          const a = (i / k) * Math.PI * 2;
          const rad = T * (0.03 + r() * 0.05);
          pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
        }
        chips.push(pts);
      }
    }
  }
  const poly = (gg, pts, sc = 1) => {
    gg.beginPath();
    pts.forEach(([x, y], i) => (i ? gg.lineTo(x * sc, y * sc) : gg.moveTo(x * sc, y * sc)));
    gg.closePath();
    gg.fill();
  };
  g.fillStyle = '#8b8275';
  for (const pts of chips) poly(g, pts);
  // Wear: scuffed, duller patches where feet go.
  const wear = paint(S / 8, S / 8, (u, v, px) => {
    const w = fbmP(n, u * 3, v * 3, 4, 3);
    px[0] = 200;
    px[1] = 188;
    px[2] = 166;
    px[3] = smooth(0.5, 0.75, w) * 60;
  });
  drawTiled(g, wear, S, S);
  addGrain(g, S, S, seed, 0.22);

  const s = canvas(S / 2, S / 2);
  const sg = s.getContext('2d');
  sg.fillStyle = 'rgb(180,72,0)';
  sg.fillRect(0, 0, S / 2, S / 2);
  const wearS = paint(S / 8, S / 8, (u, v, px) => {
    const w = fbmP(n, u * 3, v * 3, 4, 3);
    px[0] = 0;
    px[1] = smooth(0.45, 0.75, w) * 110;
    px[2] = 0;
  });
  drawTiled(sg, wearS, S / 2, S / 2, 'lighter');
  sg.fillStyle = 'rgb(70,235,0)';
  for (let i = 0; i <= N; i++) {
    sg.fillRect((i * T) / 2 - gap / 2, 0, gap, S / 2);
    sg.fillRect(0, (i * T) / 2 - gap / 2, S / 2, gap);
  }
  sg.fillStyle = 'rgb(110,220,0)';
  for (const pts of chips) poly(sg, pts, 0.5);
  return { map, surf: s };
}

// ---------- wood planks ----------

function woodPlanks({ S, seed }) {
  const planks = 6;
  const n = makeNoise(seed);
  const n2 = makeNoise(seed + 7);
  const r = rng(seed);
  const tint = Array.from({ length: planks }, () => [0.86 + r() * 0.22, r() * 4, r()]);
  const lw = S / 2;
  const surf = new Uint8ClampedArray(lw * lw * 4);
  let si = 0;
  const dark = rgb('#4a2816');
  const light = rgb('#9a6238');
  const warpF = makeField(64, 384, (u, v) => fbmP(n, u * 4, v * 24, 3, 4, 24));
  const fineF = makeField(32, 768, (u, v) => fbmP(n2, u * 2, v * 96, 2, 2, 96));
  const wornF = makeField(32, 32, (u, v) => fbmP(n, u * 2, v * 2, 3, 2));
  const color = paint(lw, lw, (u, v, px) => {
    const p = Math.min(planks - 1, Math.floor(v * planks));
    const lv = v * planks - p;
    const [k, off, ph] = tint[p];
    const uu = u + off / 4;
    const warp = sampleField(warpF, uu, v);
    const ring = 0.5 + 0.5 * Math.sin((lv * 2.2 + warp * 2.6 + ph * 6) * Math.PI * 2);
    const fine = sampleField(fineF, uu, v);
    const t = clamp01(ring * 0.6 + fine * 0.45 - 0.02);
    let col = lerp3(dark, light, t);
    col = [col[0] * k, col[1] * k, col[2] * k];
    const edge = Math.min(lv, 1 - lv) * (lw / planks);
    const gapShade = smooth(0, 2.5, edge);
    const worn = smooth(0.55, 0.8, sampleField(wornF, u, v));
    px[0] = col[0] * (0.35 + 0.65 * gapShade);
    px[1] = col[1] * (0.35 + 0.65 * gapShade);
    px[2] = col[2] * (0.35 + 0.65 * gapShade);
    surf[si++] = (0.25 + 0.5 * gapShade + fine * 0.15) * 255;
    surf[si++] = clamp01(0.3 + (1 - t) * 0.15 + worn * 0.25 + (1 - gapShade) * 0.5) * 255;
    surf[si++] = 0;
    surf[si++] = 255;
  });
  const map = canvas(S, S);
  const g = map.getContext('2d');
  drawTiled(g, color, S, S);
  // One butt joint per plank.
  const s = canvas(lw, lw);
  s.getContext('2d').putImageData(new ImageData(surf, lw, lw), 0, 0);
  const sg = s.getContext('2d');
  for (let p = 0; p < planks; p++) {
    const x = r() * S;
    g.fillStyle = 'rgba(30,16,8,0.85)';
    g.fillRect(x, (p / planks) * S, Math.max(1.5, S / 512), S / planks);
    sg.fillStyle = 'rgb(60,200,0)';
    sg.fillRect(x / 2, (p / planks) * lw, 1, lw / planks);
  }
  addGrain(g, S, S, seed, 0.12);
  return { map, surf: s };
}

// ---------- marble table tops ----------

function marble({ S, seed }) {
  const n = makeNoise(seed);
  const n2 = makeNoise(seed + 3);
  const lw = S / 2;
  const surf = new Uint8ClampedArray(lw * lw * 4);
  let si = 0;
  const wF = makeField(128, 128, (u, v) => fbmP(n, u * 2, v * 2, 2, 2));
  const cF = makeField(128, 128, (u, v) => fbmP(n2, u * 3 + 3, v * 3 + 1, 2, 3));
  const color = paint(lw, lw, (u, v, px) => {
    const w = sampleField(wF, u, v);
    const cloud = sampleField(cF, u, v);
    const sa = 1 - Math.abs(Math.sin(Math.PI * 2 * (u + v) + (w - 0.5) * 7));
    const sb = 1 - Math.abs(Math.sin(Math.PI * 2 * (2 * u - v) + (cloud - 0.5) * 8 + 1.7));
    const vein = Math.pow(sa, 36) + Math.pow(sa, 6) * 0.12;
    const fine = Math.pow(sb, 60) * 0.5 + Math.pow(sb, 8) * 0.05;
    const veins = clamp01(vein + fine);
    let col = lerp3([241, 237, 230], [221, 217, 211], cloud);
    col = lerp3(col, [128, 126, 124], veins * 0.85);
    px[0] = col[0];
    px[1] = col[1];
    px[2] = col[2];
    surf[si++] = 128;
    surf[si++] = clamp01(0.1 + veins * 0.12 + cloud * 0.05) * 255;
    surf[si++] = 0;
    surf[si++] = 255;
  });
  const s = canvas(lw, lw);
  s.getContext('2d').putImageData(new ImageData(surf, lw, lw), 0, 0);
  return { map: color, surf: s };
}

// ---------- clay roof: pan and cover tiles in staggered courses ----------

function roofTiles({ S, seed }) {
  const pairs = 6; // each pair = a wide concave pan and a narrow rounded cover
  const rows = 7;
  const n = makeNoise(seed);
  const r = rng(seed);
  const pieces = Array.from({ length: pairs * rows * 2 }, () => [0.86 + r() * 0.24, r() < 0.1 ? 0.8 : 1]);
  const lw = S / 2;
  const surf = new Uint8ClampedArray(lw * lw * 4);
  let si = 0;
  const coverCol = rgb('#bb6442');
  const panCol = rgb('#9c5034');
  const moss = rgb('#4f5a2c');
  const mF = makeField(192, 192, (u, v) => fbmP(n, u * 6, v * 6, 4, 6));
  const color = paint(lw, lw, (u, v, px) => {
    const pu = u * pairs;
    const pi = Math.floor(pu);
    const lu = pu - pi;
    const cover = lu > 0.58;
    const lc = cover ? (lu - 0.58) / 0.42 : lu / 0.58;
    const vv = v * rows;
    const row = Math.min(rows - 1, Math.floor(vv));
    const lv = vv - row;
    const [k, dark] = pieces[(row * pairs + pi) * 2 + (cover ? 1 : 0)];
    const bulge = Math.sin(Math.PI * lc);
    // Light from the left: covers are bright on top and fall off to the right; pans sit in the
    // shadow of the cover to their left.
    let shade = cover ? 0.66 + 0.42 * bulge - 0.16 * lc : 0.72 + 0.1 * bulge - 0.3 * (1 - smooth(0, 0.32, lc));
    shade *= 0.5 + 0.5 * smooth(0, 0.1, lv); // shadow under the piece above
    if (lv > 0.94) shade *= 1.08; // the lip catches light
    const m = sampleField(mF, u, v);
    const mossy = smooth(0.55, 0.8, m) * (cover ? 0.2 : 1) * smooth(0.4, 1, lv);
    const base = cover ? coverCol : panCol;
    const kk = k * dark * shade;
    let col = [base[0] * kk, base[1] * kk, base[2] * kk];
    col = lerp3(col, [moss[0] * shade, moss[1] * shade, moss[2] * shade], mossy * 0.7);
    px[0] = col[0];
    px[1] = col[1];
    px[2] = col[2];
    surf[si++] = clamp01((cover ? 0.55 + 0.4 * bulge : 0.42 - 0.15 * bulge) * smooth(0, 0.08, lv)) * 255;
    surf[si++] = clamp01(0.72 + mossy * 0.25) * 255;
    surf[si++] = 0;
    surf[si++] = 255;
  });
  const map = canvas(S, S);
  const g = map.getContext('2d');
  drawTiled(g, color, S, S);
  addDetail(g, S, S, seed, 0.25, S / 512);
  addGrain(g, S, S, seed, 0.2);
  const s = canvas(lw, lw);
  s.getContext('2d').putImageData(new ImageData(surf, lw, lw), 0, 0);
  return { map, surf: s };
}

// ---------- asphalt road, with a puddle mask in the surface B channel ----------

function asphalt({ S, seed }) {
  const n = makeNoise(seed);
  const n2 = makeNoise(seed + 9);
  const lw = S / 2;
  const surf = new Uint8ClampedArray(lw * lw * 4);
  let si = 0;
  const tF = makeField(128, 128, (u, v) => fbmP(n, u * 4, v * 4, 4, 4));
  const pF = makeField(128, 128, (u, v) => fbmP(n2, u * 3, v * 3, 4, 3));
  const color = paint(lw, lw, (u, v, px) => {
    const tone = sampleField(tF, u, v);
    const pud = smooth(0.56, 0.63, sampleField(pF, u, v));
    const k = 52 + tone * 26 - pud * 8;
    px[0] = k;
    px[1] = k;
    px[2] = k + 2;
    surf[si++] = (0.55 - pud * 0.2 + tone * 0.1) * 255;
    surf[si++] = clamp01(0.78 + (tone - 0.5) * 0.2) * 255;
    surf[si++] = pud * 255;
    surf[si++] = 255;
  });
  const map = canvas(S, S);
  const g = map.getContext('2d');
  drawTiled(g, color, S, S);
  const r = rng(seed);
  // Repair patches.
  for (let i = 0; i < 3; i++) {
    const pw = (0.15 + r() * 0.2) * S;
    const ph = (0.1 + r() * 0.15) * S;
    const x = r() * S;
    const y = r() * S;
    const fill = 'rgba(30,30,32,0.22)';
    wrapped(S, S, x, y, Math.max(pw, ph), (xx, yy) => {
      g.fillStyle = fill;
      g.fillRect(xx, yy, pw, ph);
      g.strokeStyle = 'rgba(18,18,18,0.25)';
      g.lineWidth = S / 700;
      g.strokeRect(xx, yy, pw, ph);
    });
  }
  // Aggregate: light and dark stones.
  for (let i = 0; i < S * 6; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = (0.4 + r() * 1.3) * (S / 1024);
    g.fillStyle = r() < 0.55 ? `rgba(150,148,142,${0.25 + r() * 0.4})` : `rgba(18,18,20,${0.3 + r() * 0.4})`;
    g.fillRect(x, y, rad, rad);
  }
  // Cracks.
  g.strokeStyle = 'rgba(15,15,16,0.5)';
  g.lineWidth = S / 1100;
  for (let i = 0; i < 4; i++) {
    let x = r() * S;
    let y = r() * S;
    let a = r() * Math.PI * 2;
    const pts = [[x, y]];
    for (let s = 0; s < 34; s++) {
      a += (r() - 0.5) * 1.6;
      x += Math.cos(a) * S * 0.006;
      y += Math.sin(a) * S * 0.006;
      pts.push([x, y]);
    }
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      g.beginPath();
      pts.forEach(([px, py], j) => (j ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy)));
      g.stroke();
    }
  }
  // An oil stain.
  const ox = r() * S;
  const oy = r() * S;
  wrapped(S, S, ox, oy, S * 0.12, (xx, yy) => {
    const grad = g.createRadialGradient(xx, yy, 0, xx, yy, S * 0.1);
    grad.addColorStop(0, 'rgba(12,10,14,0.45)');
    grad.addColorStop(1, 'rgba(12,10,14,0)');
    g.fillStyle = grad;
    g.fillRect(xx - S * 0.1, yy - S * 0.1, S * 0.2, S * 0.2);
  });
  addGrain(g, S, S, seed, 0.3);
  const s = canvas(lw, lw);
  s.getContext('2d').putImageData(new ImageData(surf, lw, lw), 0, 0);
  return { map, surf: s };
}

// ---------- terrazzo walkway (the five-foot way) ----------

function terrazzo({ S, seed }) {
  const n = makeNoise(seed);
  const r = rng(seed);
  const slabs = 4;
  const map = canvas(S, S);
  const g = map.getContext('2d');
  const base = paint(S / 4, S / 4, (u, v, px) => {
    const t = fbmP(n, u * 4, v * 4, 4, 4);
    px[0] = 178 + t * 24;
    px[1] = 170 + t * 22;
    px[2] = 156 + t * 20;
  });
  drawTiled(g, base, S, S);
  const chipCols = ['#f3efe7', '#f3efe7', '#8f8a84', '#2c2927', '#9a5238', '#5d7f6a', '#c9b48a'];
  const sc = S / 1024;
  for (let i = 0; i < 4200 * sc * sc; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = (1.6 + r() * r() * 7) * sc;
    const k = 4 + Math.floor(r() * 3);
    const a0 = r() * Math.PI;
    g.fillStyle = chipCols[Math.floor(r() * chipCols.length)];
    wrapped(S, S, x, y, rad * 2, (xx, yy) => {
      g.beginPath();
      for (let j = 0; j < k; j++) {
        const a = a0 + (j / k) * Math.PI * 2;
        const rr = rad * (0.6 + r() * 0.5);
        j ? g.lineTo(xx + Math.cos(a) * rr, yy + Math.sin(a) * rr) : g.moveTo(xx + Math.cos(a) * rr, yy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    });
  }
  // Grime, then slab joints (dark divider strips).
  const grime = paint(S / 8, S / 8, (u, v, px) => {
    const t = fbmP(n, u * 2 + 7, v * 2 + 3, 3, 2);
    px[0] = 70;
    px[1] = 62;
    px[2] = 52;
    px[3] = smooth(0.45, 0.8, t) * 90;
  });
  drawTiled(g, grime, S, S);
  g.fillStyle = 'rgba(70,64,56,0.9)';
  const j = Math.max(1.5, 3 * sc);
  for (let i = 0; i <= slabs; i++) {
    g.fillRect((i * S) / slabs - j / 2, 0, j, S);
    g.fillRect(0, (i * S) / slabs - j / 2, S, j);
  }
  addGrain(g, S, S, seed, 0.15);
  const lw = S / 4;
  const surf = paint(lw, lw, (u, v, px) => {
    const t = fbmP(n, u * 2 + 7, v * 2 + 3, 3, 2);
    const pud = smooth(0.62, 0.68, fbmP(n, u * 3 + 20, v * 3 + 20, 3, 3));
    px[0] = 128;
    px[1] = clamp01(0.42 + smooth(0.45, 0.8, t) * 0.3) * 255;
    px[2] = pud * 255;
  });
  const sg = surf.getContext('2d');
  sg.fillStyle = 'rgb(60,230,0)';
  for (let i = 0; i <= slabs; i++) {
    sg.fillRect((i * lw) / slabs - 1, 0, 2, lw);
    sg.fillRect(0, (i * lw) / slabs - 1, lw, 2);
  }
  return { map, surf };
}

// ---------- louvred shutters (one window: two leaves) ----------

function shutters({ S, seed }) {
  const w = S / 2;
  const h = S;
  const r = rng(seed);
  const map = canvas(w, h);
  const g = map.getContext('2d');
  const s = canvas(w / 2, h / 2);
  const sg = s.getContext('2d');
  const paintGreen = [62, 107, 78];
  const frame = w * 0.07;
  g.fillStyle = '#2b4a37';
  g.fillRect(0, 0, w, h);
  sg.fillStyle = 'rgb(150,140,0)';
  sg.fillRect(0, 0, w / 2, h / 2);
  const leaf = w / 2;
  const slat = h * 0.032;
  for (let L = 0; L < 2; L++) {
    const x0 = L * leaf;
    // Stiles and rails.
    g.fillStyle = `rgb(${paintGreen.join(',')})`;
    g.fillRect(x0 + 2, 2, leaf - 4, h - 4);
    const panels = [[frame, h * 0.47], [h * 0.53, h - frame]];
    for (const [y0, y1] of panels) {
      g.fillStyle = '#1e3427';
      g.fillRect(x0 + frame, y0, leaf - 2 * frame, y1 - y0);
      sg.fillStyle = 'rgb(40,170,0)';
      sg.fillRect((x0 + frame) / 2, y0 / 2, (leaf - 2 * frame) / 2, (y1 - y0) / 2);
      for (let y = y0 + slat * 0.2; y < y1 - slat * 0.6; y += slat) {
        const grad = g.createLinearGradient(0, y, 0, y + slat * 0.85);
        grad.addColorStop(0, 'rgb(118,160,128)');
        grad.addColorStop(0.35, `rgb(${paintGreen.join(',')})`);
        grad.addColorStop(1, 'rgb(34,60,44)');
        g.fillStyle = grad;
        g.fillRect(x0 + frame, y, leaf - 2 * frame, slat * 0.85);
        const sgr = sg.createLinearGradient(0, y / 2, 0, (y + slat * 0.85) / 2);
        sgr.addColorStop(0, 'rgb(230,140,0)');
        sgr.addColorStop(1, 'rgb(90,150,0)');
        sg.fillStyle = sgr;
        sg.fillRect((x0 + frame) / 2, y / 2, (leaf - 2 * frame) / 2, (slat * 0.85) / 2);
      }
    }
    // Hinges on the outer edge.
    g.fillStyle = '#2a2a28';
    for (const hy of [0.12, 0.88]) g.fillRect(L === 0 ? x0 + 3 : x0 + leaf - 3 - w * 0.03, h * hy, w * 0.03, h * 0.04);
  }
  // Gap between the leaves.
  g.fillStyle = '#10180f';
  g.fillRect(leaf - 1.5, 0, 3, h);
  // Chipped paint showing grey wood, mostly near the bottom.
  for (let i = 0; i < 160; i++) {
    const x = r() * w;
    const y = Math.pow(r(), 0.6) * h;
    const rad = (0.5 + r() * 2.5) * (S / 1024);
    g.fillStyle = `rgba(150,140,124,${0.5 + r() * 0.4})`;
    g.beginPath();
    g.ellipse(x, y, rad * 1.6, rad, r() * Math.PI, 0, Math.PI * 2);
    g.fill();
    sg.fillStyle = 'rgb(100,235,0)';
    sg.fillRect(x / 2 - rad / 2, y / 2 - rad / 4, rad, rad / 2);
  }
  // Sun-faded paint.
  const n = makeNoise(seed);
  const fade = paint(w / 8, h / 8, (u, v, px) => {
    px[0] = 200;
    px[1] = 214;
    px[2] = 190;
    px[3] = smooth(0.45, 0.8, fbmP(n, u * 3, v * 6, 3, 3, 6)) * 70;
  });
  drawTiled(g, fade, w, h);
  addGrain(g, w, h, seed, 0.15);
  return { map, surf: s };
}

// ---------- chalk menu board and shop sign (their text waits for the fonts) ----------

function chalkBoard({ S, seed }) {
  const w = Math.round(S * 0.75);
  const h = S;
  const n = makeNoise(seed);
  const map = canvas(w, h);
  const g = map.getContext('2d');
  const board = paint(w / 4, h / 4, (u, v, px) => {
    const t = fbmP(n, u * 4, v * 5, 4, 4, 5);
    const k = smooth(0.42, 0.8, t);
    px[0] = 30 + k * 22;
    px[1] = 39 + k * 22;
    px[2] = 34 + k * 20;
  });
  drawTiled(g, board, w, h);
  // Old eraser sweeps.
  const r = rng(seed);
  g.save();
  g.filter = `blur(${Math.round(S / 120)}px)`;
  for (let i = 0; i < 7; i++) {
    g.fillStyle = `rgba(220,225,215,${0.03 + r() * 0.04})`;
    g.beginPath();
    g.ellipse(r() * w, r() * h, w * (0.15 + r() * 0.25), h * (0.02 + r() * 0.04), (r() - 0.5) * 0.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  addGrain(g, w, h, seed, 0.2);
  const blank = g.getImageData(0, 0, w, h);

  const write = () => {
    g.putImageData(blank, 0, 0);
    const layer = canvas(w, h);
    const l = layer.getContext('2d');
    const chalk = '#efeadf';
    l.fillStyle = chalk;
    l.textBaseline = 'alphabetic';
    l.textAlign = 'center';
    l.font = `700 ${Math.round(h * 0.12)}px Fraunces, Georgia, serif`;
    l.save();
    l.translate(w / 2, h * 0.16);
    l.rotate(-0.025);
    l.fillText('Menu', 0, 0);
    l.restore();
    // Squiggle under the title.
    l.strokeStyle = C.kaya;
    l.lineWidth = h * 0.006;
    l.lineCap = 'round';
    l.beginPath();
    for (let x = 0; x <= 1; x += 0.02) {
      const xx = w * (0.3 + x * 0.4);
      const yy = h * 0.195 + Math.sin(x * Math.PI * 6) * h * 0.006;
      x ? l.lineTo(xx, yy) : l.moveTo(xx, yy);
    }
    l.stroke();
    MENU.slice(0, 4).forEach((item, i) => {
      const y = h * (0.32 + i * 0.135);
      l.textAlign = 'left';
      l.fillStyle = chalk;
      l.font = `500 ${Math.round(h * 0.05)}px Fraunces, Georgia, serif`;
      l.fillText(item.name, w * 0.09, y);
      const nameW = l.measureText(item.name).width;
      l.textAlign = 'right';
      l.fillStyle = C.kaya;
      l.font = `700 ${Math.round(h * 0.045)}px "DM Sans", system-ui, sans-serif`;
      l.fillText(item.price, w * 0.91, y);
      const priceW = l.measureText(item.price).width;
      l.fillStyle = 'rgba(239,234,223,0.55)';
      for (let x = w * 0.09 + nameW + h * 0.02; x < w * 0.91 - priceW - h * 0.015; x += h * 0.018) {
        l.fillRect(x, y - h * 0.004, h * 0.006, h * 0.006);
      }
      l.textAlign = 'left';
      l.fillStyle = 'rgba(239,234,223,0.7)';
      l.font = `400 ${Math.round(h * 0.028)}px "DM Sans", system-ui, sans-serif`;
      l.fillText(item.note, w * 0.09, y + h * 0.042);
    });
    // A cup with steam, and a nudge toward the counter.
    l.strokeStyle = chalk;
    l.lineWidth = h * 0.0055;
    const cx = w * 0.3;
    const cy = h * 0.89;
    l.beginPath();
    l.moveTo(cx - h * 0.045, cy - h * 0.035);
    l.lineTo(cx - h * 0.035, cy + h * 0.03);
    l.lineTo(cx + h * 0.035, cy + h * 0.03);
    l.lineTo(cx + h * 0.045, cy - h * 0.035);
    l.closePath();
    l.stroke();
    l.beginPath();
    l.arc(cx + h * 0.055, cy - h * 0.005, h * 0.018, -Math.PI / 2, Math.PI / 2);
    l.stroke();
    for (const dx of [-0.018, 0.012]) {
      l.beginPath();
      for (let t = 0; t <= 1; t += 0.1) {
        const xx = cx + h * dx + Math.sin(t * Math.PI * 2) * h * 0.01;
        const yy = cy - h * 0.05 - t * h * 0.06;
        t ? l.lineTo(xx, yy) : l.moveTo(xx, yy);
      }
      l.stroke();
    }
    l.fillStyle = chalk;
    l.textAlign = 'left';
    l.font = `500 ${Math.round(h * 0.034)}px Fraunces, Georgia, serif`;
    l.fillText('Ask Abang Tapi', w * 0.42, h * 0.9);
    // Make it chalky: knock out tiny specks, then soften.
    l.globalCompositeOperation = 'destination-out';
    const rr = rng(seed + 1);
    for (let i = 0; i < w * h * 0.02; i++) {
      l.fillStyle = `rgba(0,0,0,${0.3 + rr() * 0.6})`;
      l.fillRect(rr() * w, rr() * h, 1 + rr() * 1.5, 1 + rr() * 1.5);
    }
    g.save();
    g.filter = 'blur(0.5px)';
    g.globalAlpha = 0.92;
    g.drawImage(layer, 0, 0);
    g.restore();
  };
  return { map, surf: null, write };
}

function drawTapirMark(g, cx, cy, size, { body = '#1d1b1c', band = '#f1ebdf' } = {}) {
  const s = size;
  g.save();
  g.translate(cx, cy);
  // Legs.
  g.fillStyle = body;
  for (const lx of [-0.42, -0.26, 0.2, 0.36]) {
    g.beginPath();
    g.roundRect(lx * s, 0.05 * s, 0.11 * s, 0.32 * s, 0.04 * s);
    g.fill();
  }
  // Body with the white saddle band.
  g.save();
  g.beginPath();
  g.ellipse(0, 0, 0.55 * s, 0.27 * s, 0, 0, Math.PI * 2);
  g.fillStyle = body;
  g.fill();
  g.clip();
  g.fillStyle = band;
  g.fillRect(-0.2 * s, -0.4 * s, 0.38 * s, 0.8 * s);
  g.restore();
  // Head, snout, ear, eye.
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0.58 * s, -0.12 * s, 0.2 * s, 0.17 * s, -0.2, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(0.7 * s, -0.2 * s);
  g.quadraticCurveTo(0.95 * s, -0.12 * s, 0.93 * s, 0.06 * s);
  g.lineTo(0.84 * s, 0.07 * s);
  g.quadraticCurveTo(0.82 * s, -0.04 * s, 0.68 * s, -0.02 * s);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(0.5 * s, -0.3 * s, 0.07 * s, 0.09 * s, -0.3, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = band;
  g.lineWidth = 0.025 * s;
  g.stroke();
  g.fillStyle = band;
  g.beginPath();
  g.arc(0.62 * s, -0.15 * s, 0.03 * s, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function shopSign({ S, seed }) {
  const w = S;
  const h = Math.round(S / 4);
  const map = canvas(w, h);
  const g = map.getContext('2d');
  const s = canvas(w / 2, h / 2);
  const sg = s.getContext('2d');
  const n = makeNoise(seed);
  const board = paint(w / 4, h / 4, (u, v, px) => {
    const t = fbmP(n, u * 2, v * 24, 3, 2, 24);
    px[0] = 26 + t * 14;
    px[1] = 48 + t * 16;
    px[2] = 37 + t * 12;
  });
  drawTiled(g, board, w, h);
  addGrain(g, w, h, seed, 0.15);
  const blank = g.getImageData(0, 0, w, h);

  // Everything gold is drawn twice: in colour on the map, and as "raised, glossy, metal" on the surface.
  const shapes = (gg, sc, gold, text) => {
    gg.save();
    gg.scale(sc, sc);
    gg.strokeStyle = gold;
    gg.lineWidth = h * 0.025;
    gg.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
    gg.lineWidth = h * 0.01;
    gg.strokeRect(h * 0.13, h * 0.13, w - h * 0.26, h - h * 0.26);
    // Badge ring.
    gg.lineWidth = h * 0.03;
    gg.beginPath();
    gg.arc(h * 0.62, h / 2, h * 0.3, 0, Math.PI * 2);
    gg.stroke();
    if (text) {
      gg.fillStyle = gold;
      gg.textAlign = 'center';
      gg.font = `700 ${Math.round(h * 0.44)}px Fraunces, Georgia, serif`;
      gg.fillText('Kopi Contoh', w * 0.56, h * 0.58);
      gg.font = `700 ${Math.round(h * 0.1)}px "DM Sans", system-ui, sans-serif`;
      gg.letterSpacing = `${Math.round(h * 0.04)}px`;
      gg.fillText('KEDAI KOPI', w * 0.56, h * 0.82);
      gg.letterSpacing = '0px';
    }
    gg.restore();
  };
  const goldFill = () => {
    const grad = g.createLinearGradient(0, h * 0.15, 0, h * 0.85);
    grad.addColorStop(0, '#f4d589');
    grad.addColorStop(0.5, '#d9a441');
    grad.addColorStop(1, '#9c7027');
    return grad;
  };
  const draw = (text) => {
    g.putImageData(blank, 0, 0);
    sg.fillStyle = 'rgb(128,150,0)';
    sg.fillRect(0, 0, w / 2, h / 2);
    // Badge: cream disc with the tapir mark.
    g.fillStyle = '#efe6d2';
    g.beginPath();
    g.arc(h * 0.62, h / 2, h * 0.3, 0, Math.PI * 2);
    g.fill();
    drawTapirMark(g, h * 0.58, h * 0.5, h * 0.24);
    g.save();
    g.translate(0, h * 0.012);
    shapes(g, 1, 'rgba(0,0,0,0.45)', text); // drop shadow
    g.restore();
    shapes(g, 1, goldFill(), text);
    shapes(sg, 0.5, 'rgb(210,70,255)', text);
  };
  draw(false);
  return { map, surf: s, write: () => draw(true) };
}

// ---------- "Buka / Open" sign that hangs on the front pier ----------

function doorSign({ S, seed }) {
  const w = Math.round(S * 0.375);
  const h = Math.round(S * 0.25);
  const map = canvas(w, h);
  const g = map.getContext('2d');
  const n = makeNoise(seed);
  const board = paint(w / 4, h / 4, (u, v, px) => {
    const t = fbmP(n, u * 2, v * 10, 3, 2, 10);
    px[0] = 34 + t * 14;
    px[1] = 62 + t * 16;
    px[2] = 47 + t * 12;
  });
  drawTiled(g, board, w, h);
  const blank = g.getImageData(0, 0, w, h);
  const draw = (text) => {
    g.putImageData(blank, 0, 0);
    g.strokeStyle = '#efe6d2';
    g.lineWidth = h * 0.03;
    g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
    if (!text) return;
    g.fillStyle = '#efe6d2';
    g.textAlign = 'center';
    g.font = `700 ${Math.round(h * 0.36)}px Fraunces, Georgia, serif`;
    g.fillText('Buka', w / 2, h * 0.52);
    g.fillStyle = C.kaya;
    g.font = `700 ${Math.round(h * 0.13)}px "DM Sans", system-ui, sans-serif`;
    g.letterSpacing = `${Math.round(h * 0.03)}px`;
    g.fillText('OPEN', w / 2, h * 0.78);
    g.letterSpacing = '0px';
  };
  draw(false);
  addGrain(g, w, h, seed, 0.12);
  return { map, surf: null, write: () => draw(true) };
}

// ---------- the set ----------

const METRES = {
  plaster: [3.6, 3.6],
  plasterUpper: [3.2, 3.2],
  column: [1.6, 3.6],
  floor: [1.2, 1.2],
  wood: [1.5, 1.5],
  marble: [0.8, 0.8],
  roof: [2, 1.5],
  asphalt: [4, 4],
  walkway: [2, 2],
  shutter: [1.1, 2.2],
  menuBoard: [0.75, 1],
  sign: [4, 1],
  doorSign: [0.36, 0.24],
};

export function makeCodeTextures({ size = 1024, anisotropy = 4 } = {}) {
  const S = size;
  const timings = {};
  const timed = (name, f) => {
    const t0 = performance.now();
    const r = f();
    timings[name] = Math.round(performance.now() - t0);
    return r;
  };
  const raw = {
    plaster: timed('plaster', () => plaster({ w: S, h: S, seed: 11, base: C.cream, dado: C.pandan, flakes: 0.7, damp: 1, streaks: 0.5 })),
    plasterUpper: timed('plasterUpper', () => plaster({ w: S, h: S, seed: 23, base: C.ochre, streaks: 0.8, cracks: 5, patches: 4 })),
    column: timed('column', () => plaster({ w: S / 2, h: S, seed: 37, base: C.cream, dado: C.pandan, flakes: 0.25, damp: 0.6, streaks: 0.6 })),
    floor: timed('floor', () => floorTiles({ S, seed: 41 })),
    wood: timed('wood', () => woodPlanks({ S, seed: 53 })),
    marble: timed('marble', () => marble({ S, seed: 67 })),
    roof: timed('roof', () => roofTiles({ S, seed: 71 })),
    asphalt: timed('asphalt', () => asphalt({ S, seed: 83 })),
    walkway: timed('walkway', () => terrazzo({ S, seed: 97 })),
    shutter: timed('shutter', () => shutters({ S, seed: 101 })),
    menuBoard: timed('menuBoard', () => chalkBoard({ S, seed: 113 })),
    sign: timed('sign', () => shopSign({ S, seed: 127 })),
    doorSign: timed('doorSign', () => doorSign({ S, seed: 131 })),
  };
  const out = {};
  const writers = [];
  for (const [name, t] of Object.entries(raw)) {
    const map = new THREE.CanvasTexture(t.map);
    map.colorSpace = THREE.SRGBColorSpace;
    const surf = t.surf ? new THREE.CanvasTexture(t.surf) : null;
    for (const tex of [map, surf]) {
      if (!tex) continue;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = anisotropy;
      tex.name = name;
    }
    out[name] = { map, roughnessMap: surf, bumpMap: surf, metres: METRES[name] };
    if (t.write) writers.push(() => {
      t.write();
      map.needsUpdate = true;
      if (surf) surf.needsUpdate = true;
    });
  }
  // Text waits for the web fonts (or 2.5 s, then falls back), so the first frame is never held up.
  const fonts = Promise.all([
    document.fonts.load('700 64px Fraunces'),
    document.fonts.load('500 64px Fraunces'),
    document.fonts.load('700 32px "DM Sans"'),
    document.fonts.load('400 32px "DM Sans"'),
  ]).catch(() => {});
  const ready = Promise.race([fonts, new Promise((res) => setTimeout(res, 2500))]).then(() => writers.forEach((f) => f()));
  Object.defineProperty(out, 'ready', { value: ready, enumerable: false });
  Object.defineProperty(out, 'timings', { value: timings, enumerable: false });
  return out;
}

export { drawTapirMark };
