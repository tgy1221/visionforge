// The small-business page: every enquiry is an email to Yuan, and the packages match home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { tierOnePackages } from './contact-rules.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const page = read('small-business.html');
const home = read('index.html');
const mailtos = (html) => parse(html).querySelectorAll('a[href^="mailto:"]').map((a) => a.getAttribute('href'));
const visibleText = (html) => parse(html).querySelector('body').text.replace(/\s+/g, ' ');

test('every mailto goes to Yuan with an Enquiry subject and the outline', () => {
  const links = mailtos(page);
  assert.ok(links.length >= 8, `only ${links.length} mailto links`);
  for (const href of links) {
    const u = new URL(href);
    assert.equal(u.pathname, 'tguanyuan@gmail.com');
    assert.match(u.searchParams.get('subject'), /^Enquiry: .+/);
    assert.match(u.searchParams.get('body'), /Business name:[\s\S]*What you need:[\s\S]*By when:[\s\S]*Rough budget:/);
  }
});

test('the address is written out for visitors without a mail app', () => {
  assert.match(visibleText(page), /tguanyuan@gmail\.com/);
});

test('each package card has its own enquiry subject', () => {
  for (const { name } of tierOnePackages(page)) {
    assert.ok(mailtos(page).some((h) => new URL(h).searchParams.get('subject') === `Enquiry: ${name}`), name);
  }
});

test('seven packages, same as the home page', () => {
  assert.equal(tierOnePackages(page).length, 7);
  assert.deepEqual(tierOnePackages(page), tierOnePackages(home));
});

// ---- review fixes ----
const css = read('src/tailwind.css');

test('hero price list matches the packages, and the readout gives the fixed price range', () => {
  const root = parse(page);
  const rows = root.querySelectorAll('[data-price-list] > div').map((d) => ({
    name: d.querySelector('dt').text.trim(),
    price: d.querySelector('dd').text.trim(),
  }));
  assert.deepEqual(rows, tierOnePackages(page));
  const amounts = tierOnePackages(page).map((p) => Number(p.price.replace(/[^\d]/g, '')));
  const [low, high] = [Math.min(...amounts), Math.max(...amounts)].map((n) => n.toLocaleString('en-US'));
  const range = root.querySelector('[data-price-range]');
  assert.ok(range, 'no [data-price-range] readout');
  assert.equal(range.text.trim(), `RM ${low}–${high}`);
  assert.equal(range.parentNode.querySelector('dt').text.trim(), 'Fixed prices');
  // The share texts give the same two ends, in words.
  for (const sel of ['meta[name="description"]', 'meta[property="og:description"]']) {
    assert.ok(root.querySelector(sel).getAttribute('content').includes(`RM ${low} to RM ${high}`), sel);
  }
});

test('focus ring is ember inside an ink box that sits on paper', () => {
  assert.match(css, /\.surface-paper \.surface-ink :focus-visible\s*\{[^}]*outline-color:\s*#ff5b1f/i);
});

test('the page promises code ownership, not "everything"', () => {
  assert.doesNotMatch(visibleText(page), /own everything/i);
});

test('demo previews are inert, so keyboard focus cannot enter them', () => {
  const frames = parse(page).querySelectorAll('iframe');
  assert.equal(frames.length, 6); // growth story, café, clinic, shop, WhatsApp, mobile app
  for (const f of frames) assert.ok(f.parentNode.hasAttribute('inert'), f.getAttribute('src'));
});

test('café demo never lists a day as both open and closed', () => {
  const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const rows = parse(read('demos/cafe/index.html')).querySelectorAll('.hours div').map((d) => d.text.toLowerCase());
  const daysIn = (label) => {
    const range = label.match(/(\w+day)\s*[–-]\s*(\w+day)/);
    if (range) return DAYS.slice(DAYS.indexOf(range[1]), DAYS.indexOf(range[2]) + 1);
    return DAYS.filter((d) => label.includes(d));
  };
  const closed = rows.filter((r) => r.includes('closed')).flatMap(daysIn);
  const open = rows.filter((r) => !r.includes('closed')).flatMap(daysIn);
  assert.deepEqual(closed.filter((d) => open.includes(d)), []);
});
