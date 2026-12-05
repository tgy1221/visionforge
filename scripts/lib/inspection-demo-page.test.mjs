import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { findPhoneNumbers } from './contact-rules.mjs';
import { splitNoPreference } from './css-motion.mjs';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const PAGE = 'demos/inspection/index.html';
const html = read(PAGE);
const root = parse(html);
const css = root.querySelectorAll('style').map((s) => s.text).join('\n');

test('noindex, and the banner says made-up business, made-up scores and no AI', () => {
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
  const banner = root.querySelector('.demo-banner');
  for (const words of ['made-up business', 'made-up scores', 'no AI runs in this page']) assert.ok(banner.text.includes(words), words);
  assert.equal(banner.querySelector('a')?.getAttribute('href'), '../../index.html#work');
  assert.doesNotMatch(css, /\.demo-banner[^{]*\{[^}]*position:\s*sticky/);
  assert.doesNotMatch(banner.getAttribute('style') ?? '', /sticky/);
});

test('the slider has a label and the spec range', () => {
  assert.ok(root.querySelector('label[for="threshold"]'));
  const slider = root.querySelector('#threshold');
  assert.equal(slider.getAttribute('type'), 'range');
  assert.equal(slider.getAttribute('min'), '0');
  assert.equal(slider.getAttribute('max'), '100');
  assert.equal(slider.getAttribute('step'), '5');
  assert.equal(slider.getAttribute('value'), '50');
});

test('the parts the UI wires up exist', () => {
  for (const id of ['threshold', 'threshold-out', 'with-ai', 'missed', 'cleared', 'announce', 'boards', 'detail',
    'detail-title', 'detail-body', 'detail-close', 'real-project']) assert.ok(root.querySelector(`#${id}`), id);
  assert.equal(root.querySelector('#announce').getAttribute('aria-live'), 'polite');
  assert.equal(root.querySelector('dialog#detail')?.getAttribute('aria-labelledby'), 'detail-title');
  assert.ok(root.querySelector('script[type="module"][src="ui.js"]'));
  assert.ok(root.querySelector('noscript')?.text.includes('needs JavaScript'));
});

test('the static summary shows the default setting', () => {
  assert.equal(root.querySelector('#with-ai').text.trim(), 'With an AI re-check: people check 7');
  assert.equal(root.querySelector('#missed').text.trim(), 'Real defects missed: 0 of 6');
});

test('the real-project section links to the case study and contact', () => {
  const section = root.querySelector('#real-project');
  assert.ok(section.querySelector('a[href="../../index.html#work"]'));
  assert.ok(section.querySelector('a[href="../../index.html#contact"]'));
});

test('nothing the demo must never have', () => {
  assert.deepEqual(findPhoneNumbers(html), []);
  for (const bad of ['mailto:', '+15%', 'Penang', '<img', 'fonts.googleapis']) assert.ok(!html.includes(bad), bad);
  for (const el of root.querySelectorAll('[src]')) assert.ok(!el.getAttribute('src').includes('http'), el.getAttribute('src'));
});

test('motion only under prefers-reduced-motion: no-preference', () => {
  assert.doesNotMatch(splitNoPreference(css).outside, /transition|animation|scroll-behavior:\s*smooth/);
});

test('site.config lists the page as unlisted and labelled', () => {
  assert.ok(site.unlisted.includes(PAGE));
  assert.deepEqual(site.labelled[PAGE], ['made-up business', 'made-up scores']);
});
