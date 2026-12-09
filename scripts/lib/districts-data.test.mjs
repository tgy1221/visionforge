// The districts demo's place list and the data files built from it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { CREDIT, DATA_KEYS } from './districts.mjs';

const url = (p) => new URL(`../../${p}`, import.meta.url);
const read = (p) => readFileSync(url(p), 'utf8');
const places = JSON.parse(read('demos/districts/places.json')).places;
const data = (slug) => JSON.parse(read(`demos/districts/data/${slug}.json`));

test('places: merdeka118 first, KLCC never first, safe unique slugs, labels filled in', () => {
  assert.deepEqual(places.map((p) => p.slug), ['merdeka118', 'klcc', 'georgetown', 'montkiara', 'pittsburgh']);
  assert.equal(new Set(places.map((p) => p.slug)).size, places.length);
  for (const p of places) {
    assert.match(p.slug, /^[a-z0-9-]+$/);
    for (const k of ['title', 'name', 'landmarkLabel']) assert.ok(typeof p[k] === 'string' && p[k].trim(), `${p.slug}.${k}`);
    for (const k of ['radius', 'lmRadius']) assert.ok(Number.isFinite(p[k]) && p[k] > 0, `${p.slug}.${k}`);
  }
});

test('every place has a data file under 300 KB with only the data keys', () => {
  for (const { slug } of places) {
    const file = `demos/districts/data/${slug}.json`;
    assert.ok(existsSync(url(file)), file);
    assert.ok(statSync(url(file)).size <= 300 * 1024, `${file} is over 300 KB`);
    const d = data(slug);
    assert.deepEqual(Object.keys(d).sort(), [...DATA_KEYS].sort(), slug);
    assert.equal(d.credit, CREDIT);
    assert.equal(d.counts.buildings, d.buildings.length);
    assert.equal(d.counts.mapped + d.counts.guessed, d.buildings.length);
    assert.ok(d.landmark && d.landmark.h > 0, `${slug} has a landmark`);
  }
});

test('no data file is left out of the list', () => {
  const slugs = new Set(places.map((p) => p.slug));
  for (const f of readdirSync(url('demos/districts/data/')).filter((f) => f.endsWith('.json'))) {
    assert.ok(slugs.has(f.replace(/\.json$/, '')), `${f} is not in places.json`);
  }
});

test('the build matches the trial', () => {
  assert.equal(data('merdeka118').counts.buildings, 1240);
  assert.equal(data('merdeka118').counts.guessed, 860);
  assert.equal(data('merdeka118').landmark.mappedH, 678.9);
  assert.equal(data('klcc').counts.buildings, 982);
  assert.equal(data('klcc').landmark.parts, 25);
  assert.equal(data('klcc').landmark.h, 452);
  assert.equal(data('georgetown').counts.buildings, 1537);
  assert.equal(data('montkiara').landmark.h, 178);
  assert.equal(data('pittsburgh').landmark.h, 206);
});

test('the data licence note names the ODbL and links it', () => {
  const note = read('demos/districts/data/LICENSE-data.txt');
  assert.ok(note.includes('ODbL'));
  assert.ok(note.includes('openstreetmap.org/copyright'));
});

test('a landmark label that says "tallest" is true: no drawn building is taller', () => {
  for (const p of places.filter((p) => /tallest/i.test(p.landmarkLabel))) {
    const d = data(p.slug);
    const top = Math.max(...d.buildings.map((b) => b.h));
    assert.ok(d.landmark.h >= top, `${p.slug}: "${p.landmarkLabel}" is ${d.landmark.h} m, but a ${top} m building is drawn`);
  }
});

test('the data note says what is guessed the way the builder does: a level count is not a guess', () => {
  const note = read('demos/districts/data/LICENSE-data.txt');
  const guessLine = note.split('\n').find((l) => l.includes('"g": 1'));
  assert.ok(guessLine, 'the note explains "g": 1');
  assert.doesNotMatch(guessLine, /levels/);
});
