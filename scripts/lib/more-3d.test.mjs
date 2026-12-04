// The AI ads page shows the three interactive demos (3D café, teh tarik game, rainy night) under its campaign demo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { parse } from 'node-html-parser';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const block = () => parse(read('ai-ads.html')).querySelector('#demo #more-3d');

test('the ads page demo section links all three interactive demos, each opening in a new tab', () => {
  const b = block();
  assert.ok(b, 'no #more-3d inside #demo');
  const links = b.querySelectorAll('ul a');
  assert.deepEqual(links.map((a) => a.getAttribute('href')), ['demos/cafe-3d/', 'demos/teh-tarik/', 'demos/rainy-night/']);
  for (const a of links) {
    assert.equal(a.getAttribute('target'), '_blank');
    assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
    assert.match(a.querySelector('.sr-only')?.text ?? '', /opens in a new tab/);
  }
});

test('each showcase card has a light, described poster from its own demo folder', () => {
  for (const img of block().querySelectorAll('img')) {
    const src = img.getAttribute('src');
    assert.match(src, /^demos\/(cafe-3d|teh-tarik|rainy-night)\/poster\.webp$/);
    assert.ok((img.getAttribute('alt') ?? '').length > 20, `${src} alt`);
    assert.equal(img.getAttribute('loading'), 'lazy');
    assert.ok(img.getAttribute('width') && img.getAttribute('height'), `${src} needs width and height`);
    assert.ok(statSync(new URL(`../../${src}`, import.meta.url)).size < 60 * 1024, `${src} over 60 KB`);
  }
  assert.equal(block().querySelectorAll('img').length, 3);
});

test('the showcase says the café is made up and quotes no prices', () => {
  const text = block().text.replace(/\s+/g, ' ');
  assert.match(text, /made-up/);
  assert.doesNotMatch(text, /RM\s?\d/);
  assert.doesNotMatch(text, /walk into/i, 'the café 3D is a look-around view, not a walk-through');
  assert.doesNotMatch(text, /any phone/i, 'older phones get a still picture, so not "any"');
});
