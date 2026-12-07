// The "Interactive 3D & games" product line page: five fixed-price offers, a demo gallery, how it works, email only.
// Each card shows a price, a name and one line; everything else waits behind a Details button that opens in place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { site } from '../../site.config.mjs';
import { findPhoneNumbers } from './contact-rules.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const PAGE = 'interactive-3d.html';
const root = () => parse(read(PAGE));
const clean = (s) => s.replace(/\s+/g, ' ').trim();
const OFFERS = [
  ['3D product viewer', 'RM 2,500'],
  ['3D menu', 'RM 5,000'],
  ['Branded mini-game', 'RM 6,000'],
  ['Product configurator', 'RM 8,000'],
  ['3D shop or showroom', 'RM 12,000'],
];

test('five offers with fixed introductory prices, matching the price list at the top', () => {
  const r = root();
  const cards = r.querySelectorAll('#offers article[data-offer]');
  assert.deepEqual(cards.map((c) => [clean(c.querySelector('h3').text), clean(c.querySelector('.headline').text)]), OFFERS);
  const list = r.querySelectorAll('[data-price-list] > div').map((d) => [clean(d.querySelector('dt').text), clean(d.querySelector('dd').text)]);
  assert.deepEqual(list, OFFERS);
  assert.equal(clean(r.querySelector('[data-price-range]').text), 'RM 2,500–12,000');
  assert.match(r.querySelector('main').text, /first 3 clients/i);
  assert.doesNotMatch(r.querySelector('main').text, /\bfrom RM|starting (from|at)/i, 'real numbers, not "from"');
});

test('each card shows a price, a name and one line; the rest opens in place behind "Details"', () => {
  for (const card of root().querySelectorAll('#offers article[data-offer]')) {
    const name = clean(card.querySelector('h3').text);
    const details = card.querySelectorAll('details');
    assert.equal(details.length, 1, `${name}: one Details`);
    assert.equal(clean(details[0].querySelector('summary').text), 'Details', name);
    const outside = card.childNodes.filter((n) => n.nodeType === 1 && n.tagName !== 'DETAILS');
    assert.deepEqual(outside.map((n) => n.tagName), ['P', 'H3', 'P'], `${name}: price, name, one line, then Details`);
    assert.ok(details[0].querySelectorAll('li').length >= 3, `${name}: what's included`);
    const mail = details[0].querySelector('a[href^="mailto:tguanyuan@gmail.com"]');
    assert.ok(mail, `${name}: an email button inside Details`);
    assert.match(decodeURIComponent(mail.getAttribute('href')), new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('the RM 2,500 viewer says plainly, on the card itself, that making the 3D model is included', () => {
  // Live elsewhere: model files alone (GLB, USDZ, renders) and model + viewer + an ad on the AI ads page.
  const card = root().querySelectorAll('#offers article[data-offer]').find((c) => clean(c.querySelector('h3').text) === '3D product viewer');
  const line = clean(card.querySelectorAll(':scope > p')[1].text);
  assert.match(line, /3D model/i, 'the one visible line names the model');
  assert.match(line, /\b(we make|we build|includes|including)\b/i, 'and says we make it as part of the price');
});

test('no visible card line promises "see it in your room" on every phone', () => {
  for (const card of root().querySelectorAll('#offers article[data-offer]')) {
    const line = clean(card.querySelectorAll(':scope > p')[1].text);
    if (/\bin (their|your) room\b/i.test(line)) assert.match(line, /on phones that support it/i, line);
  }
});

test('the "something else" card offers email first, like the AI ads page', () => {
  const other = root().querySelectorAll('#offers .hairline-grid > div');
  assert.equal(other.length, 1);
  const links = other[0].querySelectorAll('a');
  assert.match(links[0].getAttribute('href'), /^mailto:tguanyuan@gmail\.com/, 'the first action is an email');
});

test('the demo gallery links all six demos with light, described posters', () => {
  const links = root().querySelectorAll('#demos li a');
  assert.deepEqual(links.map((a) => a.getAttribute('href')),
    ['demos/configurator/', 'demos/cafe/#menu', 'demos/teh-tarik/', 'demos/cafe-3d/', 'demos/rainy-night/', 'demos/character/']);
  for (const a of links) {
    assert.equal(a.getAttribute('target'), '_blank');
    assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
    assert.match(a.querySelector('.sr-only')?.text ?? '', /opens in a new tab/);
    const img = a.querySelector('img');
    assert.ok((img.getAttribute('alt') ?? '').length > 20);
    assert.equal(img.getAttribute('loading'), 'lazy');
    assert.ok(img.getAttribute('width') && img.getAttribute('height'));
    assert.ok(statSync(new URL(`../../${img.getAttribute('src')}`, import.meta.url)).size < 60 * 1024, img.getAttribute('src'));
  }
  assert.match(root().querySelector('#demos').text, /made-up/);
});

test('how it works: three steps, behind Details', () => {
  const d = root().querySelector('#how details');
  assert.ok(d, 'the steps sit inside a details element');
  assert.equal(clean(d.querySelector('summary').text), 'Details');
  assert.equal(d.querySelectorAll('ol > li').length, 3);
});

test('email is the way in: no phone numbers, no call links, and no link to pages built elsewhere', () => {
  const html = read(PAGE);
  assert.deepEqual(findPhoneNumbers(html), []);
  const hrefs = root().querySelectorAll('main a').map((a) => a.getAttribute('href') ?? '');
  assert.ok(hrefs.filter((h) => h.startsWith('mailto:tguanyuan@gmail.com')).length >= 3);
  assert.ok(!hrefs.some((h) => /3d-4d\.html/.test(h)), 'the page body does not link to the 3D & 4D capture page (the nav does)');
  assert.equal(root().querySelector('main').getAttribute('id'), 'main');
});

test('the page is published, in the sitemap, and barred from overclaiming', () => {
  assert.ok(site.publish.includes(PAGE));
  assert.ok(site.sitemap.some(([p]) => p === PAGE));
  for (const phrase of ['guaranteed', 'go viral', 'goes viral']) assert.ok(site.overclaims[PAGE]?.includes(phrase), phrase);
});

test('the AI ads page links to this page from its 3D block', () => {
  const block = parse(read('ai-ads.html')).querySelector('#demo #more-3d');
  assert.ok(block.querySelectorAll('a').some((a) => a.getAttribute('href') === PAGE));
});
