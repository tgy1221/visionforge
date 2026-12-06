// Font refresh (2026-12-06): Space Grotesk headings + Inter text, bigger, normal case.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { findLegacy } from './legacy.mjs';
import config from '../../tailwind.config.js';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

const pages = [
  'index.html', 'physical-ai.html', 'small-business.html', 'ai-ads.html', '3d-4d.html', 'interactive-3d.html', '404.html',
  ...readdirSync(new URL('blog/', root)).filter((f) => f.endsWith('.html')).map((f) => `blog/${f}`),
  'assets/flag4d-demo.html',
];

test('main pages load only Space Grotesk and Inter', () => {
  for (const p of pages) {
    const html = read(p);
    const links = [...html.matchAll(/<link[^>]+href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g)].map((m) => m[1]);
    assert.equal(links.length, 1, `${p}: expected one Google Fonts link`);
    const families = [...links[0].matchAll(/family=([A-Za-z+]+)/g)].map((m) => m[1].replace(/\+/g, ' '));
    assert.deepEqual(families, ['Space Grotesk', 'Inter'], p);
    assert.doesNotMatch(html, /Archivo|JetBrains/i, `${p} still mentions an old font`);
  }
});

const css = read('src/tailwind.css');
const rule = (sel) => {
  const m = css.match(new RegExp(`(?:^|\\n)\\s*${sel.replace(/[.()]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  assert.ok(m, `rule ${sel} not found`);
  return m[1];
};
const rem = (body) => Number(body.match(/font-size:\s*([\d.]+)rem/)?.[1] ?? NaN);

test('type classes are normal case and readable', () => {
  for (const sel of ['.headline', '.mono-label', '.section-index', '.tag', '.btn']) {
    const body = rule(sel);
    assert.doesNotMatch(body, /text-transform:\s*uppercase/, `${sel} is uppercase`);
    assert.doesNotMatch(body, /font-stretch/, `${sel} stretches`);
  }
  for (const sel of ['.mono-label', '.section-index', '.tag', '.btn', '.readout']) {
    assert.match(rule(sel), /font-family:\s*Inter/, `${sel} must set Inter (headings otherwise win)`);
  }
  assert.ok(rem(rule('.mono-label')) >= 0.875);
  assert.ok(rem(rule('.section-index')) >= 0.875);
  assert.ok(rem(rule('.btn')) >= 1);
  assert.ok(rem(rule('.tag')) >= 0.8125);
});

test('tailwind sizes go up a step', () => {
  const fs = config.theme.extend.fontSize;
  const size = (k) => (Array.isArray(fs[k]) ? fs[k][0] : fs[k]);
  assert.equal(size('xs'), '0.875rem');
  assert.equal(size('sm'), '1rem');
  assert.equal(size('base'), '1.125rem');
  assert.equal(size('lg'), '1.25rem');
  const fam = config.theme.extend.fontFamily;
  assert.match(fam.sans[0], /^'?Inter'?$/);
  assert.match((fam.display ?? fam.heading)[0], /^'?Space Grotesk'?$/);
});

test('the check rejects the old fonts', () => {
  const link = (f) => `<link href="https://fonts.googleapis.com/css2?family=${f}:wght@400&display=swap" rel="stylesheet">`;
  assert.ok(findLegacy(link('Archivo')).some((f) => /Archivo/.test(f)));
  assert.ok(findLegacy(link('JetBrains+Mono')).some((f) => /JetBrains/.test(f)));
  assert.ok(findLegacy("<style>p{font-family:'JetBrains Mono'}</style>").some((f) => /JetBrains/.test(f)));
  assert.deepEqual(findLegacy(link('Inter')), []);
});

test('scripts and canvas text do not use the old fonts', () => {
  for (const f of readdirSync(new URL('assets/', root)).filter((f) => f.endsWith('.js'))) {
    assert.doesNotMatch(read(`assets/${f}`), /Archivo|JetBrains/i, `assets/${f}`);
  }
});

test('long inline code and wide tables cannot widen a 320 px article', () => {
  assert.match(rule('.prose-vf code:not(pre code)'), /overflow-wrap:\s*anywhere/);
  const html = read('blog/gaussian-splatting-property-showroom.html');
  assert.match(html, /<div class="overflow-x-auto"><table class="compare-table">/);
});
