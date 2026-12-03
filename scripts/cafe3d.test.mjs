// Tests for the 3D café demo (demos/cafe-3d/): the modules that never import three.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { MENU, HOURS, MOODS, DEFAULT_MOOD, HOTSPOTS, CAMERA, QUALITY } from '../demos/cafe-3d/data.js';

const cafe = parse(readFileSync('demos/cafe/index.html', 'utf8'));
const clean = (s) => s.replace(/\s+/g, ' ').trim();

test('menu matches the café demo', () => {
  const items = cafe.querySelectorAll('.menu .item').map((el) => ({
    name: clean(el.querySelector('b').text),
    note: clean(el.querySelector('small').text),
    price: clean(el.querySelector('.price').text),
  }));
  assert.equal(items.length, 6);
  assert.deepEqual(MENU, items);
});

test('hours match the café demo', () => {
  const rows = cafe.querySelectorAll('.hours div').map((d) => d.querySelectorAll('span').map((s) => clean(s.text)));
  assert.deepEqual(HOURS.map((h) => [h.days, h.time]), rows);
});

test('every mood has every setting', () => {
  const keys = Object.keys(MOODS.dusk).sort();
  assert.deepEqual(Object.keys(MOODS).sort(), ['dusk', 'morning', 'night']);
  for (const m of Object.values(MOODS)) assert.deepEqual(Object.keys(m).sort(), keys);
  assert.equal(DEFAULT_MOOD, 'dusk');
  assert.equal(MOODS.night.props.chairsUp, true);
  assert.equal(MOODS.dusk.rain, true);
  assert.equal(MOODS.morning.props.dust, true);
});

test('camera home view sits inside its limits', () => {
  const { home, minAzimuthDeg, maxAzimuthDeg, minPolarDeg, maxPolarDeg, minDistance, maxDistance } = CAMERA;
  assert.ok(home.azimuthDeg >= minAzimuthDeg && home.azimuthDeg <= maxAzimuthDeg);
  assert.ok(home.polarDeg >= minPolarDeg && home.polarDeg <= maxPolarDeg && maxPolarDeg < 90);
  assert.ok(home.distance >= minDistance && home.distance <= maxDistance);
});

test('hotspots and quality tiers', () => {
  assert.deepEqual(HOTSPOTS.map((h) => h.id), ['menu', 'kopi', 'hours']);
  assert.deepEqual(HOTSPOTS.map((h) => h.label), ['Menu', 'Pull a kopi', 'Opening hours']);
  assert.deepEqual(Object.keys(QUALITY), ['low', 'mid', 'high']);
  assert.ok(QUALITY.low.maxDpr <= 1.5 && QUALITY.high.maxDpr <= 2);
});

test('page carries the demo rules', () => {
  const html = readFileSync('demos/cafe-3d/index.html', 'utf8');
  assert.match(html, /<meta name="robots" content="noindex"/);
  assert.match(html, /a made-up business, not a real one/);
  assert.match(html, /three@0\.184\.0\/build\/three\.module\.min\.js/);
});

// noise.js — loaded per test so a missing module fails these tests, not the whole file.
const noise = () => import('../demos/cafe-3d/noise.js');

test('rng is seeded and repeatable', async () => {
  const { rng } = await noise();
  const take = (r) => Array.from({ length: 5 }, () => r());
  const a = take(rng(7));
  assert.deepEqual(take(rng(7)), a);
  assert.notDeepEqual(take(rng(8)), a);
  for (const v of a) assert.ok(v >= 0 && v < 1);
});

test('value noise stays in [0,1] and tiles on its period', async () => {
  const { makeNoise, rng } = await noise();
  const n = makeNoise(1);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const v = n(x * 0.37, y * 0.29, 8);
      assert.ok(v >= 0 && v <= 1, `n(${x},${y}) = ${v}`);
    }
  }
  const r = rng(3);
  for (let i = 0; i < 10; i++) {
    const x = r() * 8;
    const y = r() * 8;
    assert.ok(Math.abs(n(0, y, 8) - n(8, y, 8)) < 1e-12);
    assert.ok(Math.abs(n(x, 0, 8) - n(x, 8, 8)) < 1e-12);
  }
});

test('fbm stays in [0,1]', async () => {
  const { makeNoise, fbm } = await noise();
  const n = makeNoise(5);
  for (let i = 0; i < 400; i++) {
    const v = fbm(n, (i % 20) * 0.41, Math.floor(i / 20) * 0.53, { octaves: 5, period: 4 });
    assert.ok(v >= 0 && v <= 1, `fbm = ${v}`);
  }
});

test('value noise can tile on different x and y periods', async () => {
  const { makeNoise, fbm } = await noise();
  const n = makeNoise(2);
  for (let i = 0; i < 10; i++) {
    const t = i * 0.731;
    assert.ok(Math.abs(n(0, t, 6, 3) - n(6, t, 6, 3)) < 1e-12);
    assert.ok(Math.abs(n(t, 0, 6, 3) - n(t, 3, 6, 3)) < 1e-12);
    const f = (x, y) => fbm(n, x, y, { octaves: 3, period: 6, periodY: 3 });
    assert.ok(Math.abs(f(0, t) - f(6, t)) < 1e-12);
    assert.ok(Math.abs(f(t, 0) - f(t, 3)) < 1e-12);
  }
});

test('fbmP (positional, for hot loops) matches fbm', async () => {
  const { makeNoise, fbm, fbmP } = await noise();
  const n = makeNoise(9);
  for (let i = 0; i < 20; i++) {
    const x = i * 0.37;
    const y = i * 0.61;
    assert.equal(fbmP(n, x, y, 4, 3, 5), fbm(n, x, y, { octaves: 4, period: 3, periodY: 5 }));
    assert.equal(fbmP(n, x, y, 3, 2), fbm(n, x, y, { octaves: 3, period: 2 }));
  }
});

test('fields sample a function on a grid and read it back smoothly', async () => {
  const { makeField, sampleField } = await noise();
  const fn = (u, v) => Math.sin(u * Math.PI * 2) * 0.5 + v;
  const f = makeField(16, 8, fn);
  assert.ok(Math.abs(sampleField(f, 3 / 16, 5 / 8) - fn(3 / 16, 5 / 8)) < 1e-6);
  // Wraps on both edges, so tiling fields stay seamless.
  for (const t of [0.1, 0.37, 0.8]) {
    assert.ok(Math.abs(sampleField(f, 0, t) - sampleField(f, 1, t)) < 1e-6);
    assert.ok(Math.abs(sampleField(f, t, 0) - sampleField(f, t, 1)) < 1e-6);
  }
  // Halfway between grid points it is the average of the two.
  const mid = sampleField(f, 3.5 / 16, 2 / 8);
  assert.ok(Math.abs(mid - (fn(3 / 16, 2 / 8) + fn(4 / 16, 2 / 8)) / 2) < 1e-6);
});

test('a field with wrapY off spans v = 0..1 and clamps instead of wrapping', async () => {
  const { makeField, sampleField } = await noise();
  const fn = (u, v) => v * 10 + u;
  const f = makeField(8, 5, fn, false);
  assert.ok(Math.abs(sampleField(f, 0.25, 0) - fn(0.25, 0)) < 1e-6);
  assert.ok(Math.abs(sampleField(f, 0.25, 1) - fn(0.25, 1)) < 1e-6);
  assert.ok(Math.abs(sampleField(f, 0.25, 0.999) - fn(0.25, 0.999)) < 0.01);
});

// mood-math.js
const moodMath = () => import('../demos/cafe-3d/mood-math.js');

test('mixHex mixes two colours', async () => {
  const { mixHex } = await moodMath();
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(mixHex('#123456', '#abcdef', 0), '#123456');
  assert.equal(mixHex('#123456', '#abcdef', 1), '#abcdef');
});

test('lerpMood is exact at both ends', async () => {
  const { lerpMood } = await moodMath();
  assert.deepEqual(lerpMood(MOODS.dusk, MOODS.night, 0), MOODS.dusk);
  assert.deepEqual(lerpMood(MOODS.dusk, MOODS.night, 1), MOODS.night);
});

test('lerpMood switches booleans and props halfway, and lerps positions', async () => {
  const { lerpMood } = await moodMath();
  assert.equal(lerpMood(MOODS.dusk, MOODS.morning, 0.49).rain, true);
  assert.equal(lerpMood(MOODS.dusk, MOODS.morning, 0.5).rain, false);
  assert.deepEqual(lerpMood(MOODS.dusk, MOODS.night, 0.49).props, MOODS.dusk.props);
  assert.deepEqual(lerpMood(MOODS.dusk, MOODS.night, 0.5).props, MOODS.night.props);
  const mid = lerpMood(MOODS.dusk, MOODS.morning, 0.5).sun.position;
  MOODS.dusk.sun.position.forEach((v, i) => assert.ok(Math.abs(mid[i] - (v + MOODS.morning.sun.position[i]) / 2) < 1e-9));
});

// tween.js and cards.js
const tween = () => import('../demos/cafe-3d/tween.js');
const cards = () => import('../demos/cafe-3d/cards.js');

test('easeInOutCubic runs 0 → 0.5 → 1', async () => {
  const { easeInOutCubic } = await tween();
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
});

test('clampView keeps azimuth, polar and distance inside the camera limits', async () => {
  const { clampView } = await tween();
  assert.deepEqual(clampView({ azimuthDeg: 200, polarDeg: 10, distance: 999 }, CAMERA), {
    azimuthDeg: CAMERA.maxAzimuthDeg, polarDeg: CAMERA.minPolarDeg, distance: CAMERA.maxDistance });
  assert.deepEqual(clampView({ azimuthDeg: -200, polarDeg: 120, distance: 0 }, CAMERA), {
    azimuthDeg: CAMERA.minAzimuthDeg, polarDeg: CAMERA.maxPolarDeg, distance: CAMERA.minDistance });
  assert.deepEqual(clampView(CAMERA.home, CAMERA), CAMERA.home);
});

test('viewToPosition turns a view into a point on a sphere around the target', async () => {
  const { viewToPosition } = await tween();
  const p = viewToPosition({ azimuthDeg: 0, polarDeg: 90, distance: 10 }, [0, 0, 0]);
  [0, 0, 10].forEach((v, i) => assert.ok(Math.abs(p[i] - v) < 1e-9));
  const q = viewToPosition({ azimuthDeg: 90, polarDeg: 0, distance: 2 }, [1, 1, 1]);
  [1, 3, 1].forEach((v, i) => assert.ok(Math.abs(q[i] - v) < 1e-9));
});

test('a new tween cancels the running one (the last request wins)', async () => {
  const { createTweener } = await tween();
  let clock = 0;
  const tw = createTweener({ now: () => clock });
  const seen = [];
  const first = tw.to({ a: 0 }, { a: 10 }, 1, (v) => seen.push(v.a));
  clock = 500;
  tw.update();
  assert.ok(seen.at(-1) > 0 && seen.at(-1) < 10);
  const second = tw.to({ a: 5 }, { a: 20 }, 1, (v) => seen.push(v.a));
  assert.equal(await first, 'cancelled');
  assert.equal(tw.busy, true);
  clock = 1600;
  tw.update();
  assert.equal(await second, 'done');
  assert.equal(seen.at(-1), 20);
  assert.equal(tw.busy, false);
});

test('menu card lists every item and price', async () => {
  const { menuCardHTML } = await cards();
  const html = menuCardHTML(MENU);
  for (const item of MENU) {
    assert.ok(html.includes(item.name), item.name);
    assert.ok(html.includes(item.price), item.price);
  }
  assert.match(html, /id="card-title"/);
});

test('hours card lists the hours and escapes text', async () => {
  const { hoursCardHTML } = await cards();
  const html = hoursCardHTML(HOURS);
  for (const h of HOURS) assert.ok(html.includes(h.time.replace('–', '–')), h.time);
  const evil = hoursCardHTML([{ days: '<script>x</script>', time: 'a & b' }]);
  assert.ok(!evil.includes('<script>'));
  assert.ok(evil.includes('&lt;script&gt;') && evil.includes('a &amp; b'));
});

test('aspectScale pulls the camera back on tall screens only', async () => {
  const { aspectScale } = await tween();
  assert.equal(aspectScale(1.6), 1);
  assert.equal(aspectScale(1.3), 1);
  const phone = aspectScale(0.5);
  assert.ok(phone > 1.4 && phone <= 1.6, String(phone));
  assert.ok(aspectScale(0.8) < phone && aspectScale(0.8) > 1);
});

// perf.js
const perf = () => import('../demos/cafe-3d/perf.js');

test('pickTier picks low, mid or high from the device', async () => {
  const { pickTier } = await perf();
  assert.equal(pickTier({ isMobile: true, deviceMemory: 4, cores: 8, maxTextureSize: 8192 }), 'low');
  assert.equal(pickTier({ isMobile: true, deviceMemory: 8, cores: 4, maxTextureSize: 8192 }), 'low');
  assert.equal(pickTier({ isMobile: true, deviceMemory: 8, cores: 8, maxTextureSize: 8192 }), 'mid');
  assert.equal(pickTier({ isMobile: true, deviceMemory: undefined, cores: 8, maxTextureSize: 4096 }), 'mid');
  assert.equal(pickTier({ isMobile: false, deviceMemory: 8, cores: 10, maxTextureSize: 16384 }), 'high');
  assert.equal(pickTier({ isMobile: false, deviceMemory: 8, cores: 10, maxTextureSize: 4096 }), 'mid');
  assert.equal(pickTier({ isMobile: false, cores: 10, maxTextureSize: 16384, override: 'low' }), 'low');
  assert.equal(pickTier({ isMobile: true, deviceMemory: 2, cores: 4, maxTextureSize: 4096, override: 'high' }), 'high');
  assert.equal(pickTier({ isMobile: false, cores: 10, maxTextureSize: 16384, override: 'ultra' }), 'high');
});

const runFrames = (gov, ms, seconds, clockRef) => {
  const changes = [];
  for (let i = 0; i < (seconds * 1000) / ms; i++) {
    clockRef.t += ms;
    const r = gov.sample(ms / 1000);
    if (r !== null) changes.push({ at: clockRef.t, dpr: r });
  }
  return changes;
};

test('the governor lowers the pixel ratio on slow frames, step by step, down to its floor', async () => {
  const { createGovernor } = await perf();
  const clock = { t: 0 };
  const gov = createGovernor({ minDpr: 0.75, maxDpr: 2, now: () => clock.t });
  const changes = runFrames(gov, 50, 30, clock);
  assert.deepEqual(changes.map((c) => c.dpr), [1.75, 1.5, 1.25, 1, 0.75]);
  for (let i = 1; i < changes.length; i++) assert.ok(changes[i].at - changes[i - 1].at >= 2000);
  assert.equal(gov.dpr, 0.75);
});

test('the governor raises the pixel ratio after 4 s of fast frames, up to its ceiling', async () => {
  const { createGovernor } = await perf();
  const clock = { t: 0 };
  const gov = createGovernor({ minDpr: 0.75, maxDpr: 1.5, start: 0.75, now: () => clock.t });
  const changes = runFrames(gov, 10, 40, clock);
  assert.deepEqual(changes.map((c) => c.dpr), [1, 1.25, 1.5]);
  assert.ok(changes[0].at >= 4000);
  for (let i = 1; i < changes.length; i++) assert.ok(changes[i].at - changes[i - 1].at >= 2000);
  assert.equal(gov.dpr, 1.5);
});

test('the governor holds steady at a middling frame rate', async () => {
  const { createGovernor } = await perf();
  const clock = { t: 0 };
  const gov = createGovernor({ minDpr: 0.75, maxDpr: 2, now: () => clock.t });
  assert.deepEqual(runFrames(gov, 25, 20, clock), []);
});

test('own code stays under 150 KB as sent (gzip)', async () => {
  const { readdirSync } = await import('node:fs');
  const { gzipSync } = await import('node:zlib');
  const dir = 'demos/cafe-3d';
  const files = readdirSync(dir).filter((f) => f.endsWith('.js') || f === 'index.html');
  const total = files.reduce((sum, f) => sum + gzipSync(readFileSync(`${dir}/${f}`)).length, 0);
  assert.ok(total < 150 * 1024, `${Math.round(total / 1024)} KB`);
});

// Photo textures (CC0): every listed file exists, each under 150 KB, totals within budget.
test('photo textures are listed, CC0, and within the size budget', async () => {
  const { PHOTO_TEXTURES } = await import('../demos/cafe-3d/data.js');
  const { statSync } = await import('node:fs');
  assert.ok(PHOTO_TEXTURES.length >= 4);
  const totals = { high: 0, low: 0 };
  for (const e of PHOTO_TEXTURES) {
    assert.equal(e.licence, 'CC0', e.id);
    assert.match(e.source, /^https:\/\//, e.id);
    for (const map of e.maps) {
      for (const tier of ['high', 'low']) {
        const file = `demos/cafe-3d/textures/${e.id}-${map}-${e.sizes[tier]}.webp`;
        const size = statSync(file).size;
        assert.ok(size < 150 * 1024, `${file} is ${size} bytes`);
        totals[tier] += size;
      }
    }
  }
  assert.ok(totals.high <= 2.6 * 1024 * 1024, `high ${totals.high}`);
  assert.ok(totals.low <= 1.1 * 1024 * 1024, `low ${totals.low}`);
});

test('antialias follows the pixel ratio actually rendered, not the screen', async () => {
  const { wantsAntialias } = await perf();
  assert.equal(wantsAntialias(3, 1.5), true); // phone: renders at 1.5 → needs MSAA
  assert.equal(wantsAntialias(2.75, 1), true);
  assert.equal(wantsAntialias(2, 2), false); // laptop retina at 2 → enough pixels already
  assert.equal(wantsAntialias(1, 2), true);
});

// gesture.js: a tap is one pointer, pressed and lifted within 6 px, with no second finger involved.
const gesture = () => import('../demos/cafe-3d/gesture.js');

test('a short single-pointer press is a tap; a drag is not', async () => {
  const { createTapGesture } = await gesture();
  const g = createTapGesture();
  g.down(1, 100, 100);
  assert.equal(g.up(1, 103, 104), true);
  g.down(2, 100, 100);
  assert.equal(g.up(2, 120, 100), false);
});

test('a pinch is never a tap, even for the finger that stayed still', async () => {
  const { createTapGesture } = await gesture();
  const g = createTapGesture();
  g.down(1, 100, 100);
  g.down(2, 200, 200);
  assert.equal(g.up(2, 260, 260), false);
  assert.equal(g.up(1, 100, 100), false);
  // The next single tap works again.
  g.down(3, 50, 50);
  assert.equal(g.up(3, 50, 50), true);
});

test('a cancelled pointer is not a tap', async () => {
  const { createTapGesture } = await gesture();
  const g = createTapGesture();
  g.down(1, 10, 10);
  g.cancel(1);
  assert.equal(g.up(1, 10, 10), false);
});

test('the page falls back to the still picture if 3D cannot start, and pins three.js by hash', () => {
  const html = readFileSync('demos/cafe-3d/index.html', 'utf8');
  assert.match(html, /HTMLScriptElement\.supports\('importmap'\)/);
  assert.match(html, /__cafeStarted/);
  assert.match(html, /"integrity": \{[\s\S]*three\.module\.min\.js": "sha384-/);
  assert.match(html, /three\.core\.min\.js": "sha384-/);
  assert.doesNotMatch(html, /<canvas[^>]*tabindex/);
});
