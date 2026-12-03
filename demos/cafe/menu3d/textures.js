// Kopi Contoh menu in 3D — textures drawn in code on first use, then kept: marble, toast, crumb, crema,
// foam, a soft contact shadow and a wisp of steam. Each is a small canvas, so the menu downloads no images.
// The noisy ones are painted a few rows at a time (slicer.js), so the page never freezes while they are made;
// until one is done it shows a flat colour, then onTexturePainted's listener is told to draw a fresh frame.
import * as THREE from 'three';
import { makeNoise, fbmP, rng } from '../../cafe-3d/noise.js';
import { createSlicer } from './slicer.js';

const slicer = createSlicer({ budgetMs: 6 });
let painted = () => {};
/** Call fn whenever a texture finishes painting. */
export function onTexturePainted(fn) {
  painted = fn;
}

const cache = new Map();
const once = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};

// draw(g, w, h, ready): paint the canvas; a painter that finishes later calls ready() when it is done.
function canvasTexture(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  draw(g, w, h, () => {
    t.needsUpdate = true;
    painted();
  });
  return t;
}

// Per-pixel fill, a few rows at a time: shade(u, v) returns [r, g, b] (0–255), or [r, g, b, a].
// Meanwhile an opaque texture shows the colour at its middle (a see-through one stays clear); when the last row
// is in, after(g, w, h) draws anything that goes on top, then ready() is called.
function pixels(g, w, h, shade, ready, after) {
  const mid = shade(0.5, 0.5);
  if (mid.length === 3) {
    g.fillStyle = `rgb(${mid[0]}, ${mid[1]}, ${mid[2]})`;
    g.fillRect(0, 0, w, h);
  }
  const img = g.createImageData(w, h);
  const d = img.data;
  const row = (y) => {
    for (let x = 0; x < w; x++) {
      const c = shade(x / w, y / h);
      const i = (y * w + x) * 4;
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = c.length > 3 ? c[3] : 255;
    }
  };
  slicer.add(h, row, () => {
    g.putImageData(img, 0, 0);
    after?.(g, w, h);
    ready();
  });
}

const mix = (a, b, k) => a + (b - a) * k;
const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

/** White kopitiam marble: soft cloud, a few long grey veins that fade in and out (not contour rings). */
export function marbleTexture(size = 512) {
  return once(`marble${size}`, () =>
    canvasTexture(size, size, (g, w, h, ready) => {
      const n = makeNoise(11);
      const n2 = makeNoise(29);
      const base = hex('#f5f2ec');
      const cloud = hex('#e4e0d8');
      const vein = hex('#8f8a86');
      pixels(g, w, h, (u, v) => {
        const c = fbmP(n, u * 4, v * 4, 4);
        const warp = fbmP(n2, u * 2.2 + 7, v * 2.2, 5);
        const t = (u * 1.3 + v * 0.7 + warp * 2.6) * Math.PI * 1.4;
        const line = 1 - Math.abs(Math.sin(t));
        const fade = smooth(0.45, 0.75, fbmP(n, u * 1.5 + 3, v * 1.5 + 9, 3)); // veins come and go
        const thin = Math.pow(line, 26) * fade;
        const haze = Math.pow(line, 5) * 0.18 * fade;
        let col = mix3(base, cloud, smooth(0.45, 0.8, c) * 0.7);
        col = mix3(col, vein, clamp01(thin * 0.85 + haze));
        return col;
      }, ready);
    }),
  );
}

/** A soft round contact shadow (alpha in a black texture). */
export function shadowTexture() {
  return once('shadow', () =>
    canvasTexture(128, 128, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      r.addColorStop(0, 'rgba(40,24,14,0.62)');
      r.addColorStop(0.45, 'rgba(40,24,14,0.38)');
      r.addColorStop(0.8, 'rgba(40,24,14,0.08)');
      r.addColorStop(1, 'rgba(40,24,14,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
    }),
  );
}

/** Charcoal-toasted bread: golden crumb, darker edges, grill stripes. UVs span the slice 0–1. */
export function toastTexture() {
  return once('toast', () =>
    canvasTexture(256, 256, (g, w, h, ready) => {
      const n = makeNoise(5);
      const light = hex('#e2b06a');
      const dark = hex('#a8642c');
      const char = hex('#4a2a14');
      pixels(g, w, h, (u, v) => {
        const crumb = fbmP(n, u * 24, v * 24, 3);
        const edge = 1 - smooth(0.0, 0.14, Math.min(u, v, Math.abs(1 - u - v) * 0.7));
        let col = mix3(light, dark, clamp01(crumb * 0.55 + edge * 0.6));
        const stripe = Math.abs(Math.sin((u + v * 0.35) * Math.PI * 7));
        const grill = Math.pow(1 - stripe, 6) * smooth(0.3, 0.7, fbmP(n, u * 6 + 4, v * 6, 2));
        col = mix3(col, char, clamp01(grill * 0.75));
        return col;
      }, ready);
    }),
  );
}

/** Bread crust for the sides of the toast. */
export function crustTexture() {
  return once('crust', () =>
    canvasTexture(128, 128, (g, w, h, ready) => {
      const n = makeNoise(8);
      pixels(g, w, h, (u, v) => mix3(hex('#9b5a28'), hex('#5e3417'), fbmP(n, u * 18, v * 18, 3)), ready);
    }),
  );
}

/** Pandan chiffon crumb: light green, airy, with small pores stretched upward. */
export function spongeTexture() {
  return once('sponge', () =>
    canvasTexture(256, 256, (g, w, h, ready) => {
      const n = makeNoise(17);
      const a = hex('#a9d06e');
      const b = hex('#86b24f');
      pixels(g, w, h, (u, v) => mix3(a, b, fbmP(n, u * 10, v * 6, 4) * 0.8), ready, () => {
        const r = rng(3);
        for (let i = 0; i < 520; i++) {
          const x = r() * w;
          const y = r() * h;
          const s = 0.6 + r() * 2.2;
          g.fillStyle = r() < 0.65 ? 'rgba(78,112,40,0.42)' : 'rgba(225,244,190,0.45)';
          g.beginPath();
          g.ellipse(x, y, s, s * (1.4 + r()), 0, 0, Math.PI * 2);
          g.fill();
        }
      });
    }),
  );
}

/** The golden-brown top and outside of the chiffon. */
export function chiffonCrustTexture() {
  return once('chiffonCrust', () =>
    canvasTexture(128, 128, (g, w, h, ready) => {
      const n = makeNoise(23);
      pixels(g, w, h, (u, v) => mix3(hex('#c8a052'), hex('#94702e'), fbmP(n, u * 12, v * 12, 4)), ready);
    }),
  );
}

/** Black kopi: dark in the middle, a warm brown edge where it meets the cup, a few bubbles at the rim. */
export function kopiTexture() {
  return once('kopi', () =>
    canvasTexture(256, 256, (g, w) => {
      const c = w / 2;
      const r = g.createRadialGradient(c, c, 0, c, c, c);
      r.addColorStop(0, '#140904');
      r.addColorStop(0.72, '#1d0e06');
      r.addColorStop(0.93, '#4a2610');
      r.addColorStop(1, '#6b3a18');
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
      const rnd = rng(9);
      for (let i = 0; i < 40; i++) {
        const a = rnd() * Math.PI * 2;
        const d = c * (0.84 + rnd() * 0.12);
        g.fillStyle = 'rgba(150,96,52,0.55)';
        g.beginPath();
        g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 1 + rnd() * 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }),
  );
}

/** Flat white: brown crema with a white heart of latte art. */
export function latteTexture() {
  return once('latte', () =>
    canvasTexture(256, 256, (g, w) => {
      const c = w / 2;
      const r = g.createRadialGradient(c, c, 0, c, c, c);
      r.addColorStop(0, '#a5683a');
      r.addColorStop(0.8, '#8a512a');
      r.addColorStop(1, '#6a3b1c');
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
      g.save();
      g.filter = 'blur(2.5px)';
      g.fillStyle = '#f4e8d4';
      g.beginPath();
      g.moveTo(c, c + 62); // the heart's point, toward the cup's handle side
      g.bezierCurveTo(c - 22, c + 28, c - 74, c + 2, c - 60, c - 38);
      g.bezierCurveTo(c - 48, c - 70, c - 10, c - 66, c, c - 36);
      g.bezierCurveTo(c + 10, c - 66, c + 48, c - 70, c + 60, c - 38);
      g.bezierCurveTo(c + 74, c + 2, c + 22, c + 28, c, c + 62);
      g.fill();
      g.strokeStyle = '#f4e8d4';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(c, c + 60);
      g.lineTo(c, c + 96);
      g.stroke();
      g.restore();
      g.strokeStyle = 'rgba(244,232,212,0.35)';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(c, c, c - 10, 0, Math.PI * 2);
      g.stroke();
    }),
  );
}

/** The foam head on teh tarik: pale caramel with small bubbles. */
export function foamTexture() {
  return once('foam', () =>
    canvasTexture(256, 256, (g, w, h, ready) => {
      const n = makeNoise(41);
      pixels(g, w, h, (u, v) => mix3(hex('#efd9b6'), hex('#d8b585'), fbmP(n, u * 8, v * 8, 4) * 0.9), ready, () => {
        const r = rng(12);
        for (let i = 0; i < 300; i++) {
          const s = 0.8 + r() * 3.5;
          g.strokeStyle = 'rgba(170,125,75,0.35)';
          g.lineWidth = 0.8;
          g.beginPath();
          g.arc(r() * w, r() * h, s, 0, Math.PI * 2);
          g.stroke();
        }
      });
    }),
  );
}

/** One soft wisp of steam (white, alpha only). */
export function steamTexture() {
  return once('steam', () =>
    canvasTexture(64, 128, (g, w, h, ready) => {
      const n = makeNoise(31);
      pixels(g, w, h, (u, v) => {
        const sway = (fbmP(n, v * 3, 1.5, 3) - 0.5) * 0.5;
        const x = Math.abs(u - 0.5 - sway * v) * 2;
        const a = (1 - smooth(0.1, 0.9, x)) * smooth(0, 0.35, v) * (1 - smooth(0.6, 1, v)) * fbmP(n, u * 4, v * 6, 3);
        return [255, 255, 255, Math.round(clamp01(a * 1.6) * 255)];
      }, ready);
    }),
  );
}
