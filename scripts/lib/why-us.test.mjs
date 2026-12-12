// "Why Vision Forge?" on the home page: six reasons a visitor can check today, six questions to ask anyone they hire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const page = (p) => parse(read(p));
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const text = (el) => squash(el.text);
const why = () => page('index.html').querySelector('section#why');

const REASONS = [
  'Try it before you pay',
  'Get found on Google and Xiaohongshu',
  'Stand out with ads and 3D',
  'Built to turn visitors into customers',
  "Fixed price, and it's yours",
  'Real AI skills behind it',
];

const QUESTIONS = [
  'Can I try a working version first?',
  'Is the whole price in writing before you start?',
  'Will I own what you make?',
  'Does it bring customers in, or only look nice?',
  'Who looks after it afterwards?',
  'Do you buy or write reviews?',
];

test('home why: heading, six reasons in order', () => {
  const s = why();
  assert.ok(s, 'section#why');
  assert.equal(text(s.querySelector('h2')), 'Why Vision Forge?');
  assert.deepEqual(s.querySelectorAll('h3').map(text), [...REASONS, 'Questions to ask anyone you hire, including us']);
});

test('home why: six questions in order, honest reviews answer', () => {
  const s = why();
  assert.ok(s, 'section#why');
  assert.deepEqual(s.querySelectorAll('dl dt').map(text), QUESTIONS);
  const dds = s.querySelectorAll('dl dd').map(text);
  assert.equal(dds.length, QUESTIONS.length);
  assert.match(dds[QUESTIONS.indexOf('Do you buy or write reviews?')], /^Never\./);
  const body = text(s);
  assert.ok(body.includes("Led by a PhD candidate at Monash and Carnegie Mellon's AirLab."), 'founder line');
  assert.ok(body.includes('Xiaohongshu (小红书)'), 'Xiaohongshu named with its Chinese name');
});

// Final review: factory packages have no demo, and only the café's week demo follows a customer in.
test('home why: no claim reaches past what the site shows', () => {
  const s = why();
  assert.ok(s, 'section#why');
  const body = text(s);
  assert.doesNotMatch(body, /every package/i);
  assert.doesNotMatch(body, /each demo shows/i);
  const dds = s.querySelectorAll('dl dd').map(text);
  assert.match(dds[QUESTIONS.indexOf('Can I try a working version first?')], /^For most packages, yes/);
  assert.match(dds[QUESTIONS.indexOf('Does it bring customers in, or only look nice?')], /café's week demo follows one customer from an ad to her review/);
});

test('home why: every link lands', () => {
  const s = why();
  assert.ok(s, 'section#why');
  const hrefs = s.querySelectorAll('a[href]').map((a) => a.getAttribute('href'));
  assert.deepEqual(
    [...new Set(hrefs)].sort(),
    ['small-business.html#demos', 'small-business.html#packages', 'ai-ads.html', 'demos/growth/', 'demos/try/', 'about.html'].sort(),
  );
  for (const href of hrefs) {
    const [path, frag] = href.split('#');
    const file = path.endsWith('/') ? `${path}index.html` : path;
    assert.ok(existsSync(new URL(`../../${file}`, import.meta.url)), `${href}: ${file} exists`);
    const top = file.split('/')[0];
    assert.ok(site.publish.includes(file) || site.publish.includes(top), `${href}: published`);
    if (frag) assert.ok(page(file).querySelector(`#${frag}`), `${href}: #${frag} exists in ${file}`);
  }
});

// A chatbot guide tells buyers to test with their own question; the try-it demo lets them.
test('home why: "try a working version" points at trying a chatbot on your own text', () => {
  const s = why();
  assert.ok(s, 'section#why');
  const dd = s.querySelectorAll('dl dd')[QUESTIONS.indexOf('Can I try a working version first?')];
  const a = dd.querySelector('a[href="demos/try/"]');
  assert.ok(a, 'link to demos/try/');
  assert.equal(text(a), 'try one on your own menu or price list ↗');
  assert.equal(a.getAttribute('target'), '_blank');
  assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
  assert.match(a.getAttribute('aria-label'), /\(opens in a new tab\)$/);
});

test('home why: no overclaims', () => {
  const words = ['guaranteed', 'best in malaysia', 'number one', 'no. 1', 'cheapest', 'top-rated', '5-star'];
  assert.deepEqual(site.overclaims['index.html'], words);
  const main = text(page('index.html').querySelector('main')).toLowerCase();
  for (const w of words) assert.ok(!main.includes(w), `home says "${w}"`);
});

test('door pages: DIY box links to the why section', () => {
  for (const p of ['small-business.html', 'clinics.html', 'sellers.html', 'factories.html']) {
    const links = page(p).querySelectorAll('[data-diy] a[href="index.html#why"]');
    assert.equal(links.length, 1, `${p}: one link to index.html#why`);
    assert.equal(text(links[0]), 'Why Vision Forge? →', p);
  }
});

test('ai-ads: phone cuts name Xiaohongshu', () => {
  assert.ok(
    text(page('ai-ads.html').querySelector('body')).includes('cuts for phones (TikTok, Instagram and Xiaohongshu) and mall screens'),
  );
});
