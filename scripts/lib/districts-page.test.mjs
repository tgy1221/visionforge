// The districts demo page: honesty, the free sample offer, its fallback, and that it runs on its own (free samples are copies).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { findPhoneNumbers } from './contact-rules.mjs';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const PAGE = 'demos/districts/index.html';
const html = read(PAGE);
const root = parse(html);
const importMap = (page) => JSON.parse(parse(read(page)).querySelector('script[type="importmap"]').text);

test('noindex, unlisted, and the honesty labels and overclaims are configured', () => {
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
  assert.ok(site.unlisted.includes(PAGE));
  assert.deepEqual(site.labelled[PAGE], ['real places', 'Map data © OpenStreetMap contributors', 'guessed']);
  assert.deepEqual(site.overclaims[PAGE], ['accurate', 'exact height', 'survey', 'digital twin', 'to the metre']);
});

test('the credit is visible text linking the licence', () => {
  const a = root.querySelector('#credit');
  assert.equal(a.getAttribute('href'), 'https://www.openstreetmap.org/copyright');
  assert.equal(a.text.trim(), 'Map data © OpenStreetMap contributors');
});

test('the free sample offer and its mailto', () => {
  const href = root.querySelector('#sample-mail').getAttribute('href');
  const u = new URL(href);
  assert.equal(u.pathname, 'tguanyuan@gmail.com');
  assert.equal(u.searchParams.get('subject'), 'Enquiry: Free 3D street sample');
  assert.equal(u.searchParams.get('body'), "Hi Vision Forge,\r\n\r\nBusiness name:\r\nPlace or address:\r\nWhat it's for:\r\nBy when:\r\n\r\nThanks!");
  assert.doesNotMatch(href, /(?<!%0D)%0A/);
  assert.match(root.querySelector('#sample-mail').text, /Get your street free →/);
  const text = root.querySelector('#sample').text.replace(/\s+/g, ' ');
  for (const w of ['Your street, in 3D at night.', 'Malaysia or the US', 'about 1.5 km across', 'Free, one place per business', 'partly guessed']) {
    assert.ok(text.includes(w), w);
  }
  const enquiry = root.querySelectorAll('#sample a[href^="mailto:"]').find((a) => new URL(a.getAttribute('href')).searchParams.get('subject') === 'Enquiry: 3D & 4D');
  assert.ok(enquiry, 'the quieter 3D enquiry link');
  assert.match(enquiry.text, /Email us about 3D →/);
});

test('the offer and credit sit outside the 3D view and the fallback, so both modes show them', () => {
  for (const id of ['sample', 'credit']) {
    assert.ok(root.querySelector(`#${id}`), id);
    assert.equal(root.querySelector(`#scene #${id}`), null);
    assert.equal(root.querySelector(`#fallback #${id}`), null);
  }
});

test('no phone numbers', () => assert.deepEqual(findPhoneNumbers(html), []));

test('controls and the live region', () => {
  assert.equal(root.querySelector('button#guessed').getAttribute('aria-pressed'), 'false');
  assert.equal(root.querySelector('button#guessed').text.trim(), 'Show guessed heights');
  assert.ok(root.querySelector('button#replay'));
  assert.equal(root.querySelector('#status').getAttribute('aria-live'), 'polite');
  assert.ok(root.querySelector('canvas#c').getAttribute('aria-label'));
  for (const id of ['scene', 'panel', 'place-title', 'place-stats', 'place-landmark', 'places']) assert.ok(root.querySelector(`#${id}`), id);
});

test('the fallback: one captioned poster, no numbers', () => {
  const fb = root.querySelector('#fallback');
  assert.equal(fb.querySelector('img').getAttribute('src'), 'poster.webp');
  assert.ok(fb.querySelector('img').getAttribute('alt').includes('Merdeka 118'));
  assert.ok(fb.querySelector('figcaption').text.includes('Merdeka 118, Kuala Lumpur'));
  assert.doesNotMatch(fb.text, /\d+ buildings|% of heights/);
});

test('three.js 0.184.0 is pinned with the same SRI as the inspection demo', () => {
  const mine = importMap(PAGE), theirs = importMap('demos/inspection/index.html');
  assert.equal(mine.imports.three, 'https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.module.min.js');
  assert.deepEqual(mine.integrity, theirs.integrity);
});

test('self-contained: nothing leaves demos/districts/ except three.js', () => {
  const files = readdirSync(new URL('../../demos/districts/', import.meta.url)).filter((f) => /\.(js|html)$/.test(f));
  assert.ok(files.includes('start.js') && files.includes('scene.js'));
  for (const f of files) {
    const src = read(`demos/districts/${f}`);
    assert.doesNotMatch(src, /\.\.\//, `${f} reaches outside the folder`);
    for (const m of src.matchAll(/(?:import\s[^'"]*?from\s*|import\s*\(\s*)['"]([^'"]+)['"]/g)) {
      assert.ok(m[1] === 'three' || m[1].startsWith('./'), `${f} imports ${m[1]}`);
    }
    for (const m of src.matchAll(/fetch\(\s*([^)]+)\)/g)) assert.doesNotMatch(m[1], /https?:|\/\//, `${f} fetches ${m[1]}`);
  }
});

test('the 3D view carries its own map credit in a corner, linking the licence', () => {
  const a = root.querySelector('#scene .view a.map-credit');
  assert.ok(a, 'a corner credit inside the 3D view');
  assert.equal(a.getAttribute('href'), 'https://www.openstreetmap.org/copyright');
  assert.equal(a.text.trim(), '© OpenStreetMap contributors');
  assert.ok(root.querySelector('#scene .view canvas#c') && root.querySelector('#scene .view nav#places'));
});

test('on tablets and short landscape phones the panel sits above the 3D view, never over the landmark', () => {
  const css = root.querySelector('style').text.replace(/\s+/g, ' ');
  const block = css.match(/@media \(max-width: 960px\), \(max-height: 500px\) \{(.*?)\} \}/);
  assert.ok(block, 'one media block for widths up to 960 px and heights up to 500 px');
  assert.match(block[1], /#panel \{ position: static;/);
  assert.doesNotMatch(css, /@media \(max-width: 600px\)/);
});
