// The districts demo's map data rules (scripts/lib/districts.mjs), on small hand-made OpenStreetMap-shaped fixtures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CREDIT, DATA_KEYS, parseLength, heightOf, orient, ringArea, localProjector, buildPlace } from './districts.mjs';

const LAT0 = 3.14, LON0 = 101.7;
const POINT = (osm, extra = {}) => ({ lat: LAT0, lon: LON0, osm, ...extra });
// Local metres (x east, z south) -> { lat, lon } around the fixture point.
const ll = ([x, z]) => ({ lat: LAT0 - z / 110540, lon: LON0 + x / (Math.cos((LAT0 * Math.PI) / 180) * 111320) });
const corners = (cx, cz, h) => [[cx - h, cz - h], [cx + h, cz - h], [cx + h, cz + h], [cx - h, cz + h]];
// A closed square way of half-size `h` metres around (cx, cz).
const sq = (id, cx, cz, h, tags) => {
  const c = corners(cx, cz, h);
  return { type: 'way', id, tags, geometry: [...c, c[0]].map(ll) };
};

const outline = sq(1, 0, 0, 20, { building: 'yes', height: '300' });
const partA = sq(2, 5, 5, 5, { 'building:part': 'yes', height: '250' });
const partB = sq(3, -8, -8, 5, { 'building:part': 'yes', height: '120' });
const road = (id, highway) => ({ type: 'way', id, tags: { highway }, geometry: [ll([0, 30]), ll([100, 30])] });

test('parseLength reads metres, feet and junk', () => {
  assert.equal(parseLength('120'), 120);
  assert.equal(parseLength('120 m'), 120);
  assert.ok(Math.abs(parseLength('100 ft') - 30.48) < 1e-9);
  assert.equal(parseLength('tall'), null);
  assert.equal(parseLength(null), null);
});

test('heightOf: height tag, else levels × 3.4 (+ roof levels), else guessed', () => {
  assert.deepEqual(heightOf({ height: '50' }), { h: 50, guessed: false });
  assert.equal(heightOf({ 'building:levels': '10' }).guessed, false);
  assert.ok(Math.abs(heightOf({ 'building:levels': '10' }).h - 34) < 1e-9);
  assert.ok(Math.abs(heightOf({ 'building:levels': '10', 'roof:levels': '1' }).h - 37.4) < 1e-9);
  assert.deepEqual(heightOf({ height: '0', 'building:levels': '2' }), { h: 6.8, guessed: false });
  assert.deepEqual(heightOf({ building: 'house' }), { h: 6.8, guessed: true });
  assert.deepEqual(heightOf({ building: 'detached' }), { h: 6.8, guessed: true });
  assert.deepEqual(heightOf({ building: 'yes' }), { h: 10, guessed: true });
});

test('outer rings end with positive area, inner rings negative', () => {
  const cw = [[0, 0], [0, 10], [10, 10], [10, 0]];
  assert.ok(ringArea(orient(cw, true)) > 0);
  assert.ok(ringArea(orient(cw, false)) < 0);
  const ccw = cw.slice().reverse();
  assert.ok(ringArea(orient(ccw, true)) > 0);
});

test('localProjector: metres east and south of the point, 0.1 m steps', () => {
  const xy = localProjector(0, 100);
  assert.deepEqual(xy({ lat: 0, lon: 100 }), [0, 0]);
  assert.deepEqual(xy({ lat: 0.001, lon: 100 }), [0, -110.5]);
  assert.deepEqual(xy({ lat: 0, lon: 100.001 }), [111.3, 0]);
});

test('an outline with parts inside is drawn by its parts only', () => {
  const d = buildPlace({ point: POINT('way/9'), elements: [outline, partA, partB], radius: 750 });
  assert.equal(d.buildings.length, 2);
  assert.equal(d.counts.outlines, 0);
  assert.equal(d.counts.parts, 2);
});

test('the landmark by id: tallest part, its top, and a spire when the outline is taller', () => {
  const d = buildPlace({ point: POINT('way/1'), elements: [outline, partA, partB], radius: 750 });
  assert.equal(d.landmark.parts, 2);
  assert.equal(d.landmark.h, 250);
  assert.equal(d.landmark.mappedH, 300);
  assert.deepEqual(d.landmark.spire, { from: 250, to: 300, at: d.landmark.top });
  assert.equal(d.buildings.filter((b) => b.l).length, 2);
});

test('no id match: the tallest mapped building within lmRadius, never a guessed one', () => {
  const near60 = sq(10, 100, 0, 10, { building: 'yes', height: '60' });
  const guessedClose = sq(11, 20, 0, 5, { building: 'yes' });
  const far90 = sq(12, 300, 0, 10, { building: 'yes', height: '90' });
  const d = buildPlace({ point: POINT('node/5'), elements: [near60, guessedClose, far90], radius: 750, lmRadius: 150 });
  assert.equal(d.landmark.h, 60);
  assert.equal(d.landmark.parts, 1);
  assert.equal(d.landmark.mappedH, undefined);
  assert.ok(Array.isArray(d.landmark.at));
  assert.equal(d.buildings.filter((b) => b.l).length, 1);
});

test('a relation whose outer ring is split over two ways is joined, and its inner kept', () => {
  const c = corners(0, 0, 30).map(ll);
  const inner = [...corners(0, 0, 5), corners(0, 0, 5)[0]].map(ll);
  const courtyard = {
    type: 'relation', id: 20, tags: { type: 'multipolygon', building: 'yes', height: '20' },
    members: [
      { type: 'way', role: 'outer', geometry: [c[0], c[1], c[2]] },
      { type: 'way', role: 'outer', geometry: [c[2], c[3], c[0]] },
      { type: 'way', role: 'inner', geometry: inner },
    ],
  };
  const d = buildPlace({ point: POINT('node/1'), elements: [courtyard], radius: 750 });
  assert.equal(d.buildings.length, 1);
  assert.equal(d.buildings[0].o.length, 8);
  assert.equal(d.buildings[0].i.length, 1);
});

test('buildings past the radius are left out; roads get class widths', () => {
  const elements = [sq(1, 0, 0, 10, { building: 'yes' }), sq(2, 2000, 0, 10, { building: 'yes' }), road(50, 'primary'), road(51, 'track')];
  const d = buildPlace({ point: POINT('node/1'), elements, radius: 750 });
  assert.equal(d.buildings.length, 1);
  assert.deepEqual(d.roads.map((r) => r.w).sort((a, b) => a - b), [5, 11]);
});

test('the output has only the data keys and no names or queries', () => {
  const d = buildPlace({ point: POINT('way/1', { query: 'Q', name: 'N' }), elements: [outline, partA, partB], radius: 750 });
  assert.deepEqual(Object.keys(d).sort(), [...DATA_KEYS].sort());
  assert.equal(d.credit, CREDIT);
  assert.equal(d.radius, 750);
  const text = JSON.stringify(d);
  for (const k of ['"query"', '"name"', '"label"', '"title"', '"lat"', '"lon"']) assert.ok(!text.includes(k), k);
  assert.equal(d.counts.mapped + d.counts.guessed, d.buildings.length);
});
