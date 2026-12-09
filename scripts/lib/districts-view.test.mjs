// The districts viewer's pure modules: timing and camera (rules.js), place choice, panel text and loading (place.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../demos/districts/rules.js';
import * as P from '../../demos/districts/place.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);
const places = [
  { slug: 'merdeka118', title: 'Merdeka 118, Kuala Lumpur', name: 'Merdeka 118', landmarkLabel: 'Merdeka 118' },
  { slug: 'klcc', title: 'KLCC, Kuala Lumpur', name: 'KLCC', landmarkLabel: 'The twin towers' },
];

test('timeline: rise, night and windows as in the trial', () => {
  near(R.riseDelay(0, 750), 0.8);
  near(R.riseDelay(750, 750), 3.8);
  assert.equal(R.skyNight(5.5), 0);
  assert.equal(R.skyNight(10), 1);
  assert.equal(R.windowsLit(8.5), 0);
  assert.equal(R.windowsLit(11.5), 1);
});

test('camera starts high and ends framing the landmark', () => {
  assert.deepEqual(R.introCamera(0, 679), R.startCamera);
  const tall = R.introCamera(R.INTRO_END, 679);
  near(tall.el, 0.22);
  near(tall.rad, 1290.1);
  near(tall.ty, 339.5);
  near(tall.az, 1.55);
  const short = R.introCamera(R.INTRO_END, 206);
  near(short.el, 0.42);
  near(short.rad, 900);
});

test('reduced motion opens on the finished view', () => {
  assert.equal(R.initialTime(true), R.INTRO_END);
  assert.equal(R.initialTime(false), 0);
});

test('phones: pixel ratio capped at 1.5, portrait sees wider', () => {
  assert.equal(R.pixelRatio(3, true), 1.5);
  assert.equal(R.pixelRatio(3, false), 2);
  assert.equal(R.pixelRatio(undefined, false), 1);
  assert.equal(R.fov(390, 844), 58);
  assert.equal(R.fov(1280, 800), 42);
});

test('pickPlace: a listed slug, else the first place', () => {
  assert.equal(P.pickPlace(places, '?place=klcc').slug, 'klcc');
  for (const s of ['', '?place=', '?place=../x', '?place=KLCC', '?place=nowhere', '?place=klcc%2F..']) {
    assert.equal(P.pickPlace(places, s).slug, 'merdeka118', s);
  }
  assert.equal(P.dataUrl(P.pickPlace(places, '?place=../x')), 'data/merdeka118.json');
});

test('panel lines from the data, never typed by hand', () => {
  const merdeka = { counts: { buildings: 1240, guessed: 860 }, landmark: { parts: 9, h: 635, mappedH: 678.9, spire: { from: 635, to: 678.9, at: [0, 0] } } };
  assert.equal(P.statsLine(merdeka), '1,240 buildings · 69% of heights guessed');
  assert.equal(P.landmarkLine(places[0], merdeka), 'Merdeka 118: 679 m on the map, built from 9 map parts, plus its spire');
  const fallback = { counts: { buildings: 449, guessed: 402 }, landmark: { parts: 1, h: 178, at: [423.8, -15.4] } };
  assert.equal(P.statsLine(fallback), '449 buildings · 90% of heights guessed');
  assert.equal(P.landmarkLine({ landmarkLabel: 'The tallest tower in view' }, fallback), 'The tallest tower in view: 178 m on the map, one map outline');
  const noParts = { counts: { buildings: 1, guessed: 0 }, landmark: { parts: 0, h: 248.7, mappedH: 248.7 } };
  assert.equal(P.landmarkLine({ landmarkLabel: 'KOMTAR tower' }, noParts), 'KOMTAR tower: 249 m on the map, one map outline');
  assert.equal(P.landmarkLine({ landmarkLabel: 'X' }, { counts: { buildings: 1, guessed: 1 }, landmark: null }), '');
});

test('scene label and switcher', () => {
  assert.deepEqual(P.switcherLinks([{ slug: 'a', name: 'A' }, { slug: 'b', name: 'B' }], { slug: 'b' }),
    [{ href: '?place=a', text: 'A', current: false }, { href: '?place=b', text: 'B', current: true }]);
  assert.equal(P.sceneLabel(places[0]), '3D view of Merdeka 118, Kuala Lumpur at night, drawn from open map data');
  assert.equal(P.showSwitcher(places), true);
  assert.equal(P.showSwitcher([places[0]]), false);
});

test('loadPlace rejects with a plain message on 404 and on network errors', async () => {
  await assert.rejects(P.loadPlace(async () => ({ ok: false, status: 404 }), places[0]), /Couldn't load Merdeka 118, Kuala Lumpur/);
  await assert.rejects(P.loadPlace(async () => { throw new TypeError('offline'); }, places[0]), /Couldn't load/);
  assert.deepEqual(await P.loadPlace(async (u) => ({ ok: true, json: async () => ({ u }) }), places[0]), { u: 'data/merdeka118.json' });
});
