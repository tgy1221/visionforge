// The AI video ads page: fixed package prices, every enquiry is an email to Yuan,
// an honest AI-generated label, and a preview loop that stays light on mobile data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { adsPackages } from './contact-rules.mjs';
import { videoProblems } from './media-rules.mjs';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const page = read('ai-ads.html');
const root = parse(page);
const mailtos = root.querySelectorAll('a[href^="mailto:"]').map((a) => a.getAttribute('href'));
const visibleText = root.querySelector('body').text.replace(/\s+/g, ' ');

const PACKAGES = [
  { name: 'Single ad', price: 'RM 1,500' },
  { name: 'Festive ad', price: 'RM 2,500' },
  { name: 'Brand character', price: 'RM 4,500' },
  { name: 'Monthly series', price: 'RM 3,000 / month' },
  { name: 'Cinematic ad', price: 'RM 6,000' },
  { name: '3D & interactive', price: 'RM 3,500' },
  { name: 'Factory product film', price: 'RM 8,000' },
];

test('adsPackages reads article[data-ads] cards: name from h4, first .headline as price, whitespace collapsed', () => {
  const html = `<article data-ads><p class="headline">RM  3,000 <span>/ month</span></p><h4>
    Monthly   series</h4><p class="headline">ignored</p></article><article data-tier1><h4>Not this</h4></article>`;
  assert.deepEqual(adsPackages(html), [{ name: 'Monthly series', price: 'RM 3,000 / month' }]);
});

test('seven packages with fixed prices, in order', () => {
  assert.deepEqual(adsPackages(page), PACKAGES);
});

test('no package price starts with "from"', () => {
  for (const { name, price } of adsPackages(page)) assert.doesNotMatch(price, /^from/i, name);
});

test('every mailto goes to Yuan with an Enquiry subject and the outline', () => {
  assert.ok(mailtos.length >= 10, `only ${mailtos.length} mailto links`);
  for (const href of mailtos) {
    const u = new URL(href);
    assert.equal(u.pathname, 'tguanyuan@gmail.com');
    assert.match(u.searchParams.get('subject'), /^Enquiry: .+/);
    assert.match(u.searchParams.get('body'), /Business name:[\s\S]*What you need:[\s\S]*By when:[\s\S]*Rough budget:/);
  }
});

test('each package card has its own enquiry subject', () => {
  for (const card of root.querySelectorAll('article[data-ads]')) {
    const name = card.querySelector('h4').text.trim();
    const subjects = card.querySelectorAll('a[href^="mailto:"]').map((a) => new URL(a.getAttribute('href')).searchParams.get('subject'));
    assert.deepEqual(subjects, [`Enquiry: ${name}`], name);
  }
});

test('the address is written out for visitors without a mail app', () => {
  assert.match(visibleText, /tguanyuan@gmail\.com/);
});

test('bigger campaigns, the website bundle and introductory pricing are spelled out', () => {
  for (const phrase of [
    'Bigger campaign? We quote after a free call.',
    'Pair it with a website package — ask us',
    'Introductory pricing',
    'First 3 clients only',
  ]) {
    assert.ok(visibleText.includes(phrase), phrase);
  }
});

test('hero price list matches the packages, and the readout gives the fixed price range', () => {
  const rows = root.querySelectorAll('[data-price-list] > div').map((d) => ({
    name: d.querySelector('dt').text.trim(),
    price: d.querySelector('dd').text.trim(),
  }));
  assert.deepEqual(rows, PACKAGES);
  // "RM 3,000 / month" counts as 3,000: the amount only, never the "/ month".
  const amounts = adsPackages(page).map((p) => Number(p.price.match(/^RM ([\d,]+)/)[1].replace(/,/g, '')));
  const rm = (n) => n.toLocaleString('en-US');
  const range = root.querySelector('[data-price-range]');
  assert.ok(range, 'no [data-price-range] readout');
  assert.equal(range.text.trim(), `RM ${rm(Math.min(...amounts))}–${rm(Math.max(...amounts))}`);
  assert.equal(range.parentNode.querySelector('dt').text.trim(), 'Fixed prices');
});

test('no "from RM" anywhere: the page promises fixed prices, not "starting from"', () => {
  const meta = (sel) => root.querySelector(sel).getAttribute('content');
  for (const [where, text] of [
    ['visible text', visibleText],
    ['meta description', meta('meta[name="description"]')],
    ['og:description', meta('meta[property="og:description"]')],
  ]) {
    assert.doesNotMatch(text, /\bfrom RM/i, where);
  }
});

test('package grid buttons fit a 320 px screen, so the grid never widens the page', () => {
  // Buttons never wrap (white-space: nowrap). Mono 12 px + 0.12em tracking is 8.64 px a character;
  // with the button's 42 px of padding and border and the cell's 48 px of padding, a 280 px column
  // (320 px minus the 20 px gutters) holds at most 22 characters.
  const grid = root.querySelector('#packages .hairline-grid');
  assert.match(grid.getAttribute('class'), /(^|\s)grid-cols-1(\s|$)/, 'base column must be minmax(0, 1fr)');
  for (const btn of grid.querySelectorAll('.btn')) {
    const label = btn.childNodes.filter((n) => !n.classList?.contains('sr-only')).map((n) => n.text).join('').replace(/\s+/g, ' ').trim();
    assert.ok(label.length <= 22, `"${label}" is ${label.length} characters`);
  }
});

test('the preview is a silent loop that never autoplays from markup, with a poster', () => {
  const videos = root.querySelectorAll('video');
  assert.equal(videos.length, 1);
  const v = videos[0];
  for (const attr of ['muted', 'loop', 'playsinline']) assert.ok(v.hasAttribute(attr), attr);
  assert.equal(v.getAttribute('preload'), 'none');
  assert.equal(v.hasAttribute('autoplay'), false);
  assert.equal(v.getAttribute('poster'), 'demos/ads/media/preview.webp');
  assert.equal(v.querySelector('source')?.getAttribute('src'), 'demos/ads/media/preview.mp4');
  assert.deepEqual(videoProblems(page), []);
});

test('the preview is started by a module script that asks shouldAutoplay', () => {
  const inline = root.querySelectorAll('script[type="module"]:not([src])').map((s) => s.text);
  assert.ok(
    inline.some((s) => /import\s*\{\s*shouldAutoplay\s*\}\s*from\s*'\.\/demos\/ads\/ads\.js'/.test(s) && /shouldAutoplay\(window\.matchMedia\.bind\(window\)\)/.test(s)),
    'no inline module importing shouldAutoplay from ./demos/ads/ads.js',
  );
});

test('the full demo opens in a new tab', () => {
  const links = root.querySelectorAll('a[href="demos/ads/"]');
  assert.ok(links.length >= 1, 'no link to demos/ads/');
  for (const a of links) {
    assert.equal(a.getAttribute('target'), '_blank');
    assert.match(a.getAttribute('rel') ?? '', /\bnoopener\b/);
  }
});

test('the bar and the menu both mark this page as current', () => {
  for (const sel of ['.bar-links', '#site-menu']) {
    const a = root.querySelector(`${sel} a[href="ai-ads.html"]`);
    assert.ok(a, `${sel} has no ai-ads.html link`);
    assert.equal(a.getAttribute('aria-current'), 'page', sel);
  }
});

test('every in-page bar link points at a section on this page', () => {
  const ids = new Set(root.querySelectorAll('[id]').map((el) => el.getAttribute('id')));
  for (const a of root.querySelectorAll('.bar-links a[href^="#"], #site-menu a[href^="#"]')) {
    assert.ok(ids.has(a.getAttribute('href').slice(1)), a.getAttribute('href'));
  }
});

test('headings never skip a level', () => {
  let prev = 0;
  for (const h of root.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
    const level = Number(h.tagName[1]);
    assert.ok(level <= prev + 1, `${h.tagName} "${h.text.trim()}" follows h${prev}`);
    prev = level;
  }
});

test('honest label is required and no overclaim appears', () => {
  assert.ok(site.labelled['ai-ads.html']?.includes('AI-generated'));
  assert.ok(visibleText.includes('AI-generated'));
  const claims = site.overclaims['ai-ads.html'] ?? [];
  for (const phrase of ['guaranteed', 'go viral', 'goes viral', 'indistinguishable', 'real footage']) {
    assert.ok(claims.includes(phrase), `site.config overclaims lacks "${phrase}"`);
    assert.ok(!visibleText.toLowerCase().includes(phrase), phrase);
  }
});

test('the page is published and in the sitemap', () => {
  assert.ok(site.publish.includes('ai-ads.html'));
  assert.deepEqual(site.sitemap.find(([p]) => p === 'ai-ads.html'), ['ai-ads.html', 'monthly', '0.9']);
});
