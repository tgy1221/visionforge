// Abang Tapi's textures, drawn in a canvas when the page loads (nothing is downloaded): fur, cotton weave, the stitched
// café badge, gold braid, songkok velvet, orange peel and the iris. Heights go in the red channel (0..1). Everything
// comes from a fixed seed, so every visit draws the same tiles. The maths at the top is pure and unit-tested
// (scripts/lib/character-textures.test.mjs); the drawers below it need a document.

// a small seeded random source (Park–Miller), in [0, 1)
export function rng(seed) {
  let s = Math.floor(Math.abs(seed)) % 2147483646 + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// where else a mark of radius r at (x, y) must be drawn so a size × size tile wraps at its edges
export function wrapCopies(x, y, r, size) {
  const xs = [0], ys = [0];
  if (x < r) xs.push(size);
  if (x > size - r) xs.push(-size);
  if (y < r) ys.push(size);
  if (y > size - r) ys.push(-size);
  return xs.flatMap((ox) => ys.map((oy) => [ox, oy]));
}

// a plain weave: in each cell one thread lies on top, crossing the cell, rounded across and slightly along its length
export function weaveHeight(x, y, size, threads) {
  const cell = size / threads;
  const m = (v) => ((v % size) + size) % size;
  const X = m(x), Y = m(y);
  const i = Math.floor(X / cell), j = Math.floor(Y / cell);
  const fx = (X - i * cell) / cell, fy = (Y - j * cell) / cell;
  const warp = (i + j) % 2 === 0;
  const across = warp ? fx : fy, along = warp ? fy : fx;
  return 0.15 + 0.85 * Math.sin(Math.PI * across) * (0.7 + 0.3 * Math.sin(Math.PI * along));
}

// the eye, by r: 0 at the centre of the pupil, 1 at the back of the eyeball (the sphere's other pole)
export const IRIS = { pupil: 0.11, iris: 0.34, ring: 0.37 };
const PUPIL = [10, 7, 7], AMBER = [154, 106, 52], BROWN = [90, 53, 32], RING = [36, 21, 13];
const WHITE = [233, 226, 214], BACK = [206, 188, 182];
const lerp = (a, b, t) => a.map((v, k) => v + (b[k] - v) * Math.min(1, Math.max(0, t)));
const ease = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
export function irisColor(r) {
  const { pupil, iris, ring } = IRIS;
  let c = lerp(AMBER, BROWN, (r - pupil) / (iris - pupil));
  c = lerp(c, RING, ease(iris - 0.03, iris + 0.012, r));
  c = lerp(c, PUPIL, 1 - ease(pupil - 0.01, pupil + 0.006, r));
  if (r > iris + 0.012) c = lerp(RING, WHITE, ease(ring - 0.005, ring + 0.03, r));
  if (r > 0.7) c = lerp(c, BACK, ease(0.7, 1, r));
  return c.map((v) => Math.round(Math.min(255, Math.max(0, v))));
}

// ---------------------------------------------------------------- drawers (canvas)
function canvas2d(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function softDot(g, x, y, r, v, a, size) {
  for (const [ox, oy] of wrapCopies(x, y, r, size)) {
    const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
    gr.addColorStop(0, `rgba(${v},${v},${v},${a})`);
    gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr;
    g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
  }
}

// short strands, mostly pointing down the body, over soft light and dark tufts
export function furTile(rand, size = 512, strokes = 15000) {
  const [c, g] = canvas2d(size);
  g.fillStyle = '#707070';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) softDot(g, rand() * size, rand() * size, 20 + rand() * 50, rand() < 0.5 ? 30 : 220, 0.25, size);
  g.lineCap = 'round';
  for (let i = 0; i < strokes; i++) {
    const x = rand() * size, y = rand() * size, len = 8 + rand() * 18, a = Math.PI / 2 + (rand() - 0.5) * 0.7;
    const v = Math.floor(30 + rand() * 225);
    g.strokeStyle = `rgba(${v},${v},${v},0.6)`;
    g.lineWidth = 1 + rand() * 1.6;
    const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    for (const [ox, oy] of wrapCopies(x, y, len + 2, size)) {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.lineTo(x + ox + dx, y + oy + dy);
      g.stroke();
    }
  }
  return c;
}

function heightTile(size, fn) {
  const [c, g] = canvas2d(size);
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = Math.round(Math.min(1, Math.max(0, fn(x, y))) * 255), k = 4 * (y * size + x);
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export const weaveTile = (rand, size = 256, threads = 16) =>
  heightTile(size, (x, y) => weaveHeight(x, y, size, threads) * (0.85 + 0.15 * rand()));

// a twisted cord: diagonal ridges (a whole number of them across the tile, so it wraps)
export const braidTile = (rand, size = 256, ridges = 8) =>
  heightTile(size, (x, y) => Math.pow(Math.abs(Math.sin((Math.PI * ridges * (x + y)) / size)), 0.6) * (0.9 + 0.1 * rand()));

// velvet pile: very fine, even grain
export const velvetTile = (rand, size = 256) => heightTile(size, () => 0.35 + 0.3 * rand());

// orange peel: small round dimples
export function peelTile(rand, size = 256) {
  const [c, g] = canvas2d(size);
  g.fillStyle = '#c8c8c8';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) softDot(g, rand() * size, rand() * size, 2 + rand() * 4, 40, 0.55, size);
  return c;
}

// a stitched badge for the made-up café: a dashed ring, a cup with steam, KOPI over it and CONTOH under it (white on
// transparent; the shader colours it)
export function badgeTile(size = 512) {
  const [c, g] = canvas2d(size);
  const k = size / 512;
  g.scale(k, k);
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineCap = 'round';
  g.lineWidth = 12;
  g.setLineDash([20, 12]);
  g.beginPath();
  g.arc(256, 256, 226, 0, 2 * Math.PI);
  g.stroke();
  g.setLineDash([]);
  g.lineWidth = 16;
  g.beginPath(); // cup
  g.moveTo(176, 216);
  g.lineTo(192, 316);
  g.quadraticCurveTo(256, 340, 320, 316);
  g.lineTo(336, 216);
  g.closePath();
  g.fill();
  g.beginPath(); // handle
  g.arc(348, 262, 30, -Math.PI / 2, Math.PI / 2);
  g.stroke();
  g.beginPath(); // saucer
  g.moveTo(144, 352);
  g.lineTo(368, 352);
  g.stroke();
  g.lineWidth = 10;
  for (const dx of [-36, 0, 36]) { // steam
    g.beginPath();
    g.moveTo(256 + dx, 200);
    g.bezierCurveTo(256 + dx - 18, 176, 256 + dx + 18, 160, 256 + dx, 136);
    g.stroke();
  }
  g.textAlign = 'center';
  g.font = '700 66px Georgia, serif';
  g.fillText('KOPI', 256, 116);
  g.font = '700 58px Georgia, serif';
  g.fillText('CONTOH', 256, 432);
  return c;
}

// The eyeball's colour in its own UVs: x goes round the front–back axis, y runs from the front pole (row 0: the pupil)
// to the back pole. Fine fibres and a few darker pits run through the iris; the amber near the pupil is a little
// brighter, like light caught inside the eye.
export function irisStrip(rand, width = 512, height = 256) {
  const [c, g] = canvas2d(width, height);
  const img = g.createImageData(width, height);
  // fibres: a smooth random brightness round the eye, made of whole waves so x wraps
  const waves = Array.from({ length: 24 }, () => ({ k: 20 + Math.floor(rand() * 80), p: rand() * 2 * Math.PI, a: 0.04 + rand() * 0.07 }));
  const pits = Array.from({ length: 9 }, () => ({ x: rand(), r: IRIS.pupil + 0.04 + rand() * 0.14, s: 0.012 + rand() * 0.012 }));
  for (let y = 0; y < height; y++) {
    const r = y / (height - 1);
    const base = irisColor(r);
    const inIris = ease(IRIS.pupil, IRIS.pupil + 0.02, r) * (1 - ease(IRIS.iris - 0.02, IRIS.iris, r));
    for (let x = 0; x < width; x++) {
      const u = x / width;
      let f = 1;
      for (const w of waves) f += w.a * Math.sin(2 * Math.PI * w.k * u + w.p);
      for (const p of pits) {
        const du = Math.min(Math.abs(u - p.x), 1 - Math.abs(u - p.x)) * 0.6, dr = r - p.r;
        f -= 0.35 * Math.exp(-(du * du + dr * dr) / (p.s * p.s));
      }
      const glow = 1 + 0.18 * (1 - ease(IRIS.pupil, IRIS.pupil + 0.1, r)); // brighter amber round the pupil
      const m = 1 + (f * glow - 1) * inIris, k = 4 * (y * width + x);
      img.data[k] = Math.min(255, base[0] * m);
      img.data[k + 1] = Math.min(255, base[1] * m);
      img.data[k + 2] = Math.min(255, base[2] * m);
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}
