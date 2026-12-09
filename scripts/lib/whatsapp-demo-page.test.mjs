import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { findPhoneNumbers } from './contact-rules.mjs';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const PAGE = 'demos/whatsapp/index.html';
const html = read(PAGE);
const root = parse(html);
const text = root.querySelector('body').text.replace(/\s+/g, ' ');

test('the demo page is noindex and says it is made up and scripted', () => {
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
  assert.match(root.querySelector('.demo-banner').text, /made-up business/);
  assert.match(text, /scripted demo/);
});
test('no phone numbers or call links on the page', () => assert.deepEqual(findPhoneNumbers(html), []));
test('the chat log is a live region and the message box has a label', () => {
  const log = root.querySelector('#log');
  assert.equal(log.getAttribute('role'), 'log');
  assert.ok(log.getAttribute('aria-live'));
  assert.ok(root.querySelector('label[for="msg"]'));
  assert.ok(root.querySelector('label[for="reply-msg"]'));
});
test('three businesses to switch between, each a deep-link target', () => {
  const buttons = root.querySelectorAll('#biz-switch button[data-biz]');
  assert.deepEqual(buttons.map((b) => b.getAttribute('data-biz')), ['cafe', 'clinic', 'workshop']);
  for (const b of buttons) assert.equal(b.getAttribute('id'), b.getAttribute('data-biz'));
});
test('the page has the parts the UI wires up', () => {
  for (const id of ['customer', 'owner', 'facts', 'choices', 'send', 'restart', 'inbox', 'detail', 'takeover', 'handback', 'reply', 'today', 'view-switch', 'owner-dot']) {
    assert.ok(root.querySelector(`#${id}`), id);
  }
});
test('site.config lists the page as unlisted and labelled', () => {
  assert.ok(site.unlisted.includes(PAGE));
  assert.deepEqual(site.labelled[PAGE], ['made-up business', 'scripted demo']);
});
test('the demo scripts stay in the browser: local imports only, no network or storage', () => {
  const dir = new URL('../../demos/whatsapp/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|WebSocket/, f);
    for (const [, from] of src.matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\/[a-z]+\.js$/, `${f} imports ${from}`);
  }
});

// ---- Site wiring ----
test('small-business shows a fourth demo card for the WhatsApp assistant', () => {
  const demos = parse(read('small-business.html')).querySelector('#demos');
  const card = demos.querySelectorAll('article').find((a) => a.querySelector('a[href="demos/whatsapp/"]'));
  assert.ok(card, 'card linking demos/whatsapp/');
  assert.match(card.text, /Matches: WhatsApp AI Assistant/);
  assert.equal(card.querySelector('iframe')?.getAttribute('title'), 'Preview of the WhatsApp assistant demo');
  assert.equal(demos.querySelectorAll('article').length, 6);
});
test('the demo cards sit two by two; only the mobile app and the office assistant span the row', () => {
  const grid = parse(read('small-business.html')).querySelector('#demos .hairline-grid');
  const cls = grid.getAttribute('class');
  assert.match(cls, /md:grid-cols-2/);
  assert.doesNotMatch(cls, /xl:grid-cols-3/);
  for (const a of grid.querySelectorAll('article')) {
    if (a.querySelector('a[href="demos/app/"], a[href="demos/office-ai/"]')) continue;
    assert.doesNotMatch(a.getAttribute('class'), /col-span/);
  }
});
test('the café and the clinic link to their WhatsApp versions', () => {
  assert.ok(parse(read('demos/cafe/index.html')).querySelector('a[href="../whatsapp/#cafe"]'));
  assert.ok(parse(read('demos/clinic/index.html')).querySelector('a[href="../whatsapp/#clinic"]'));
});
