// The AI ads line is linked in from the bar and menu of every page, the home page and the small-business page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { adsPackages } from './contact-rules.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const pages = ['index.html', 'physical-ai.html', 'small-business.html', 'blog/index.html', 'blog/ai-agency-2026.html',
  'blog/aoi-defect-classification-methodology.html', 'blog/gaussian-splatting-property-showroom.html'];

test('every bar and menu links to the AI ads page', () => {
  for (const p of pages) {
    const root = parse(read(p));
    const href = p.startsWith('blog/') ? '../ai-ads.html' : 'ai-ads.html';
    for (const sel of ['.bar-links', '#site-menu']) {
      const a = root.querySelectorAll(`${sel} a`).filter((x) => x.getAttribute('href') === href);
      assert.equal(a.length, 1, `${p}: ${sel} needs one link to ${href}`);
      assert.equal(a[0].text.trim(), 'AI ads');
    }
  }
});

test('home page has three service lines and three ads cards matching the ads page', () => {
  const home = read('index.html');
  assert.ok(home.includes('Three service lines.'));
  const h = adsPackages(home);
  assert.deepEqual(h.map((x) => x.name), ['Single ad', 'Brand character', 'Monthly series']);
  const ads = adsPackages(read('ai-ads.html'));
  for (const c of h) assert.deepEqual(ads.find((x) => x.name === c.name), c);
  assert.ok(parse(home).querySelectorAll('a').some((a) => a.getAttribute('href') === 'ai-ads.html' && a.text.includes('See the demo and all prices →')));
});

test('bar-xl hides links below 1280px and the home Process and FAQ links use it', () => {
  const css = read('src/tailwind.css');
  assert.match(css, /\.bar-links \.bar-xl \{ display: none/);
  const m = css.match(/@media \(min-width: 1280px\) \{([^}]*\{[^}]*\}[^}]*)\}/);
  assert.ok(m && /\.bar-links \.bar-xl/.test(m[1]), 'no 1280px rule showing .bar-xl');
  const links = parse(read('index.html')).querySelectorAll('.bar-links a');
  for (const t of ['Process', 'FAQ']) assert.ok(links.find((a) => a.text.trim() === t).classList.contains('bar-xl'), t);
});

test('small-business page links to AI video ads from the demos section', () => {
  const a = parse(read('small-business.html')).querySelectorAll('#demos a').find((x) => x.getAttribute('href') === 'ai-ads.html');
  assert.ok(a);
  assert.equal(a.text.trim(), 'Need an ad too? See AI video ads →');
});
