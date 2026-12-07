// The 3D & 4D page: prices that match the old home-page cards, real research results labelled as research
// (never as client work), light video, and an About-page demo that shows real data, not a stand-in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { videoProblems, MEDIA_BUDGET } from './media-rules.mjs';
import { site } from '../../site.config.mjs';

const path = (p) => new URL(`../../${p}`, import.meta.url);
const read = (p) => readFileSync(path(p), 'utf8');
const page = read('3d-4d.html');
const root = parse(page);
const text = (r) => r.querySelector('body').text.replace(/\s+/g, ' ');
const visible = text(root);
const home = parse(read('index.html'));
const aboutText = text(parse(read('about.html')));

const OFFERS = [
  { name: '3D product model', price: 'RM 1,200 / product' },
  { name: '3D space you can walk through', price: 'RM 3k–5k / space' },
  { name: '4D motion analysis', price: 'RM 5k–15k + monthly' },
];
const offers = () => root.querySelectorAll('article[data-offer]').map((a) => ({
  name: a.querySelector('h3').text.trim(),
  price: a.querySelector('p').text.replace(/\s+/g, ' ').trim(),
}));

test('three offers, in order, with their prices', () => {
  assert.deepEqual(offers(), OFFERS);
});

test('the hero price list says the same as the cards', () => {
  const rows = root.querySelectorAll('[data-price-list] > div').map((d) => [d.querySelector('dt').text.trim(), d.querySelector('dd').text.trim()]);
  assert.deepEqual(rows, OFFERS.map((o) => [o.name, o.price]));
});

// The home page's Tier 2 cards "3D Property Capture" and "Sports Motion Analytics" (as at 37ac0f7) left the home
// page; this page is where those two offers live now, as "3D space you can walk through" and "4D motion analysis".
const OLD_HOME_PRICES = { '3D Property Capture': 'RM 3k–5k / unit', 'Sports Motion Analytics': 'RM 5k–15k + monthly' };

test('space and motion prices match the old home page Tier 2 cards', () => {
  assert.equal(OLD_HOME_PRICES['3D Property Capture'].replace('/ unit', '/ space'), OFFERS[1].price);
  assert.equal(OLD_HOME_PRICES['Sports Motion Analytics'], OFFERS[2].price);
  assert.deepEqual(offers().slice(1), OFFERS.slice(1));
});

test('each card keeps the detail behind a Details button', () => {
  for (const card of root.querySelectorAll('article[data-offer]')) {
    const d = card.querySelector('details');
    assert.ok(d, card.querySelector('h3').text);
    assert.equal(d.querySelector('summary').text.trim(), 'Details');
    assert.equal(card.querySelectorAll(':scope > p').length <= 3, true, 'price, one line and "good for" only');
  }
});

test('research results are labelled as research on a public dataset, not client work', () => {
  for (const phrase of site.labelled['3d-4d.html']) assert.ok(visible.includes(phrase), phrase);
  assert.match(visible, /ECCV 2026/);
  assert.match(visible, /AAAI 2026/);
  const links = root.querySelectorAll('a[href^="https://tgy1221.github.io/"]').map((a) => a.getAttribute('href'));
  assert.ok(links.includes('https://tgy1221.github.io/mobags/'));
  assert.ok(links.includes('https://tgy1221.github.io/flag4d/'));
  assert.ok(root.querySelector('a[href="https://github.com/JokerYan/NeRF-DS"]'), 'the dataset is credited and linked');
});

test('no ember text inside a paper surface (2.6:1, below AA)', () => {
  for (const paper of root.querySelectorAll('.surface-paper')) {
    const ember = paper.querySelectorAll('*').filter((e) => (e.getAttribute('class') ?? '').split(/\s+/).includes('text-ember'));
    assert.deepEqual(ember.map((e) => e.text.trim()), []);
  }
});

test('the clip control sits above the clips, starts as Play, and the page script imports nothing from demos', () => {
  const controls = root.querySelector('[data-clip-controls]');
  const grid = root.querySelector('[data-clip]').closest('[data-reveal]');
  assert.equal(controls.nextElementSibling, grid);
  assert.equal(controls.querySelector('button').text.trim(), 'Play clips');
  assert.doesNotMatch(page, /from '\.\/demos\//);
  assert.match(page, /err\.name === 'NotAllowedError'\) \{ want = false; label\(\); apply\(\); \}/, 'a refused autoplay flips the button to Play and stops every clip');
});

test('no overclaims on the page', () => {
  for (const word of site.overclaims['3d-4d.html']) assert.ok(!visible.toLowerCase().includes(word), word);
});

test('research clips are light: muted, inline, not preloaded, with posters and a description', () => {
  assert.deepEqual(videoProblems(page), []);
  for (const v of root.querySelectorAll('video')) {
    assert.equal(v.getAttribute('preload'), 'none');
    assert.ok(v.hasAttribute('muted') && !v.hasAttribute('autoplay'));
    assert.ok(v.getAttribute('poster'));
    assert.ok(v.getAttribute('aria-label').length > 40);
    const src = v.querySelector('source').getAttribute('src');
    assert.ok(statSync(path(src)).size <= MEDIA_BUDGET.perFile['.mp4'], src);
  }
});

const FREE_SAMPLE = 'Enquiry: Free 3D street sample';
test('every mailto goes to Yuan with the 3D & 4D subject and the outline, except the one free-sample mailto', () => {
  const urls = root.querySelectorAll('a[href^="mailto:"]').map((a) => new URL(a.getAttribute('href')));
  const enquiries = urls.filter((u) => u.searchParams.get('subject') !== FREE_SAMPLE);
  assert.ok(enquiries.length >= 4);
  for (const u of urls) assert.equal(u.pathname, 'tguanyuan@gmail.com');
  for (const u of enquiries) {
    assert.equal(u.searchParams.get('subject'), 'Enquiry: 3D & 4D');
    assert.match(u.searchParams.get('body'), /Business name:[\s\S]*What you need:[\s\S]*By when:[\s\S]*Rough budget:/);
  }
  const samples = urls.filter((u) => u.searchParams.get('subject') === FREE_SAMPLE);
  assert.equal(samples.length, 1);
  assert.equal(samples[0].searchParams.get('body'), "Hi Vision Forge,\r\n\r\nBusiness name:\r\nPlace or address:\r\nWhat it's for:\r\nBy when:\r\n\r\nThanks!");
});

test('the districts strip: poster, link, honest line, and no 3D loaded here', () => {
  const strip = root.querySelector('[data-districts]');
  assert.ok(strip, 'a [data-districts] strip');
  const img = strip.querySelector('img');
  assert.equal(img.getAttribute('src'), 'demos/districts/poster.webp');
  assert.equal(img.getAttribute('width'), '640');
  assert.equal(img.getAttribute('height'), '400');
  assert.equal(img.getAttribute('loading'), 'lazy');
  assert.ok(img.getAttribute('alt').includes('Merdeka 118'));
  const link = strip.querySelector('a[href="demos/districts/"]');
  assert.equal(link.text.trim(), 'See it in 3D →');
  assert.equal(link.getAttribute('target'), '_blank');
  assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
  assert.ok(strip.querySelector('a[href*="Free%203D%20street%20sample"]').text.includes('Get your street free'));
  assert.ok(strip.text.includes('See a real district in 3D'));
  assert.ok(strip.text.includes('Heights are partly guessed.'));
  for (const sc of root.querySelectorAll('script')) assert.doesNotMatch((sc.getAttribute('src') ?? '') + sc.text, /districts/);
});

test('published, in the sitemap, and linked from the home page', () => {
  assert.ok(site.publish.includes('3d-4d.html'));
  assert.ok(site.sitemap.some(([p]) => p === '3d-4d.html'));
  assert.ok(home.querySelectorAll('a[href^="3d-4d.html"]').length >= 3);
  assert.ok(home.querySelector('a[href="3d-4d.html"]'), 'a plain link to the 3D & 4D page, not only anchors');
});

test('the About page demo shows the real FLAG-4D point cloud, not a generated stand-in', () => {
  const demo = read('assets/flag4d-demo.html');
  assert.doesNotMatch(demo, /Math\.random|TorusKnot/);
  assert.match(demo, /fetch\('flag4d-bell\.bin'\)/);
  const bin = readFileSync(path('assets/flag4d-bell.bin'));
  assert.equal(bin.subarray(0, 4).toString('latin1'), 'VFP1');
  const n = bin.readUInt32LE(4);
  assert.equal(bin.length, 32 + n * 9, 'header + u16 xyz + u8 rgb per point');
  assert.ok(bin.length <= MEDIA_BUDGET.perFile['.bin']);
  assert.match(aboutText, new RegExp(`${n.toLocaleString('en')} points`), 'About caption states the real point count');
  assert.doesNotMatch(aboutText, /38k points/);
});
