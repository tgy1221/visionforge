// Tests for the enamel mug configurator demo (demos/configurator/): the options and price rules (no DOM, no three.js),
// and the page's demo rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { site } from '../site.config.mjs';

const price = () => import('../demos/configurator/price.js');
const dir = 'demos/configurator';

test('the default mug is the shop\'s Abang Tapi enamel mug, at the same price', async () => {
  const p = await price();
  const { PRODUCTS } = await import('../demos/shop/shop.js');
  const shopMug = PRODUCTS.find((x) => x.id === 'mug');
  const d = p.priceOf(p.DEFAULTS);
  assert.equal(d.each, shopMug.variants[0].price);
  assert.equal(p.DEFAULTS.body, 'cream');
  assert.equal(p.DEFAULTS.print, true);
  assert.equal(p.formatRM(d.total), 'RM 29.00');
});

test('colours: four bodies including cream and pandan green, three rims, each with a name and a colour', async () => {
  const { BODY, RIM } = await price();
  assert.equal(BODY.length, 4);
  assert.deepEqual(BODY.slice(0, 2).map((c) => c.label), ['Cream', 'Pandan green']);
  assert.equal(RIM.length, 3);
  for (const c of [...BODY, ...RIM]) {
    assert.match(c.id, /^[a-z]+$/);
    assert.match(c.hex, /^#[0-9a-f]{6}$/);
    assert.ok(c.label.length > 2);
  }
});

test('the print and a name each add to the price; a name of only spaces or symbols adds nothing', async () => {
  const p = await price();
  const plain = p.priceOf({ ...p.DEFAULTS, print: false });
  assert.equal(p.priceOf(p.DEFAULTS).each - plain.each, p.PRINT);
  assert.equal(p.priceOf({ ...p.DEFAULTS, name: 'Mei Ling' }).each - p.priceOf(p.DEFAULTS).each, p.NAME);
  assert.equal(p.priceOf({ ...p.DEFAULTS, name: '   ' }).each, p.priceOf(p.DEFAULTS).each);
  assert.equal(p.priceOf({ ...p.DEFAULTS, name: '<>=/' }).each, p.priceOf(p.DEFAULTS).each);
});

test('bulk prices: 10% off from 6 mugs, 15% off from 24, and the total is the price each times the quantity', async () => {
  const p = await price();
  for (const [qty, pct] of [[1, 0], [5, 0], [6, 10], [23, 10], [24, 15], [50, 15]]) {
    const r = p.priceOf({ ...p.DEFAULTS, name: 'Ah Kow', qty });
    assert.equal(r.pct, pct, `${qty} mugs`);
    assert.equal(r.eachAfter, Math.round((r.each * (100 - pct)) / 100));
    assert.equal(r.total, r.eachAfter * qty);
    assert.ok(Number.isInteger(r.total));
  }
});

test('quantity is kept between 1 and 50, whole mugs only', async () => {
  const { clampQty, QTY } = await price();
  assert.deepEqual([QTY.min, QTY.max], [1, 50]);
  for (const [v, want] of [[0, 1], [-3, 1], [1, 1], [7.6, 7], ['12', 12], ['abc', 1], [NaN, 1], [undefined, 1], [999, 50]]) assert.equal(clampQty(v), want, String(v));
});

test('a name is cleaned before it is priced or printed: letters, digits and a few marks, at most 12 characters', async () => {
  const { cleanName } = await price();
  assert.equal(cleanName('  Mei   Ling '), 'Mei Ling');
  assert.equal(cleanName('<img src=x onerror=alert(1)>'), 'img srcx one');
  assert.doesNotMatch(cleanName('<script>"\'&'), /[<>"=/]/);
  assert.equal(cleanName('Siti Nurhaliza Binti'), 'Siti Nurhali');
  assert.equal(cleanName('陈美玲'), '陈美玲', 'Chinese names print as typed');
  assert.equal(cleanName('José & Ana'), 'José & Ana');
  assert.equal(cleanName('a\u0000b​c\nd'), 'abcd', 'control and invisible characters go');
  assert.equal(Array.from(cleanName('😀'.repeat(20))).length <= 12, true);
  assert.equal(cleanName(undefined), '');
});

test('money reads like the shop, with thousands separated', async () => {
  const { formatRM } = await price();
  assert.equal(formatRM(2900), 'RM 29.00');
  assert.equal(formatRM(104400), 'RM 1,044.00');
  assert.equal(formatRM(5), 'RM 0.05');
});

test('the summary lists every choice in words', async () => {
  const p = await price();
  const rows = p.describe({ body: 'pandan', rim: 'red', print: false, name: ' Ah Kow ', qty: 6 });
  const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n');
  assert.match(text, /Pandan green/);
  assert.match(text, /Chilli red/);
  assert.match(text, /no print/i);
  assert.match(text, /Ah Kow/);
  assert.match(text, /6 mugs/);
  assert.match(text, /10% off/);
  assert.match(text, /RM /);
  const unknown = p.describe({ body: 'nope', rim: 'nope', print: true, name: '', qty: 1 });
  assert.match(unknown.map((r) => r[1]).join(' '), /Cream/, 'unknown colours fall back to the defaults');
});

test('the print stays readable on every body colour: dark ink on light enamel, cream ink on dark', async () => {
  const { BODY, inkFor } = await price();
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = (hex) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const { id, hex } of BODY) {
    const [a, b] = [lum(hex), lum(inkFor(hex))].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) >= 4, `${id}: contrast ${((a + 0.05) / (b + 0.05)).toFixed(2)}`);
  }
  assert.notEqual(inkFor('#efe4cc'), inkFor('#26365a'), 'light and dark mugs get different ink');
});

test('names typed on a phone keep their apostrophes and spaces: curly quotes and non-breaking spaces are normalised', async () => {
  const { cleanName } = await price();
  assert.equal(cleanName('O’Brien'), "O'Brien", 'the iPhone keyboard types a curly apostrophe');
  assert.equal(cleanName('Ma‘arof'), "Ma'arof");
  assert.equal(cleanName('Mei Ling'), 'Mei Ling', 'a non-breaking space is still a space');
});

const css = () => readFileSync(`${dir}/index.html`, 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
const rule = (block, sel) => (block.match(new RegExp(`(?:^|[}\\s])${sel.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&')}\\s*\\{([^}]*)\\}`)) ?? [])[1] ?? '';
const beforeMedia = () => css().split('@media')[0];

test('on phones the mug stays in view while you choose, and the bars leave room for the form', () => {
  assert.match(rule(beforeMedia(), '#view'), /position:\s*sticky/, 'the 3D view sticks at the top on every width');
  assert.match(rule(beforeMedia(), '#view'), /height:\s*min\(\s*3\d(\.\d+)?vh/, 'and is about a third of a phone screen high');
  assert.doesNotMatch(rule(beforeMedia(), '.demo-banner'), /sticky/, 'on phones the banner scrolls away instead of covering the screen');
  assert.match(css(), /@media \(max-width: 879px\) \{[^@]*#price-parts \{ display: none/, 'the price breakdown line is dropped on phones');
  assert.match(css(), /@media \(max-height: 500px\)[^{]*\{[^@]*#view \{[^}]*position:\s*relative/, 'a phone on its side is too short for a sticky view');
});

test('after Done the summary title lands below whatever sticks at the top, and keyboard focus is visible on the stepper', () => {
  assert.match(rule(beforeMedia(), '#summary'), /scroll-margin-top:/);
  const ui = readFileSync(`${dir}/ui.js`, 'utf8');
  assert.match(ui, /summary\.focus\(\{ preventScroll: true \}\)/);
  assert.match(ui, /summary\.scrollIntoView\(/, 'scrolling honours the scroll margin');
  assert.match(css(), /\.stepper button:focus-visible,\s*#qty:focus-visible \{ outline-offset: -\d+px/, 'the stepper clips outlines drawn outside it');
});

test('Enter in the name box only closes the keyboard when it is not confirming a Chinese or other input-method character', () => {
  assert.match(readFileSync(`${dir}/ui.js`, 'utf8'), /e\.key === 'Enter' && !e\.isComposing/);
});

test('the page carries the demo rules, says no money is taken, pins every script, and works without 3D', () => {
  const html = readFileSync(`${dir}/index.html`, 'utf8');
  assert.match(html, /<meta name="robots" content="noindex"/);
  assert.match(html, /a made-up business, not a real one/);
  assert.match(html, /href="\.\.\/\.\.\/"/);
  assert.match(html, /no money/i);
  assert.match(html, /<input[^>]*id="name"[^>]*maxlength="12"/);
  const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  for (const url of Object.values(map.imports)) if (!url.endsWith('/')) assert.match(map.integrity[url] ?? '', /^sha384-/, url);
  for (const p of ['build/three.module.min.js', 'build/three.core.min.js', 'examples/jsm/controls/OrbitControls.js', 'examples/jsm/environments/RoomEnvironment.js']) {
    const url = `https://cdn.jsdelivr.net/npm/three@0.184.0/${p}`;
    assert.match(map.integrity[url] ?? '', /^sha384-[A-Za-z0-9+/]{64}$/, `integrity for ${p}`);
  }
  assert.match(html, /id="mug-2d"/, 'a drawn mug stands in when 3D cannot run');
  assert.match(html, /id="summary"/);
  // names are only ever set as text, never parsed as HTML
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    assert.doesNotMatch(readFileSync(`${dir}/${f}`, 'utf8'), /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, f);
  }
  assert.ok(site.unlisted.includes(`${dir}/index.html`));
  assert.deepEqual(site.labelled[`${dir}/index.html`], ['made-up business']);
});

test('the options and price work without three.js: the form script never imports it', () => {
  const ui = readFileSync(`${dir}/ui.js`, 'utf8'), main = readFileSync(`${dir}/main.js`, 'utf8');
  assert.doesNotMatch(ui, /from ['"]three/);
  assert.doesNotMatch(main, /^import[^\n]*from ['"](three|\.\/view3d\.js)/m, 'the 3D view loads with a dynamic import, so a failure leaves the form working');
  assert.match(main, /import\(['"]\.\/view3d\.js['"]\)/);
});
