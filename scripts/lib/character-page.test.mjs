// The Abang Tapi 3D character page (demos/character/): demo labels, one control per move and outfit, a poster when 3D
// can't run, pinned three.js, a link to the package without a price, and small own JS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { site } from '../../site.config.mjs';
import { MOVES, OUTFITS } from '../../demos/character/character.js';

const dir = 'demos/character';
const html = readFileSync(`${dir}/index.html`, 'utf8');
const root = parse(html);
const css = root.querySelector('style').text;
const text = root.querySelector('body').text.replace(/\s+/g, ' ');

test('is a labelled, unindexed demo', () => {
  assert.match(root.querySelector('.demo-banner').text, /a made-up business, not a real one/);
  assert.equal(root.querySelector('meta[name="robots"]').getAttribute('content'), 'noindex');
  assert.ok(site.unlisted.includes(`${dir}/index.html`));
  assert.deepEqual(site.labelled[`${dir}/index.html`], ['made-up business', 'no AI image tool']);
  assert.match(text, /no AI image tool/);
});

test('has one button per move and one radio per outfit, the first outfit checked', () => {
  const moves = root.querySelectorAll('button[data-move]');
  assert.deepEqual(moves.map((b) => b.getAttribute('data-move')), MOVES.map((m) => m.id));
  for (const b of moves) {
    assert.equal(b.getAttribute('aria-pressed'), 'false', 'a move button says whether its move is playing');
    assert.equal(b.getAttribute('type'), 'button');
  }
  const radios = root.querySelectorAll('input[name="outfit"]');
  assert.deepEqual(radios.map((r) => r.getAttribute('value')), OUTFITS.map((o) => o.id));
  assert.ok(radios[0].hasAttribute('checked'));
  assert.equal(radios.filter((r) => r.hasAttribute('checked')).length, 1);
});

test('the controls start disabled, with a reason, until the 3D view has drawn', () => {
  const controls = root.querySelector('fieldset#controls');
  assert.ok(controls?.hasAttribute('disabled'), 'one fieldset holds every control and starts disabled');
  for (const sel of ['button[data-move]', 'input[name="outfit"]', '#sticker']) {
    for (const el of root.querySelectorAll(sel)) assert.ok(controls.querySelectorAll(sel).includes(el), `${sel} sits inside #controls`);
  }
  assert.ok(root.querySelector('#controls-note'), 'a note says why the controls are off');
});

test('has a sticker button and a poster fallback', () => {
  const sticker = root.querySelector('button#sticker');
  assert.ok(sticker);
  assert.equal(sticker.getAttribute('type'), 'button');
  assert.ok(root.querySelector('#sticker-note[aria-live="polite"]'), 'saving the sticker is announced');
  const poster = root.querySelector('img#poster');
  assert.equal(poster.getAttribute('src'), 'poster.webp');
  assert.ok(poster.getAttribute('alt').length > 20);
  assert.equal(poster.getAttribute('width'), '640');
  assert.equal(poster.getAttribute('height'), '400');
  const canvas = root.querySelector('canvas');
  assert.equal(canvas.getAttribute('role'), 'img');
  assert.ok(canvas.getAttribute('aria-label').length > 20);
  assert.ok(root.querySelector('#view-note[role="status"]'));
  assert.match(html, /<noscript>/);
});

test('pins three.js 0.184.0 with SRI, in the import map and in a modulepreload for every module', () => {
  const map = JSON.parse(root.querySelector('script[type="importmap"]').text);
  for (const url of Object.values(map.imports)) assert.match(url, /^https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.184\.0\//);
  const cdn = Object.keys(map.integrity);
  for (const p of ['build/three.module.min.js', 'build/three.core.min.js', 'examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/utils/BufferGeometryUtils.js',
    'examples/jsm/utils/SkeletonUtils.js', 'examples/jsm/controls/OrbitControls.js', 'examples/jsm/environments/RoomEnvironment.js']) {
    assert.ok(cdn.includes(`https://cdn.jsdelivr.net/npm/three@0.184.0/${p}`), p);
  }
  for (const url of cdn) {
    assert.match(map.integrity[url], /^sha384-[A-Za-z0-9+/]{64}$/, url);
    const link = root.querySelectorAll('link[rel="modulepreload"]').find((l) => l.getAttribute('href') === url);
    assert.ok(link, `modulepreload for ${url}`);
    assert.equal(link.getAttribute('integrity'), map.integrity[url]);
    assert.equal(link.getAttribute('crossorigin'), 'anonymous');
  }
});

test('links to the package, not a price', () => {
  assert.ok(root.querySelector('a[href="../../ai-ads.html#packages"]'));
  assert.doesNotMatch(text, /RM\s?\d/);
  assert.match(html, /href="\.\.\/\.\.\/"/, 'a way back to the site');
});

test('buttons are big enough to tap', () => {
  const chip = css.match(/\.chip\s*\{([^}]*)\}/)?.[1] ?? '';
  const px = Number(chip.match(/min-height:\s*(\d+)px/)?.[1]);
  assert.ok(px >= 44, `.chip min-height ${px}`);
  for (const b of root.querySelectorAll('button[data-move], #sticker')) assert.match(b.getAttribute('class') ?? '', /\bchip\b|\bbtn\b/);
  for (const l of root.querySelectorAll('input[name="outfit"]')) assert.match(l.parentNode.getAttribute('class') ?? '', /\bchip\b/);
});

test('no contact but example.com', () => {
  for (const a of root.querySelectorAll('a[href^="mailto:"]')) assert.match(a.getAttribute('href'), /^mailto:hello@example\.com/);
});

test('own JS stays small, sets text only, and loads three.js only through view3d.js', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
  const total = files.reduce((s, f) => s + statSync(`${dir}/${f}`).size, 0);
  assert.ok(total < 150 * 1024, `${total} bytes`);
  for (const f of files) {
    const src = readFileSync(`${dir}/${f}`, 'utf8');
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, f);
    if (f !== 'view3d.js') assert.doesNotMatch(src, /from ['"]three/, `${f} must work without three.js`);
  }
  const main = readFileSync(`${dir}/main.js`, 'utf8');
  assert.doesNotMatch(main, /^import[^\n]*from ['"]\.\/view3d\.js/m);
  assert.match(main, /import\(['"]\.\/view3d\.js['"]\)/, 'the 3D view loads with a dynamic import');
});
