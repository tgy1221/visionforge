// The small-business page: every enquiry is an email to Yuan; it holds the full Tier 1 price list.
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

test('nine packages, starter first', () => {
  // The home page no longer repeats the cards; any page that shows one must copy this page's (check.mjs).
  assert.equal(tierOnePackages(page).length, 9);
  assert.deepEqual(tierOnePackages(page)[0], { name: 'Google Listing Starter', price: 'RM 600' });
});

test('price range starts at RM 600', () => {
  const root = parse(page);
  assert.equal(root.querySelector('[data-price-range]').text.trim(), 'RM 600–8,800');
  for (const sel of ['meta[name="description"]', 'meta[property="og:description"]']) {
    assert.ok(root.querySelector(sel).getAttribute('content').includes('RM 600 to RM 8,800'), sel);
  }
  assert.doesNotMatch(visibleText(page) + visibleText(home) + page + home, /RM 1,500\s*(–|to RM )\s*8,800/);
});

test('free listing check: 3 free fixes and an email button on the starter strip', () => {
  const strip = parse(page).querySelector('article[data-tier1]');
  assert.match(strip.text.replace(/\s+/g, ' '), /Not sure\? Email us your business name and we'll reply with 3 free fixes for your listing\./);
  const link = strip.querySelectorAll('a[href^="mailto:"]').map((a) => new URL(a.getAttribute('href')))
    .find((u) => /free listing check/i.test(u.searchParams.get('subject')));
  assert.ok(link, 'no free-check mailto');
  assert.match(link.searchParams.get('body'), /Area:/);
  assert.ok(visibleText(home).includes("3 free fixes for your listing"));
  assert.ok(mailtos(home).some((h) => /free listing check/i.test(new URL(h).searchParams.get('subject'))), 'home: free-check mailto');
});

test('care plan block on small-business, not in the hero price list, after the 30-day support', () => {
  const root = parse(page);
  const block = root.querySelector('[data-care-plan]');
  assert.ok(block, 'no care plan block');
  const t = block.text.replace(/\s+/g, ' ');
  assert.match(t, /Care plan/);
  assert.match(t, /RM 150 a month/);
  assert.match(t, /RM 300 a month/);
  assert.match(t, /1 working day/);
  assert.match(t, /cancel any month/i);
  assert.match(t, /Not included/);
  assert.ok(!root.querySelector('[data-price-list]').text.includes('Care plan'));
  // The home page's one line ("After the 30-day support: care plan, RM 150 or RM 300 a month.") is pinned on
  // clinics.html by front-door.test.mjs; here the block says the same.
  assert.match(t, /After the 30-day support/);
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
  assert.equal(frames.length, 7); // growth story, café, clinic, shop, WhatsApp, office assistant, mobile app
  for (const f of frames) assert.ok(f.parentNode.hasAttribute('inert'), f.getAttribute('src'));
});

test('the clinic card says its online booking is a tagged custom feature', () => {
  const card = parse(page).querySelectorAll('article').find((a) => a.querySelector('iframe[src="demos/clinic/"]'));
  const matches = card.querySelector('p.mono-label.secondary.mt-4');
  assert.equal(matches.text.trim(), 'Matches: Business Website · AI Chatbot Widget, plus a tagged custom feature');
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

test('the listing check fits every business (clinics too), not only shops', () => {
  for (const p of ['small-business.html', 'clinics.html', 'index.html']) {
    const t = visibleText(read(p));
    assert.doesNotMatch(t, /your shop's name/, p);
    assert.ok(t.includes("Email us your business name and we'll reply with 3 free fixes for your listing."), p);
  }
});

test('package cards on other pages are word-for-word copies of the small-business cards', () => {
  const sq = (s) => s.replace(/\s+/g, ' ').trim();
  const cards = (html) => parse(html).querySelectorAll('article[data-tier1]').map((a) => [sq(a.querySelector('h3, h4').text), sq(a.text)]);
  const source = new Map(cards(page));
  for (const p of ['clinics.html', 'sellers.html']) {
    for (const [name, t] of cards(read(p))) assert.equal(t, source.get(name), `${p}: ${name}`);
  }
});

test('the written-out address sits right under the first email button, for visitors without a mail app', () => {
  const first = parse(page).querySelector('main a[href^="mailto:"]');
  const row = first.parentNode;
  const next = row.nextElementSibling;
  assert.ok(next, 'a line after the first email button row');
  assert.equal(next.text.replace(/\s+/g, ' ').trim(), 'No mail app? Write to tguanyuan@gmail.com');
  assert.ok(next.querySelector('.select-all'), 'the address is easy to select and copy');
});
