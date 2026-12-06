import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { contrastRatio } from './contrast.mjs';

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const page = (p) => parse(src(p));

test('café: one main landmark holds every content section; header and footer stay outside', () => {
  const root = page('demos/cafe/index.html');
  assert.equal(root.querySelectorAll('main').length, 1);
  for (const s of root.querySelectorAll('section')) assert.ok(s.closest('main'), `section #${s.id} is outside main`);
  assert.ok(!root.querySelector('header').closest('main'));
  assert.ok(!root.querySelector('footer').closest('main'));
});

test('WhatsApp demo: the owner transcript has a role so its label counts, and is not a second live announcer', () => {
  const log = page('demos/whatsapp/index.html').querySelector('#d-log');
  assert.equal(log.getAttribute('role'), 'log');
  assert.equal(log.getAttribute('aria-live'), 'off');
});

test('clinic chat: one polite live region, labelled input, named buttons and groups', () => {
  const root = page('demos/clinic/index.html');
  assert.equal(root.querySelectorAll('[aria-live]').length, 1);
  assert.equal(root.querySelector('#chat-log').getAttribute('aria-live'), 'polite');
  assert.ok(root.querySelector('label[for="chat-input"]'));
  for (const b of root.querySelectorAll('.chat button')) assert.ok(b.text.trim() || b.getAttribute('aria-label'), 'unnamed button');
  const quick = root.querySelector('.quick');
  assert.equal(quick.getAttribute('role'), 'group');
  assert.ok(quick.getAttribute('aria-label'));
});

test('clinic chat: quick-reply text is at least 4.5:1 on its background', () => {
  const html = src('demos/clinic/index.html');
  const teal = html.match(/--teal:\s*(#[0-9a-f]{6})/i)[1];
  const white = html.match(/--white:\s*(#[0-9a-f]{6})/i)[1];
  assert.match(html, /\.quick button\s*\{[^}]*background: var\(--white\)[^}]*color: var\(--teal\)/);
  assert.ok(contrastRatio(teal, white) >= 4.5);
});

test('clinic chat only moves focus after the visitor opens it', () => {
  const js = src('demos/clinic/chat.js');
  assert.equal((js.match(/\.focus\(\)/g) || []).length, 1);
  assert.match(js, /toggle\?\.addEventListener\('click'[\s\S]*input\.focus\(\)/);
});

test('clinic team avatars show the initials of the first names beside them', () => {
  const people = page('demos/clinic/index.html').querySelectorAll('.person');
  assert.ok(people.length >= 3);
  for (const p of people) {
    const name = p.querySelector('b').text.replace(/^Dr\.?\s+/, '').split(/\s+/);
    assert.equal(p.querySelector('.avatar').text.trim(), name.map((w) => w[0]).join(''));
  }
});
