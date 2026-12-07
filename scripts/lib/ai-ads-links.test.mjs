// The AI ads line is linked in from the bar and menu of every page, the home page and the small-business page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { adsPackages } from './contact-rules.mjs';
import { NAV_PAGES } from './site-nav.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

test('every bar and menu links to the AI ads page', () => {
  for (const p of NAV_PAGES) {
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

test('bar steps: the Blog link joins the bar at 1280px; the CSS rules for the steps exist', () => {
  const css = read('src/tailwind.css');
  assert.match(css, /\.bar-links \.bar-xl,\s*\.bar-links \.bar-2xl \{ display: none; \}/);
  const at = (px) => css.match(new RegExp(`@media \\(min-width: ${px}px\\) \\{([^}]*\\{[^}]*\\}[^}]*)\\}`))?.[1] ?? '';
  assert.match(at(1280), /\.bar-links \.bar-xl \{ display: inline; \}/, 'no 1280px rule showing .bar-xl');
  assert.match(at(1440), /\.bar-links \.bar-2xl \{ display: inline; \}/, 'no 1440px rule showing .bar-2xl');
});

test('small-business page links to AI video ads from the demos section', () => {
  const a = parse(read('small-business.html')).querySelectorAll('#demos a').find((x) => x.getAttribute('href') === 'ai-ads.html');
  assert.ok(a);
  assert.equal(a.text.trim(), 'Need an ad too? See AI video ads →');
});
