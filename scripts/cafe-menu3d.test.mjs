// Tests for the café demo's 3D menu (demos/cafe/menu3d/): the parts that never import three, and the page guards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { ITEMS, itemIdFor, fitFrame, frameFits } from '../demos/cafe/menu3d/items.js';
import { createSpin } from '../demos/cafe/menu3d/spin.js';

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

// ---------------------------------------------------------------- page guards

test('the menu loads three.js only through an import map with SRI, the same release as the 3D café', () => {
  const map = menu.querySelector('script[type="importmap"]');
  assert.ok(map, 'import map inside section#menu');
  const json = JSON.parse(map.text);
  const cafe3d = JSON.parse(parse(readFileSync('demos/cafe-3d/index.html', 'utf8')).querySelector('script[type="importmap"]').text);
  assert.equal(json.imports.three, cafe3d.imports.three);
  for (const url of [json.imports.three, json.imports.three.replace('three.module.min.js', 'three.core.min.js')]) {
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

test('the viewer turns sideways only, so vertical swipes still scroll the page', () => {
  const style = page.querySelectorAll('style').map((s) => s.text).join('\n');
  assert.match(style, /\.viewer canvas\s*\{[^}]*touch-action:\s*pan-y/);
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
