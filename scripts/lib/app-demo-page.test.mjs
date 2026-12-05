// The mobile app demo page (demos/app/) and the links to it from the rest of the site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { findPhoneNumbers } from './contact-rules.mjs';
import { site } from '../../site.config.mjs';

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
});

test('page.js makes a room, sets both sides and stays in the browser', () => {
  const js = read('demos/app/page.js');
  assert.match(js, /crypto\.getRandomValues/);
  assert.match(js, /expo\/\?side=customer&room=/);
  assert.match(js, /expo\/\?side=staff&room=/);
  assert.match(js, /BroadcastChannel\(`kopi-\$\{room\}`\)/);
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|WebSocket|import /);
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
test('small-business shows a fifth, full-width demo card for the mobile app', () => {
  const demos = parse(read('small-business.html')).querySelector('#demos');
  const articles = demos.querySelectorAll('article');
  assert.equal(articles.length, 5);
  const card = articles.find((a) => a.querySelector('a[href="demos/app/"]'));
  assert.ok(card, 'card linking demos/app/');
  assert.match(card.getAttribute('class'), /md:col-span-2/);
  assert.match(card.querySelector('h3').text, /Mobile app/);
  assert.match(card.text, /Matches: Mobile App MVP/);
  const frame = card.querySelector('iframe');
  assert.equal(frame.getAttribute('title'), 'Preview of the mobile app demo');
  assert.equal(frame.getAttribute('src'), 'demos/app/');
  assert.ok(frame.parentNode.hasAttribute('inert'));
});

test('the café demo links to its app', () => {
  const link = parse(read('demos/cafe/index.html')).querySelector('a[href="../app/"]');
  assert.match(link.text, /Get the Kopi Contoh app \(demo\)/);
});
