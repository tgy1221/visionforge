// Tests for the rainy-night splat scene (demos/rainy-night/): the scene builders and camera maths (no three.js,
// no Spark), and the page's demo rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { site } from '../site.config.mjs';

const scene = () => import('../demos/rainy-night/scene.js');

// builds the whole scene for a tier, counting splats instead of drawing them
async function build(tier) {
  const s = await scene();
  const { step, streetStep } = s.TIERS[tier];
  const lights = [], counts = { house: 0, neon: 0, street: 0 };
  const putter = (k) => (...a) => { assert.equal(a.length, 10); counts[k]++; };
  const litter = (k) => (...a) => { counts[k]++; lights.push(a); };
  s.buildHouse(putter('house'), litter('house'), step);
  s.buildNeon(putter('neon'), litter('neon'), [
    { points: [[0, 0], [0.1, 0.1], [-0.2, 0.05]], cx: 0, cy: 2.3, z: 1.27, width: 2.2, height: 0.3, col: [1, 0.2, 0.55] },
  ], s.seeded(3));
  s.buildStreet(putter('street'), lights, streetStep, s.STREET_FAR, s.seeded(5));
  return { counts, lights, total: counts.house + counts.neon + counts.street };
}

test('three tiers, each lighter than the next', async () => {
  const { TIERS } = await scene();
  assert.deepEqual(Object.keys(TIERS), ['low', 'mid', 'high']);
  const [low, mid, high] = await Promise.all(['low', 'mid', 'high'].map(build));
  assert.ok(low.total < mid.total && mid.total < high.total, `${low.total} < ${mid.total} < ${high.total}`);
  assert.ok(high.total < 75000, `high tier ${high.total} splats`);
  assert.ok(low.total < 30000, `low tier ${low.total} splats`);
  assert.ok(TIERS.low.drops < TIERS.high.drops && TIERS.low.maxDpr < TIERS.high.maxDpr && TIERS.high.maxDpr <= 2);
});

test('the scene is the same every time (seeded)', async () => {
  const a = await build('mid'), b = await build('mid');
  assert.deepEqual(a.counts, b.counts);
});

test('every light outside the shop is mirrored under the wet street', async () => {
  const s = await scene();
  const lights = [[0.5, 2.3, 1.27, 0.01, 0.01, 0.004, 1, 0.9, 0.9, 1], [0, 1, -0.45, 0.02, 0.02, 0.01, 1, 0.6, 0.3, 1]];
  const out = [];
  s.buildStreet((...a) => out.push(a), lights, 1, 1.3, s.seeded(1));   // a tiny street, so the mirrors are easy to find
  const mirrors = out.filter((a) => a[1] < 0);
  assert.equal(mirrors.length, 1, 'the shop interior (z < -0.1) is hidden from the street, so not mirrored');
  const [x, y, z] = mirrors[0];
  assert.equal(x, 0.5);
  assert.equal(z, 1.27);
  assert.ok(Math.abs(y + 2.32) < 1e-9);
});

test('the home view fits the shop front across, on tall phones and wide laptops', async () => {
  const { homeDistance, CAMERA } = await scene();
  for (const aspect of [0.45, 0.75, 1, 1.6, 2.2]) {
    const d = homeDistance(aspect);
    assert.ok(d >= CAMERA.minDistance && d <= CAMERA.maxDistance, `aspect ${aspect}: ${d}`);
    const halfWidth = Math.tan((CAMERA.fovDeg / 2) * (Math.PI / 180)) * aspect * d;
    assert.ok(halfWidth >= 2.5 || d === CAMERA.maxDistance, `aspect ${aspect}: sees ±${halfWidth.toFixed(2)} m`);
  }
  assert.ok(homeDistance(0.45) > homeDistance(1.6), 'tall screens step back');
});

test('from the home view, the neon sign reflects in a puddle on the street, in front of the camera', async () => {
  const { homeDistance, cameraPosition, CAMERA, STREET_FAR, SIGN } = await scene();
  for (const aspect of [0.45, 1, 1.8]) {
    const [cx, cy, cz] = cameraPosition({ azimuthDeg: CAMERA.azimuthDeg, polarDeg: CAMERA.polarDeg, distance: homeDistance(aspect) });
    assert.ok(cy > 0.3, 'the camera stays above the street');
    // the sight line to the mirrored sign (y = -SIGN.y) crosses the street plane here:
    const t = cy / (cy + SIGN.y), z = cz + (SIGN.z - cz) * t, x = cx + (SIGN.x - cx) * t;
    assert.ok(z > 1.2 && z < STREET_FAR && Math.abs(x) < 3.2, `aspect ${aspect}: reflection at x ${x.toFixed(2)}, z ${z.toFixed(2)}`);
  }
});

test('camera limits keep the empty back of the set out of view', async () => {
  const { CAMERA } = await scene();
  assert.ok(CAMERA.maxAzimuthDeg <= 45);
  assert.ok(CAMERA.maxPolarDeg < 90, 'never below the street');
  assert.ok(Math.abs(CAMERA.azimuthDeg) <= CAMERA.maxAzimuthDeg);
  assert.ok(CAMERA.polarDeg >= CAMERA.minPolarDeg && CAMERA.polarDeg <= CAMERA.maxPolarDeg);
});

test('the page carries the demo rules, pins every script by hash, and falls back if 3D cannot start', () => {
  const dir = 'demos/rainy-night';
  const html = readFileSync(`${dir}/index.html`, 'utf8');
  assert.match(html, /<meta name="robots" content="noindex"/);
  assert.match(html, /a made-up business, not a real one/);
  assert.match(html, /href="\.\.\/\.\.\/"/);
  const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  const pinned = ['three@0.184.0/build/three.module.min.js', 'three@0.184.0/build/three.core.min.js',
    'three@0.184.0/examples/jsm/controls/OrbitControls.js', 'three@0.184.0/examples/jsm/postprocessing/Pass.js',
    '@sparkjsdev/spark@2.4.0/dist/spark.module.js'];
  for (const p of pinned) {
    const url = `https://cdn.jsdelivr.net/npm/${p}`;
    assert.match(map.integrity[url] ?? '', /^sha384-[A-Za-z0-9+/]{64}$/, `integrity for ${p}`);
  }
  assert.match(html, /HTMLScriptElement\.supports\('importmap'\)/);
  assert.match(html, /__rainStarted/);
  assert.match(html, /id="fallback"/);
  assert.ok(site.unlisted.includes(`${dir}/index.html`));
  assert.deepEqual(site.labelled[`${dir}/index.html`], ['made-up business']);
});

test('the loop guard reports the first good frame once, and stops and reports on the first error', async () => {
  const { guardLoop } = await import('../demos/rainy-night/guard.js');
  const seen = [];
  let calls = 0, fail = false;
  const loop = guardLoop(() => { calls++; if (fail) throw new Error('gpu'); }, {
    onFirstFrame: () => seen.push('first'), onError: (e) => seen.push(`error ${e.message}`),
  });
  loop(1); loop(2);
  fail = true;
  loop(3); loop(4);
  assert.deepEqual(seen, ['first', 'error gpu']);
  assert.equal(calls, 3, 'no frames after an error');
  const seen2 = [];
  const bad = guardLoop(() => { throw new Error('x'); }, { onFirstFrame: () => seen2.push('first'), onError: () => seen2.push('error') });
  bad(1);
  assert.deepEqual(seen2, ['error'], 'a frame that throws is not a first good frame');
});

test('the watchdog waits for the first drawn frame, falls back at once on a load error, and is honest when slow', () => {
  const dir = 'demos/rainy-night';
  const html = readFileSync(`${dir}/index.html`, 'utf8'), main = readFileSync(`${dir}/main.js`, 'utf8');
  assert.equal(main.match(/__rainStarted = true/g)?.length, 1);
  assert.match(main, /onFirstFrame[\s\S]{0,300}__rainStarted = true/, 'the page counts as started only once a frame is drawn');
  assert.match(main, /onError[\s\S]{0,300}showFallback/);
  assert.match(html, /<script type="module" src="main\.js" onerror="[^"]+"><\/script>/, 'a failed load or integrity check falls back at once');
  assert.match(html, /taking a while/, 'the slow-network message does not claim 3D is unavailable');
  for (const p of ['three@0.184.0/build/three.module.min.js', 'three@0.184.0/build/three.core.min.js',
    'three@0.184.0/examples/jsm/controls/OrbitControls.js', 'three@0.184.0/examples/jsm/postprocessing/Pass.js',
    '@sparkjsdev/spark@2.4.0/dist/spark.module.js']) {
    const url = `https://cdn.jsdelivr.net/npm/${p}`.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    assert.match(html, new RegExp(`<link rel="modulepreload" href="${url}" crossorigin="anonymous" integrity="sha384-`), `preload with SRI for ${p}, for browsers without import-map integrity`);
  }
  assert.doesNotMatch(html, /Walk into/, 'the café 3D is a look-around view, not a walk-through');
});
