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
