// The mobile app demo page (demos/app/) and the links to it from the rest of the site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { findPhoneNumbers } from './contact-rules.mjs';
import { site } from '../../site.config.mjs';
import { newsFor } from '../../demos/app/news.js';
import { initialState, reduce } from '../../apps/kopi-app/lib/state.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const PAGE = 'demos/app/index.html';
const html = read(PAGE);
const root = parse(html);
const text = root.querySelector('body').text.replace(/\s+/g, ' ');

test('the page is noindex and says it is a demo app for a made-up business', () => {
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
  assert.match(root.querySelector('.demo-banner').text, /a made-up business, not a real one/);
  assert.match(root.querySelector('.demo-banner a[href="../../small-business.html"]').text, /Back to Vision Forge/);
  assert.match(text, /demo app/);
  assert.match(root.querySelector('.kicker').text, /Mobile app · demo/);
});

test('two phones, each an iframe with a title, and page.js sets their src', () => {
  const frames = root.querySelectorAll('iframe');
  assert.deepEqual(frames.map((f) => f.getAttribute('title')), [
    'Kopi Contoh app, customer side (demo app)',
    'Kopi Contoh app, staff side (demo app)',
  ]);
  for (const f of frames) assert.ok(!f.hasAttribute('src'), 'src comes from page.js with a fresh room');
  assert.match(text, /Customer's phone/);
  assert.match(text, /Café's phone \(staff\)/);
});

test('page.js is the only script, and it is local', () => {
  const scripts = root.querySelectorAll('script');
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].getAttribute('src'), 'page.js');
  assert.equal(scripts[0].getAttribute('type'), 'module');
});

test('page.js makes a room, sets both sides and stays in the browser', () => {
  const js = read('demos/app/page.js');
  assert.match(js, /crypto\.getRandomValues/);
  assert.match(js, /expo\/\?side=customer&room=/);
  assert.match(js, /expo\/\?side=staff&room=/);
  assert.match(js, /BroadcastChannel\(`kopi-\$\{room\}`\)/);
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|WebSocket/);
  for (const [, from] of js.matchAll(/from '([^']+)'/g)) assert.equal(from, './news.js');
});

test('the page has the parts page.js wires up', () => {
  for (const id of ['stage', 'view-switch', 'staff-dot', 'customer-dot', 'restart', 'customer', 'staff']) {
    assert.ok(root.querySelector(`#${id}`), id);
  }
});

test('the package lines and the link to the code', () => {
  const lines = root.querySelectorAll('#package li').map((li) => li.text.replace(/\s+/g, ' '));
  assert.equal(lines.length, 5);
  assert.match(lines.join(' '), /Expo Go/);
  assert.match(lines.join(' '), /All 8 are here/);
  const code = root.querySelector('a[href="https://github.com/tgy1221/visionforge/tree/main/apps/kopi-app"]');
  assert.match(code.text, /See the app's code on GitHub/);
});

test('email first: no phone numbers or call links; only the example address', () => {
  assert.deepEqual(findPhoneNumbers(html), []);
  assert.doesNotMatch(html, /tel:|sms:|wa\.me|whatsapp\.com/i);
  for (const [, addr] of html.matchAll(/mailto:([^"?]+)/g)) assert.equal(addr, 'hello@example.com');
});

test('site.config lists the page and the app build as unlisted and labelled', () => {
  for (const p of [PAGE, 'demos/app/expo/index.html']) {
    assert.ok(site.unlisted.includes(p), p);
    assert.deepEqual(site.labelled[p], ['made-up business', 'demo app']);
  }
});

// ---- Site wiring ----
test('small-business shows a full-width demo card for the mobile app', () => {
  const demos = parse(read('small-business.html')).querySelector('#demos');
  const articles = demos.querySelectorAll('article');
  assert.equal(articles.length, 6); // café, clinic, shop, WhatsApp, office assistant, mobile app
  const card = articles.find((a) => a.querySelector('a[href="demos/app/"]'));
  assert.ok(card, 'card linking demos/app/');
  assert.match(card.getAttribute('class'), /md:col-span-2/);
  assert.match(card.querySelector('h3').text, /Mobile app/);
  assert.match(card.text, /Matches: Mobile App MVP/);
  assert.doesNotMatch(card.text, /beside/, 'on a narrow screen the two phones are not side by side');
  assert.match(card.text, /The café's staff use the same app to move the order along\./);
  const frame = card.querySelector('iframe');
  assert.equal(frame.getAttribute('title'), 'Preview of the mobile app demo');
  assert.equal(frame.getAttribute('src'), 'demos/app/');
  assert.ok(frame.parentNode.hasAttribute('inert'));
});

test('the café demo links to its app', () => {
  const link = parse(read('demos/cafe/index.html')).querySelector('a[href="../app/"]');
  assert.match(link.text, /Get the Kopi Contoh app \(demo\)/);
});

// ---- Fixes from the whole-branch review ----
test('Start over swaps the phones without adding browser history', () => {
  const js = read('demos/app/page.js');
  assert.match(js, /contentWindow\.location\.replace\(/);
  assert.match(js, /new URL\(path, document\.baseURI\)/, 'resolved against the page, not the phone\'s current screen');
  assert.doesNotMatch(js, /\.src = /);
});

test('the narrow-screen dot means news for that phone, not for other customers', () => {
  const T = new Date(2026, 11, 7, 10, 0).getTime();
  const run = (st, acts) => acts.reduce(reduce, st);
  const s0 = initialState(T);
  const siti = run(s0, [{ type: 'advance', no: 'K-1041', to: 'preparing', at: T }, { type: 'advance', no: 'K-1041', to: 'ready', at: T }]);
  assert.equal(newsFor('customer', s0, siti), false, "Siti's ready note is not news for the visitor");
  assert.equal(newsFor('staff', s0, siti), false);
  const signed = run(s0, [{ type: 'sendCode', email: 'you@example.com' }, { type: 'signIn', code: '2468' }]);
  assert.equal(newsFor('staff', s0, signed), false);
  assert.equal(newsFor('customer', s0, signed), false);
  const placed = run(signed, [{ type: 'addItem', id: 'kopi-o' }, { type: 'placeOrder', pickup: { id: 'x', label: '10:45am' }, at: T }]);
  assert.equal(newsFor('staff', signed, placed), true, 'a new order is news for the café');
  const started = run(placed, [{ type: 'advance', no: 'K-1043', to: 'preparing', at: T }]);
  assert.equal(newsFor('customer', placed, started), true, "a change to the visitor's own order");
  assert.equal(newsFor('customer', s0, run(s0, [{ type: 'stampVisit', at: T }])), true, 'a stamp note');
  assert.equal(newsFor('customer', s0, run(s0, [{ type: 'promo', text: 'Hi', at: T }])), true, 'a promo');
});

test('the demo page states the made-up loyalty rule', () => {
  assert.match(text, /made up/i);
  assert.match(text, /1 stamp for every collected order/);
  assert.match(text, /10 stamps = a free Kopi O or Iced teh tarik/);
});
