// Top-level pages and blog posts: heading order, distinguishable link names, and standard mailto line breaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'node-html-parser';

const base = new URL('../../', import.meta.url);
const pages = [
  'index.html', 'small-business.html', 'physical-ai.html', '3d-4d.html', 'ai-ads.html', 'interactive-3d.html', 'privacy.html', '404.html',
  ...readdirSync(new URL('blog/', base)).filter((f) => f.endsWith('.html')).map((f) => `blog/${f}`),
];
const text = (el) => el.text.replace(/\s+/g, ' ').trim();
const subject = (href) => href.match(/[?&]subject=([^&]*)/)?.[1];
// Mailto links with the same subject go to the same place, whatever their body says.
const destination = (href) => (href.startsWith('mailto:') && subject(href) ? `mailto:${href.slice(7).split('?')[0]}?subject=${subject(href)}` : href);

for (const file of pages) {
  const root = parse(readFileSync(new URL(file, base), 'utf8'));

  test(`${file}: no heading level jumps by more than one going down`, () => {
    let prev = 0;
    for (const h of root.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
      const level = Number(h.tagName[1]);
      assert.ok(level <= prev + 1, `"${text(h)}" is h${level} after h${prev}`);
      prev = level;
    }
  });

  test(`${file}: no two links with different destinations share an accessible name`, () => {
    const byName = new Map();
    for (const a of root.querySelectorAll('a[href]')) {
      const name = (a.getAttribute('aria-label') ?? text(a)).trim();
      if (!byName.has(name)) byName.set(name, new Set());
      byName.get(name).add(destination(a.getAttribute('href')));
    }
    for (const [name, hrefs] of byName) assert.equal(hrefs.size, 1, `"${name}" names ${hrefs.size} different links`);
  });

  test(`${file}: aria-labels start with the visible link text`, () => {
    for (const a of root.querySelectorAll('a[aria-label]')) {
      const label = a.getAttribute('aria-label');
      const visible = text(a).replace(/\s*[→↗]\s*$/, '');
      assert.ok(label.startsWith(visible), `"${label}" does not start with "${visible}"`);
    }
  });

  test(`${file}: every mailto body uses %0D%0A line breaks, never a bare %0A`, () => {
    for (const a of root.querySelectorAll('a[href^="mailto:"]')) {
      const href = a.getAttribute('href');
      const body = href.split(/[?&]body=/)[1] ?? '';
      assert.ok(!/(?<!%0D)%0A/i.test(body), `bare %0A in ${href.slice(0, 60)}`);
      if (/[?&]body=/.test(href) && /%0[AD]/i.test(body)) assert.ok(body.includes('%0D%0A'), `no %0D%0A in ${href.slice(0, 60)}`);
    }
  });
}
