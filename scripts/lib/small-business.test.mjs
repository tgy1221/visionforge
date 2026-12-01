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

test('six packages, same as the home page', () => {
  assert.equal(tierOnePackages(page).length, 6);
  assert.deepEqual(tierOnePackages(page), tierOnePackages(home));
});

// ---- review fixes ----
const css = read('src/tailwind.css');

test('hero price list matches the packages, and "From" is the lowest price', () => {
  const rows = parse(page).querySelectorAll('[data-price-list] > div').map((d) => ({
    name: d.querySelector('dt').text.trim(),
    price: d.querySelector('dd').text.trim(),
  }));
  assert.deepEqual(rows, tierOnePackages(page));
  const lowest = Math.min(...tierOnePackages(page).map((p) => Number(p.price.replace(/[^\d]/g, ''))));
  const from = parse(page).querySelector('[data-from-price]').text.trim();
  assert.equal(Number(from.replace(/[^\d]/g, '')), lowest);
});

test('focus ring is ember inside an ink box that sits on paper', () => {
  assert.match(css, /\.surface-paper \.surface-ink :focus-visible\s*\{[^}]*outline-color:\s*#ff5b1f/i);
});

test('the page promises code ownership, not "everything"', () => {
  assert.doesNotMatch(visibleText(page), /own everything/i);
});

test('demo previews are inert, so keyboard focus cannot enter them', () => {
  const frames = parse(page).querySelectorAll('iframe');
  assert.equal(frames.length, 2);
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
