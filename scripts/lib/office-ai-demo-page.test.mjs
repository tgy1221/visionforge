// The office assistant demo page: honest labels, accessible chat, scripts that stay in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { findPhoneNumbers } from './contact-rules.mjs';
import { splitNoPreference } from './css-motion.mjs';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const PAGE = 'demos/office-ai/index.html';
const SCRIPTS = ['engine.js', 'files.js', 'ui.js', 'invoice.js'];
const html = read(PAGE);
const root = parse(html);
const text = root.querySelector('body').text.replace(/\s+/g, ' ');
const css = root.querySelectorAll('style').map((s) => s.text).join('\n');
const js = () => SCRIPTS.map((f) => read(`demos/office-ai/${f}`)).join('\n');

test('noindex, banner and labels', () => {
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
  assert.ok(root.querySelector('.demo-banner').text.replace(/\s+/g, ' ')
    .includes('Made-up business · scripted demo. No AI runs on this page, and nothing you type leaves your browser.'));
  for (const l of ['made-up business', 'scripted demo']) assert.ok(text.includes(l), l);
  assert.ok(site.unlisted.includes(PAGE));
  assert.deepEqual(site.labelled[PAGE], ['made-up business', 'scripted demo', 'No AI runs on this page']);
});

test('honest status and note; never "offline"', () => {
  assert.equal(root.querySelector('#status').text.trim(), "In the real setup: runs on the clinic's computer");
  assert.ok(text.includes('In the real setup the assistant runs on a computer in the clinic. It can be wrong: staff check before sending.'));
  assert.doesNotMatch(html + js(), /offline/i);
});

test('no model or computer brand, no phone numbers', () => {
  assert.doesNotMatch(text + js(), /\b(GPT|Claude|Gemini|Llama|Mistral|Mac ?mini|MacBook|iMac|NVIDIA|RTX)\b/i);
  assert.deepEqual(findPhoneNumbers(html), []);
});

test('one live region: the chat log; labelled input; named chip group', () => {
  assert.equal(root.querySelectorAll('[aria-live]').length, 1);
  const log = root.querySelector('#log');
  assert.equal(log.getAttribute('role'), 'log');
  assert.equal(log.getAttribute('aria-live'), 'polite');
  assert.ok(root.querySelector('label[for="q"]'));
  assert.equal(root.querySelector('#q').getAttribute('maxlength'), '200');
  assert.equal(root.querySelector('#chips').getAttribute('role'), 'group');
  assert.ok(root.querySelector('#chips').getAttribute('aria-label'));
  for (const id of ['files-tabs', 'files-count', 'viewer', 'viewer-h', 'viewer-body', 'ask', 'status']) assert.ok(root.querySelector(`#${id}`), id);
  assert.equal(root.querySelector('#viewer-h').getAttribute('tabindex'), '-1');
});

test('motion only without reduced motion', () => {
  assert.doesNotMatch(splitNoPreference(css).outside, /transition|animation|scroll-behavior:\s*smooth/);
});

test('scripts stay in the browser; imports are local or the clinic data', () => {
  for (const f of SCRIPTS) {
    const src = read(`demos/office-ai/${f}`);
    assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|WebSocket/, f);
    for (const [, from] of src.matchAll(/from '([^']+)'/g)) assert.match(from, /^(\.\/[a-z]+\.js|\.\.\/whatsapp\/businesses\.js)$/, `${f}: ${from}`);
  }
});

test('the log is only appended to, and a pending reply is flushed, not dropped (Review Focus 1)', () => {
  const ui = read('demos/office-ai/ui.js');
  assert.doesNotMatch(ui, /log[^;\n]*\.(innerHTML|textContent)\s*=|replaceChildren/);
  assert.match(ui, /clearTimeout\(/);
  assert.match(ui, /prefers-reduced-motion/);
});

test('tables and the invoice never push the page sideways (Review Focus 5)', () => {
  assert.match(css, /overflow-x:\s*auto/);
  assert.match(css, /max-width:\s*100%/);
});

test('on a phone, Show where brings the file to the top, below the sticky banner', () => {
  const ui = read('demos/office-ai/ui.js');
  assert.match(ui, /matchMedia\('\(max-width: 959px\)'\)/);
  assert.match(ui, /block: narrow \? 'start' : 'nearest'/);
  const margin = Number(css.match(/#viewer\s*\{[^}]*scroll-margin-top:\s*(\d+)px/)?.[1]);
  assert.ok(margin >= 96, `scroll-margin-top ${margin}px is under the banner on a 320 px phone`);
});
