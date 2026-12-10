// Tests for the café demo's 3D menu (demos/cafe/menu3d/): the parts that never import three, and the page guards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { ITEMS, itemIdFor, fitFrame, frameFits } from '../demos/cafe/menu3d/items.js';
import { createSpin } from '../demos/cafe/menu3d/spin.js';
import { createSwap } from '../demos/cafe/menu3d/swap.js';
import { createSlicer } from '../demos/cafe/menu3d/slicer.js';
import { SAUCER_TOP, PLATE_TOP, surfaceAt, liftToRest } from '../demos/cafe/menu3d/rest.js';

const html = readFileSync('demos/cafe/index.html', 'utf8');
const page = parse(html);
const menu = page.querySelector('section#menu');
const clean = (s) => s.replace(/\s+/g, ' ').trim();
const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// ---------------------------------------------------------------- items

test('every menu item on the café page has a 3D model, in the same order', () => {
  const names = page.querySelectorAll('.menu .item b').map((b) => clean(b.text));
  assert.equal(names.length, 6);
  assert.deepEqual(ITEMS.map((i) => i.name), names);
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length, 'ids are unique');
});

test('each item has a sensible camera: a close limit, a downward slope and an aim inside the stage', () => {
  for (const { id, frame } of ITEMS) {
    assert.ok(frame.distance >= 0.1 && frame.distance <= 1.2, `${id} distance`);
    const slope = frame.height / frame.distance;
    assert.ok(slope >= 0.2 && slope <= 0.8, `${id} looks down, neither flat nor straight down`);
    assert.ok(frame.lookY >= 0 && frame.lookY <= 0.25, `${id} aim`);
  }
});

test('itemIdFor finds an item by its name, ignoring case and extra spaces', () => {
  assert.equal(itemIdFor('Kopi O'), ITEMS[0].id);
  assert.equal(itemIdFor('  iced   TEH tarik '), ITEMS[5].id);
  assert.equal(itemIdFor('Milo dinosaur'), null);
});

// ---------------------------------------------------------------- framing a turning dish

const level = { distance: 0.2, height: 0, lookY: 0 }; // camera level with the tabletop, aimed at its centre
const opts = (o) => ({ fovDeg: 28, aspect: 1, fill: 1, ...o });

test('a flat round dish seen level fits exactly when its rim spans the view: d = r / sin(half the view)', () => {
  const v = fitFrame(level, { reach: 0.1, top: 0 }, opts());
  const want = 0.1 / Math.sin((14 * Math.PI) / 180);
  assert.ok(Math.abs(v.distance - want) / want < 0.01, `${v.distance} vs ${want}`);
  assert.equal(v.height, 0);
  assert.equal(v.lookY, 0);
});

test('a dish that already fits keeps the item\'s own camera', () => {
  const frame = { distance: 0.5, height: 0.2, lookY: 0.03 };
  assert.deepEqual(fitFrame(frame, { reach: 0.03, top: 0.04 }, opts({ aspect: 1.5 })), frame);
});

test('a big dish pushes the camera back along the same slope, just far enough', () => {
  const frame = { distance: 0.3, height: 0.15, lookY: 0.02 };
  const dish = { reach: 0.11, top: 0.03 };
  const o = opts({ aspect: 1.5, fill: 0.85 });
  const v = fitFrame(frame, dish, o);
  assert.ok(v.distance > frame.distance);
  assert.ok(close(v.height / v.distance, frame.height / frame.distance, 1e-9), 'same slope');
  assert.equal(v.lookY, frame.lookY);
  assert.ok(frameFits(v, dish, o), 'fits where it stops');
  const k = 0.97;
  assert.ok(!frameFits({ distance: v.distance * k, height: v.height * k, lookY: v.lookY }, dish, o), 'and no further back than needed');
});

test('a narrower box or a fuller fill needs the camera further back', () => {
  const frame = { distance: 0.2, height: 0.1, lookY: 0.02 };
  const dish = { reach: 0.09, top: 0.05 };
  const wide = fitFrame(frame, dish, opts({ aspect: 1.5, fill: 0.85 })).distance;
  const square = fitFrame(frame, dish, opts({ aspect: 1, fill: 0.85 })).distance;
  const roomy = fitFrame(frame, dish, opts({ aspect: 1.5, fill: 0.7 })).distance;
  assert.ok(square > wide && roomy > wide);
});

test('a tall glass is fitted by its height when the box is wide', () => {
  const frame = { distance: 0.2, height: 0.05, lookY: 0.07 };
  const v = fitFrame(frame, { reach: 0.04, top: 0.2 }, opts({ aspect: 1.5, fill: 0.85 }));
  assert.ok(frameFits(v, { reach: 0.04, top: 0.2 }, opts({ aspect: 1.5, fill: 0.85 })));
  assert.ok(!frameFits(v, { reach: 0.04, top: 0.24 }, opts({ aspect: 1.5, fill: 0.85 })), 'a taller glass would not fit');
});

// ---------------------------------------------------------------- turntable

test('the turntable turns on its own when idle', () => {
  const s = createSpin({ autoSpeed: 0.4 });
  const a0 = s.angle;
  assert.equal(s.update(0.5), true);
  assert.ok(close(s.angle - a0, 0.2));
});

test('with reduced motion nothing turns on its own, and an idle frame reports no change', () => {
  const s = createSpin({ autoSpeed: 0.4, reducedMotion: true });
  const a0 = s.angle;
  assert.equal(s.update(1), false);
  assert.equal(s.angle, a0);
});

test('dragging sideways turns the dish with the finger, and pauses the auto-turn', () => {
  const s = createSpin({ autoSpeed: 0.4, radPerPx: 0.01 });
  const a0 = s.angle;
  s.grab(100);
  s.move(160, 0.1);
  assert.ok(close(s.angle - a0, 0.6));
  s.update(0.5); // held still: no auto-turn while the finger is down
  assert.ok(close(s.angle - a0, 0.6));
});

test('a flick keeps turning, eases to a stop, then the auto-turn comes back after a pause', () => {
  const s = createSpin({ autoSpeed: 0.4, radPerPx: 0.01, resumeAfter: 2 });
  s.grab(0);
  s.move(30, 0.05); // 600 px/s → 6 rad/s
  s.release();
  const a1 = s.angle;
  s.update(0.1);
  assert.ok(s.angle > a1, 'keeps turning after release');
  for (let i = 0; i < 60; i++) s.update(1 / 60);
  const a2 = s.angle;
  s.update(1 / 60);
  assert.ok(Math.abs(s.angle - a2) < 0.001, 'has eased to a stop within a second');
  for (let i = 0; i < 180; i++) s.update(1 / 60); // past the pause
  const a3 = s.angle;
  s.update(0.5);
  assert.ok(s.angle - a3 > 0.1, 'turning on its own again');
});

test('with reduced motion a flick stops where the finger lets go', () => {
  const s = createSpin({ reducedMotion: true, radPerPx: 0.01 });
  s.grab(0);
  s.move(30, 0.05);
  s.release();
  s.update(0); // draws the last drag position
  const a1 = s.angle;
  assert.equal(s.update(0.5), false);
  assert.equal(s.angle, a1);
});

test('dragging reports a change even under reduced motion, so the frame is redrawn', () => {
  const s = createSpin({ reducedMotion: true, radPerPx: 0.01 });
  s.grab(0);
  s.move(10, 0.02);
  assert.equal(s.update(0), true);
  assert.equal(s.update(0), false);
});

// ---------------------------------------------------------------- swapping dishes

const run = (swap, seconds, dt = 1 / 60) => {
  const out = { mounts: [], changed: false };
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    const s = swap.step(dt);
    if (s.mount) out.mounts.push(s.mount);
    out.changed ||= s.changed;
  }
  return out;
};

test('the first dish shows at once, full size, and asks for a draw', () => {
  const swap = createSwap();
  assert.equal(swap.pick('kopi-o'), 'kopi-o');
  assert.equal(swap.scale, 1);
  assert.equal(swap.step(1 / 60).changed, true);
});

test('a later pick shrinks the old dish, swaps, grows the new one in and settles at full size', () => {
  const swap = createSwap({ outTime: 0.2, inTime: 0.4 });
  swap.pick('kopi-o');
  swap.step(1 / 60);
  assert.equal(swap.pick('flat-white'), null, 'not swapped at once');
  const r = run(swap, 1);
  assert.deepEqual(r.mounts, ['flat-white']);
  assert.equal(swap.shown, 'flat-white');
  assert.equal(swap.phase, 'idle');
  assert.equal(swap.scale, 1);
  assert.equal(swap.step(1 / 60).changed, false, 'still once settled');
});

test('with reduced motion a pick swaps at once and asks for one redraw', () => {
  const swap = createSwap({ reducedMotion: true });
  swap.pick('kopi-o');
  swap.step(1 / 60);
  assert.equal(swap.step(1 / 60).changed, false);
  assert.equal(swap.pick('pandan-chiffon'), 'pandan-chiffon');
  assert.equal(swap.scale, 1);
  assert.equal(swap.step(1 / 60).changed, true, 'the new dish gets drawn');
  assert.equal(swap.step(1 / 60).changed, false);
});

test('picking again while a dish grows in shrinks it from its size then, with no pop', () => {
  const swap = createSwap({ outTime: 0.2, inTime: 0.4 });
  swap.pick('kopi-o');
  swap.pick('flat-white');
  run(swap, 0.4); // gone out (0.2 s) and half way in
  assert.equal(swap.phase, 'in');
  const mid = swap.scale;
  assert.ok(mid > 0.05 && mid < 0.95, `part grown: ${mid}`);
  swap.pick('iced-teh-tarik');
  let biggest = 0;
  for (let i = 0; i < 6; i++) {
    swap.step(1 / 60);
    biggest = Math.max(biggest, swap.scale);
  }
  assert.ok(biggest <= mid + 1e-9, `never bigger than ${mid}: ${biggest}`);
  run(swap, 1);
  assert.equal(swap.shown, 'iced-teh-tarik');
  assert.equal(swap.scale, 1);
});

test('picking the dish already shown does nothing', () => {
  const swap = createSwap();
  swap.pick('kopi-o');
  run(swap, 0.1);
  assert.equal(swap.pick('kopi-o'), null);
  assert.equal(swap.phase, 'idle');
});

// ---------------------------------------------------------------- page guards

test('the menu loads three.js only through an import map with SRI, the same release as the 3D café', () => {
  const map = menu.querySelector('script[type="importmap"]');
  assert.ok(map, 'import map inside section#menu');
  const json = JSON.parse(map.text);
  const cafe3d = JSON.parse(parse(readFileSync('demos/cafe-3d/index.html', 'utf8')).querySelector('script[type="importmap"]').text);
  assert.equal(json.imports.three, cafe3d.imports.three);
  const room = `${json.imports['three/addons/']}environments/RoomEnvironment.js`; // viewer.js imports it
  for (const url of [json.imports.three, json.imports.three.replace('three.module.min.js', 'three.core.min.js'), room]) {
    assert.match(json.integrity?.[url] ?? '', /^sha384-/, `integrity for ${url}`);
    assert.equal(json.integrity[url], cafe3d.integrity[url]);
  }
  const scripts = menu.querySelectorAll('script');
  const mapAt = scripts.indexOf(map);
  const entryAt = scripts.findIndex((s) => s.getAttribute('type') === 'module' && s.getAttribute('src') === 'menu3d/entry.js');
  assert.ok(entryAt > mapAt, 'the entry module comes after the import map');
});

test('the entry module never imports three.js up front; the viewer is imported on demand', () => {
  const entry = readFileSync('demos/cafe/menu3d/entry.js', 'utf8');
  assert.doesNotMatch(entry, /^\s*import\s[^(]*['"]three['"/]/m);
  assert.doesNotMatch(entry, /^\s*import\s[^(]*['"]\.\/(viewer|models|textures)\.js['"]/m);
  assert.match(entry, /import\(\s*['"]\.\/viewer\.js['"]\s*\)/);
  assert.match(entry, /IntersectionObserver/);
  assert.match(entry, /HTMLScriptElement\??\.supports\??\.?\('importmap'\)/);
});

test('the viewer keeps its space from the first paint, and hides cleanly without JavaScript', () => {
  const viewer = menu.querySelector('#menu-viewer');
  assert.ok(viewer, '#menu-viewer');
  const style = page.querySelectorAll('style').map((s) => s.text).join('\n');
  assert.match(style, /\.viewer\s*\{[^}]*aspect-ratio:/);
  const noscript = menu.querySelector('noscript');
  assert.ok(noscript, 'a <noscript> in the menu section');
  assert.match(noscript.innerHTML, /\.menu3d\s+\.stage\s*\{\s*display:\s*none/);
});

test('the menu links to the 3D café, and the list keeps its plain text', () => {
  const link = menu.querySelector('a[href="../cafe-3d/"]');
  assert.ok(link, 'link to ../cafe-3d/');
  assert.match(clean(link.text), /Step inside the café/);
  for (const item of menu.querySelectorAll('.menu .item')) {
    assert.equal(item.querySelectorAll('button').length, 0, 'no buttons in the static HTML: JavaScript adds them');
  }
});

test('the viewer turns sideways only, so vertical swipes still scroll the page and pinch-zoom still works', () => {
  const style = page.querySelectorAll('style').map((s) => s.text).join('\n');
  assert.match(style, /\.viewer canvas\s*\{[^}]*touch-action:\s*pan-y pinch-zoom/);
});

test('reduced motion is honoured in the menu viewer styles', () => {
  const style = page.querySelectorAll('style').map((s) => s.text).join('\n');
  assert.match(style, /@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.viewer canvas\s*\{\s*transition:\s*none/);
});

test('a finger held still before lifting does not fling the dish', () => {
  const s = createSpin({ autoSpeed: 0.4, radPerPx: 0.01 });
  s.grab(0);
  s.move(30, 0.05); // was moving fast…
  s.release(0.3); // …but held still for 0.3 s before lifting
  s.update(0);
  const a1 = s.angle;
  s.update(0.1);
  assert.equal(s.angle, a1);
});

const styles = () => page.querySelectorAll('style').map((s) => s.text).join('\n');

test('on short phone screens the viewer stops sticking and stays small, so the list stays readable', () => {
  const css = styles();
  assert.match(css, /@media \(max-width: 759\.98px\) and \(max-height: 560px\)\s*\{\s*\.stage\s*\{[^}]*position:\s*static/);
  assert.match(css, /\.viewer\s*\{[^}]*max-height:\s*\d+vh;\s*max-height:\s*\d+svh/, 'height capped, with a vh fallback');
});

test('when 3D is off or fails, the leftover box stops sticking over the list', () => {
  assert.match(styles(), /\.stage\.off\s*\{[^}]*position:\s*static/);
});

test('the caption keeps one height whatever the dish: name on one line, the hint below it', () => {
  const css = styles();
  assert.match(css, /\.stage figcaption\s*\{[^}]*flex-direction:\s*column/);
  assert.match(css, /\.viewer-name\s*\{[^}]*white-space:\s*nowrap[^}]*min-height:/);
});

test('after the graphics context comes back, the viewer rebuilds its lighting (it lived only on the GPU)', () => {
  const viewer = readFileSync('demos/cafe/menu3d/viewer.js', 'utf8');
  const restored = viewer.slice(viewer.indexOf("'webglcontextrestored'"));
  assert.ok(restored.length > 30, 'a restore handler');
  assert.match(restored.slice(0, 400), /buildEnvironment\(\)/);
  assert.match(viewer, /function buildEnvironment\(\)\s*\{[\s\S]*?\.dispose\(\)[\s\S]*?fromScene\(/, 'old map disposed, new one made');
});

// ---------------------------------------------------------------- drawing textures a few rows at a time

// A fake clock: every row of work costs `rowMs`; ticks run only when the test says so.
function fakeSlicer({ budgetMs = 6, rowMs = 2 } = {}) {
  let clock = 0;
  const ticks = [];
  const slicer = createSlicer({ budgetMs, now: () => clock, schedule: (fn) => ticks.push(fn) });
  const work = (log, name) => (y) => {
    clock += rowMs;
    log.push(`${name}${y}`);
  };
  const tick = () => ticks.shift()?.();
  return { slicer, work, tick, ticks };
}

test('the slicer does no work when a job is added, only later, a few rows per tick within its time budget', () => {
  const { slicer, work, tick } = fakeSlicer({ budgetMs: 6, rowMs: 2 });
  const log = [];
  slicer.add(10, work(log, 'a'), () => log.push('a done'));
  assert.deepEqual(log, [], 'nothing runs straight away');
  tick();
  assert.deepEqual(log, ['a0', 'a1', 'a2'], '3 rows of 2 ms fit a 6 ms budget');
});

test('the slicer keeps going tick by tick, runs jobs in order and reports each one done once', () => {
  const { slicer, work, tick, ticks } = fakeSlicer({ budgetMs: 6, rowMs: 2 });
  const log = [];
  slicer.add(4, work(log, 'a'), () => log.push('a done'));
  slicer.add(2, work(log, 'b'), () => log.push('b done'));
  for (let i = 0; i < 10 && ticks.length; i++) tick();
  assert.deepEqual(log, ['a0', 'a1', 'a2', 'a3', 'a done', 'b0', 'b1', 'b done']);
  assert.equal(ticks.length, 0, 'stops asking for ticks when the queue is empty');
  assert.equal(slicer.pending, 0);
});

test('a slow row still makes progress: at least one row per tick', () => {
  const { slicer, work, tick } = fakeSlicer({ budgetMs: 6, rowMs: 50 });
  const log = [];
  slicer.add(3, work(log, 'a'), () => {});
  tick();
  assert.deepEqual(log, ['a0']);
});

test('textures are painted through the slicer, and the viewer redraws when each one is ready', () => {
  const textures = readFileSync('demos/cafe/menu3d/textures.js', 'utf8');
  assert.match(textures, /import \{ createSlicer \} from '\.\/slicer\.js'/);
  const pixels = textures.slice(textures.indexOf('function pixels('));
  assert.match(pixels.slice(0, 1200), /slicer\.add\(/, 'pixels() hands its rows to the slicer');
  assert.doesNotMatch(pixels.slice(0, 1200), /for \(let y = 0; y < h; y\+\+\)/, 'no loop over every row at once');
  const viewer = readFileSync('demos/cafe/menu3d/viewer.js', 'utf8');
  assert.match(viewer, /onTexturePainted\(\(\) => \{[^}]*dirty = true;[^}]*wake\(\);/);
});

test('a second finger neither takes over the dish nor jolts it', () => {
  const spin = createSpin({ autoSpeed: 0, radPerPx: 0.01 });
  spin.grab(100, 1);
  spin.move(110, 1 / 60, 1);
  const a = spin.angle;
  spin.grab(300, 2); // a second finger lands far away
  assert.equal(spin.move(340, 1 / 60, 2), false, 'its move does not count');
  assert.equal(spin.angle, a, 'the second finger is ignored');
  spin.move(120, 1 / 60, 1);
  assert.ok(close(spin.angle, a + 0.1), 'the first finger still turns it from where it was');
  spin.release(0, 2);
  assert.ok(spin.held, 'lifting the other finger does not let go');
  spin.release(0, 1);
  assert.ok(!spin.held);
});

test('every menu item has a model builder, and every builder a menu item', () => {
  const models = readFileSync('demos/cafe/menu3d/models.js', 'utf8');
  const block = models.slice(models.indexOf('const BUILDERS = {'));
  const keys = [...block.slice(0, block.indexOf('};')).matchAll(/'([a-z-]+)':/g)].map((m) => m[1]);
  assert.deepEqual([...keys].sort(), ITEMS.map((i) => i.id).sort());
});

// The nav changed on purpose with the fuller café page (design 2026-12-09: Menu · Order · Visit · Gift cards · Story).
test('the header nav: Menu still reaches the 3D menu, every section link lands, the shop link and the phone rule stay', () => {
  const nav = page.querySelector('header.top nav.links');
  assert.ok(nav, 'header nav');
  assert.deepEqual(
    nav.querySelectorAll('a').map((a) => [clean(a.text), a.getAttribute('href')]),
    [['Menu', '#menu'], ['Order', '#order'], ['Visit', '#visit'], ['Gift cards', '#gift'], ['Story', '#story'], ['Shop online', '../shop/']],
  );
  for (const a of nav.querySelectorAll('a[href^="#"]')) assert.ok(page.querySelector(`main section${a.getAttribute('href')}`), a.getAttribute('href'));
  assert.match(styles(), /@media \(max-width: 520px\) \{ nav\.links a\[href\^="#"\] \{ display: none; \} \}/);
});

// ---------------------------------------------------------------- spoons and forks rest on their dishes

test('the saucer surface is flat in the middle, rises toward the rim and holds its height past it', () => {
  assert.equal(surfaceAt(SAUCER_TOP, 0.02), 0.006);
  assert.ok(close(surfaceAt(SAUCER_TOP, 0.06), (0.0067 + 0.012) / 2, 1e-12));
  assert.equal(surfaceAt(SAUCER_TOP, 0.2), 0.0145);
});

test('a straight spoon reaching up the curved saucer is lifted until its lowest point just touches', () => {
  const stick = [0.04, 0.05, 0.06, 0.066].map((x) => [x, 0.007, 0]); // lying flat, too low near the rim
  const gap = 0.0002;
  const lift = liftToRest(stick, SAUCER_TOP, gap);
  assert.ok(lift > 0, 'it was cutting in');
  const gaps = stick.map(([x, y, z]) => y + lift - surfaceAt(SAUCER_TOP, Math.hypot(x, z)));
  assert.ok(close(Math.min(...gaps), gap, 1e-12), 'touches');
  assert.ok(gaps.every((g) => g >= gap - 1e-12), 'nowhere below the surface');
});

test('a fork floating over the plate comes down to rest on it', () => {
  const fork = [[-0.04, 0.01, 0.05], [0.03, 0.0105, 0.05]];
  const lift = liftToRest(fork, PLATE_TOP, 0.0002);
  assert.ok(close(0.01 + lift, 0.0042, 1e-12));
});

test('the Kopi O spoon and the chiffon fork are laid on their dishes, not at a fixed height', () => {
  const models = readFileSync('demos/cafe/menu3d/models.js', 'utf8');
  assert.match(models, /restOn\(s, SAUCER_TOP\)/);
  assert.match(models, /restOn\(fork, PLATE_TOP\)/);
});
