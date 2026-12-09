// The privacy notice: English and Bahasa Malaysia, linked from every main page, published and in the sitemap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const squash = (s) => s.replace(/\s+/g, ' ');

test('privacy page has both languages', () => {
  const root = parse(read('privacy.html'));
  assert.equal(root.querySelector('html').getAttribute('lang'), 'en');
  const ms = root.querySelector('article[lang="ms"]');
  assert.ok(ms, 'a section with lang="ms"');
  assert.ok(root.querySelector('h1'), 'an h1');
  const mails = root.querySelectorAll('a[href^="mailto:tguanyuan@gmail.com"]');
  assert.ok(mails.length >= 1, 'the site email as a mailto');
  const text = squash(root.querySelector('body').text);
  for (const w of ['no analytics', 'cal.com', 'GitHub Pages', 'outside Malaysia', '2 years', '7 years', 'Last updated', 'may set its own cookies', '3D & 4D page', '9 December 2026', 'OpenStreetMap', 'Nominatim', 'Anthropic', 'free 3D street sample']) {
    assert.ok(text.includes(w), `English text has "${w}"`);
  }
  const msText = squash(ms.text);
  for (const w of ['Notis Privasi', 'di luar Malaysia', '9 Disember 2026', 'sampel jalan 3D percuma', 'Anthropic']) assert.ok(msText.includes(w), `BM text has "${w}"`);
  assert.ok(!squash(parse(read('privacy.html')).querySelector('body').text.replace(ms.text, '')).includes('Notis Privasi'));
});

test('every main page links to it', () => {
  const pages = ['index.html', 'small-business.html', 'ai-ads.html', '3d-4d.html', 'interactive-3d.html', 'physical-ai.html',
    'blog/index.html', 'blog/ai-agency-2026.html', 'blog/aoi-defect-classification-methodology.html',
    'blog/gaussian-splatting-property-showroom.html', '404.html'];
  for (const p of pages) {
    const href = p.startsWith('blog/') ? '../privacy.html' : 'privacy.html';
    const a = parse(read(p)).querySelectorAll(`a[href="${href}"]`).find((l) => squash(l.text).trim() === 'Privacy');
    assert.ok(a, `${p} links to ${href} with the text "Privacy"`);
    if (p !== '404.html') {
      assert.ok(parse(read(p)).querySelector('footer a[href="' + href + '"]'), `${p}: the link is in the footer`);
    }
  }
});

test('it is published and in the sitemap', () => {
  assert.ok(site.publish.includes('privacy.html'));
  assert.ok(site.sitemap.some(([p]) => p === 'privacy.html'));
});
