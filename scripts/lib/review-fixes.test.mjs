// Regression tests for the whole-branch review of the Viewfinder redesign.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { findCaseHazards } from './casing.mjs';
import { MAIN_PAGES } from './site-pages.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const css = read('src/tailwind.css');
const PAGES = [...MAIN_PAGES, '404.html', ...readdirSync(new URL('../../blog', import.meta.url)).map((f) => `blog/${f}`)];

test('menu link styling does not repaint the menu button (bone text on ember)', () => {
  assert.doesNotMatch(css, /\.menu a\s*\{/);
  assert.match(css, /\.menu a:not\(\.btn\)\s*\{/);
});

test('focus ring is ink on paper surfaces (ember on paper is 2.6:1)', () => {
  assert.match(css, /\.surface-paper :focus-visible\s*\{[^}]*outline-color:\s*#0b0b0c/i);
});

// Every `@media (min-width: Npx) { ... }` block with its (brace-balanced) body.
function minWidthBlocks(text) {
  const out = [];
  for (const m of text.matchAll(/@media \(min-width: (\d+)px\) \{/g)) {
    let depth = 1;
    let i = m.index + m[0].length;
    for (; i < text.length && depth; i++) depth += text[i] === '{' ? 1 : text[i] === '}' ? -1 : 0;
    out.push({ width: +m[1], body: text.slice(m.index + m[0].length, i - 1) });
  }
  return out;
}

test('inline bar links only from 1024px, so the bar never overflows on tablets', () => {
  const showing = minWidthBlocks(css).filter((b) => /\.bar-links \{ display: flex; \}/.test(b.body));
  assert.deepEqual(showing.map((b) => b.width), [1024]);
});

test('uppercased text keeps Greek letters and units in their own case', () => {
  assert.deepEqual(findCaseHazards('<p class="uppercase">MASS ± σ</p>'), ['σ in "MASS ± σ"']);
  assert.deepEqual(findCaseHazards('<p class="uppercase">MASS ± <span class="normal-case">σ</span></p>'), []);
  assert.deepEqual(findCaseHazards('<p class="uppercase">24.14 dB</p>'), ['dB in "24.14 dB"']);
  assert.deepEqual(findCaseHazards('<p class="font-mono">μ 0.35</p>'), []);
});

test('no page uppercases Greek letters or units', () => {
  for (const page of PAGES) assert.deepEqual(findCaseHazards(read(page)), [], page);
});

test('home: the hero CTA is on the first screen, next to the h1', () => {
  const root = parse(read('index.html'));
  const h1 = root.querySelector('h1');
  assert.ok(h1.parentNode.querySelector('a.btn-primary[href="#contact"]'), 'the Book a call button sits with the h1');
});

test('embedded demo: 30 fps cap and a still frame when nothing moves', () => {
  const demo = read('assets/flag4d-demo.html');
  assert.match(demo, /FRAME_MS = 1000 \/ 30/);
  assert.match(demo, /if \(!dirty\) return;/);
  assert.match(demo, /addEventListener\('change', \(\) => \{ dirty = true; \}\)/);
});

test('embedded demo: the page still scrolls over it, and it stays near the filmed side', () => {
  const demo = read('assets/flag4d-demo.html');
  assert.match(demo, /controls\.enableZoom = false/);
  assert.match(demo, /canvas\.style\.touchAction = 'pan-y pinch-zoom'/);
  assert.match(demo, /touch-action: pan-y pinch-zoom/);
  assert.match(demo, /minAzimuthAngle = -1\.0; controls\.maxAzimuthAngle = 1\.0/);
  assert.doesNotMatch(demo, /addEventListener\('start'/, 'a touch that turns into a page scroll must not stop the sway');
  assert.match(demo, /addEventListener\('pointermove'/);
});

test('embedded demo: honest fallbacks — at once on a failed module, and taken down again after a late start', () => {
  const demo = read('assets/flag4d-demo.html');
  assert.match(demo, /<script type="module" onerror="window\.__pcFail\(\)">/);
  assert.match(demo, /if \(!msg\.hidden\) \{ msg\.hidden = true;/);
  assert.match(demo, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(demo, /aria-pressed/, 'the Play/Pause label changes, so no aria-pressed');
  assert.doesNotMatch(demo, /visionforge-private/);
});
