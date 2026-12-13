// The try-it demo page: honest labels, an accessible chat, a next step that never carries the owner's text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { findPhoneNumbers } from './contact-rules.mjs';
import { splitNoPreference } from './css-motion.mjs';
import { site } from '../../site.config.mjs';
import { mailHref } from '../../demos/try/mail.js';
import { textToAsk, nextKept } from '../../demos/try/state.js';
import { EXAMPLES } from '../../demos/try/examples.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const PAGE = 'demos/try/index.html';
const SCRIPTS = ['engine.js', 'words.js', 'examples.js', 'mail.js', 'state.js', 'ui.js'];
const LABELS = ['word matching, no AI on this page', 'nothing leaves your browser', 'made-up businesses'];
const html = read(PAGE);
const root = parse(html);
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const text = squash(root.querySelector('body').text);
const css = root.querySelectorAll('style').map((s) => s.text).join('\n');
const js = () => SCRIPTS.map((f) => read(`demos/try/${f}`)).join('\n');
const sb = parse(read('small-business.html'));
const href = (a) => a.getAttribute('href').replace(/&amp;/g, '&');
const address = (h) => h.slice('mailto:'.length).split('?')[0];

test('noindex, banner, labels, unlisted', () => {
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
  const banner = root.querySelector('.demo-banner');
  assert.ok(squash(banner.text).includes('Try it with your own text · word matching, no AI on this page · nothing leaves your browser'));
  assert.ok(squash(banner.text).includes('Back to Vision Forge →'));
  for (const l of LABELS) assert.ok(text.includes(l), l);
  assert.ok(site.unlisted.includes(PAGE));
  assert.deepEqual(site.labelled[PAGE], LABELS);
});

test('one live region; labelled controls; named groups', () => {
  assert.equal(root.querySelectorAll('[aria-live]').length, 1);
  const log = root.querySelector('#log');
  assert.equal(log.getAttribute('role'), 'log');
  assert.equal(log.getAttribute('aria-live'), 'polite');
  assert.ok(root.querySelector('label[for="text"]'));
  assert.ok(root.querySelector('label[for="q"]'));
  assert.equal(root.querySelector('#q').getAttribute('maxlength'), '200');
  for (const id of ['examples', 'chips']) {
    assert.equal(root.querySelector(`#${id}`).getAttribute('role'), 'group', id);
    assert.ok(root.querySelector(`#${id}`).getAttribute('aria-label'), id);
  }
  assert.equal(root.querySelector('#info-h').getAttribute('tabindex'), '-1');
  for (const id of ['info', 'edit', 'text', 'count', 'use', 'clear', 'read', 'read-box', 'read-lines', 'edit-again', 'chat', 'ask', 'next', 'mail', 'book']) {
    assert.ok(root.querySelector(`#${id}`), id);
  }
  assert.ok(root.querySelector('#read').hasAttribute('hidden'), 'the read view starts hidden');
});

test('package lines and conditions match small-business', () => {
  const list = Object.fromEntries(sb.querySelectorAll('[data-price-list] div').map((d) => [squash(d.querySelector('dt').text), squash(d.querySelector('dd').text)]));
  const lines = root.querySelectorAll('[data-package]');
  assert.deepEqual(lines.map((l) => squash(l.querySelector('.pkg-name').text)), ['AI Chatbot Widget', 'WhatsApp AI Assistant']);
  for (const l of lines) assert.equal(squash(l.querySelector('.pkg-price').text), list[squash(l.querySelector('.pkg-name').text)]);
  const next = squash(root.querySelector('#next').text);
  assert.ok(next.includes('Introductory pricing · first 3 clients only'));
  assert.ok(squash(sb.text).includes('Introductory pricing · first 3 clients only'));
  assert.ok(next.includes('After 30 days: care plan RM 300 a month, optional.'));
  const care = squash(sb.querySelector('[data-care-plan]').text);
  assert.match(care, /RM 300 a month For a WhatsApp assistant, chatbot/);
  assert.equal(root.querySelectorAll('[data-tier1]').length, 0, 'no package cards on this page');
});

test('the next step says the real assistant keeps the same rules, and why that beats a general chatbot or an auto-reply', () => {
  const rules = root.querySelector('#next [data-same-rules]');
  const why = root.querySelector('#next [data-why-rules]');
  assert.ok(rules && why, 'two short lines in the next-step box');
  // Hedged like the second line: the real assistant runs an AI model, so it is set up to do this, not promised to.
  assert.equal(squash(rules.text), 'Same rules as this page: it is set up to answer only from your own information, and to pass medical, allergy and refund questions to you.');
  assert.doesNotMatch(squash(rules.text), /\bit answers only\b/);
  assert.equal(squash(why.text), 'Unlike a general chatbot, it is told not to make up a price or a promise; unlike a fixed auto-reply, it answers the question asked.');
  // Short, and no promise that the AI is never wrong.
  for (const p of [rules, why]) assert.ok(squash(p.text).split(' ').length <= 26, squash(p.text));
  assert.doesNotMatch(squash(root.querySelector('#next').text), /\b(never wrong|always right|guarantee\w*|100%)\b/i);
});

test('the real email only in the next-step mailto; the call link is the site one', () => {
  const real = address(href(sb.querySelector('a[href^="mailto:"]')));
  const mail = root.querySelector('#mail');
  assert.equal(address(href(mail)), real);
  assert.equal(html.split(real).length - 1, 1, 'the address appears once, in #mail');
  assert.equal(decodeURIComponent(href(mail).split('?subject=')[1].split('&')[0]), 'Enquiry: chatbot for my business (tried it on the site)');
  assert.equal(root.querySelector('#book').getAttribute('href'), sb.querySelector('a[href^="https://cal.com/"]').getAttribute('href'));
  assert.equal(root.querySelector('#book').getAttribute('rel'), 'noopener noreferrer');
  assert.doesNotMatch(html, /hello@example\.com/);
});

test('mailHref: the questions asked, never the text', () => {
  const base = href(root.querySelector('#mail'));
  assert.equal(mailHref(base, []), base, 'the markup holds the no-questions email');
  const body = (h) => decodeURIComponent(h.split('&body=')[1]);
  const seven = ['q1', 'q2', 'q3', 'q2', 'q4', 'q5', 'q6', 'q7'];
  const listed = body(mailHref(base, seven)).split('\r\n').filter((l) => l.startsWith('- '));
  assert.deepEqual(listed, ['- q3', '- q2', '- q4', '- q5', '- q6', '- q7'].slice(-5));
  const long = body(mailHref(base, ['x'.repeat(300)])).split('\r\n').find((l) => l.startsWith('- '));
  assert.equal(long.length, 2 + 100);
  const b = body(mailHref(base, ['how much is kopi o']));
  assert.ok(b.includes('Questions I tried on your site:\r\n- how much is kopi o\r\n'));
  assert.ok(b.includes('I can send my menu or price list.'));
  assert.ok(mailHref(base, ['a']).includes('%0D%0A'));
  assert.ok(mailHref(base, ['a']).startsWith(base.split('&body=')[0]));
  assert.doesNotMatch(read('demos/try/mail.js'), /\bimport\b/, 'mail.js cannot reach the text');
});

test('scripts stay in the browser', () => {
  for (const f of SCRIPTS) {
    const src = read(`demos/try/${f}`);
    assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|WebSocket|sessionStorage|navigator\.sendBeacon/, f);
    if (f !== 'ui.js') assert.doesNotMatch(src, /localStorage/, f);
    for (const [, from] of src.matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\/[a-z]+\.js$/, `${f}: ${from}`);
  }
  const ui = read('demos/try/ui.js');
  assert.match(ui, /const KEY = 'vf-try-text';/);
  const uses = ui.split('\n').filter((l) => l.includes('localStorage'));
  assert.ok(uses.length >= 3, 'get, set and remove');
  for (const l of uses) {
    assert.match(l, /try \{/, `not wrapped: ${l.trim()}`);
    assert.match(l, /localStorage\.(getItem|setItem|removeItem)\(KEY/, l.trim());
  }
  assert.doesNotMatch(ui, /location\.(hash|search)\s*=|history\.(push|replace)State/, 'the text is never put in the address bar');
});

test('log append-only; pending reply flushed; reduced motion', () => {
  const ui = read('demos/try/ui.js');
  assert.doesNotMatch(ui, /log[^;\n]*\.(innerHTML|textContent)\s*=|replaceChildren/);
  assert.match(ui, /clearTimeout\(/);
  assert.match(ui, /prefers-reduced-motion/);
});

test('long text and Show where on a phone', () => {
  assert.match(css, /#read-box\s*\{[^}]*max-height:/);
  assert.match(css, /#read-box\s*\{[^}]*overflow-y:\s*auto/);
  const margin = Number(css.match(/#info\s*\{[^}]*scroll-margin-top:\s*(\d+)px/)?.[1]);
  assert.ok(margin >= 96, `scroll-margin-top ${margin}px is under the banner on a 320 px phone`);
  const ui = read('demos/try/ui.js');
  assert.match(ui, /matchMedia\('\(max-width: 959px\)'\)/);
  assert.match(ui, /function revealLine\(box, li\)/);
  assert.match(ui, /preventScroll: true/);
});

test('motion only without reduced motion; no phone numbers; no model or computer names', () => {
  assert.doesNotMatch(splitNoPreference(css).outside, /transition|animation|scroll-behavior:\s*smooth/);
  assert.deepEqual(findPhoneNumbers(html), []);
  assert.doesNotMatch(text + js(), /\b(GPT|Claude|Gemini|Llama|Mistral|Mac ?mini|MacBook|iMac|NVIDIA|RTX)\b/i);
});

test('linked from home, small-business and clinics, outside package cards', () => {
  const home = parse(read('index.html'));
  const homeLink = home.querySelector('[data-try-link] a[href="demos/try/"]');
  assert.ok(homeLink, 'home link');
  assert.ok(!homeLink.closest('[data-something-else]') && !homeLink.closest('article'), 'home link sits on its own');
  assert.equal(squash(homeLink.text), 'Try a chatbot on your own menu or price list ↗');
  for (const p of ['small-business.html', 'clinics.html']) {
    const link = parse(read(p)).querySelector('#demos [data-try-strip] a[href="demos/try/"]');
    assert.ok(link, p);
    assert.ok(!link.closest('[data-tier1]'), `${p}: not in a package card`);
  }
  for (const p of ['index.html', 'small-business.html', 'clinics.html']) {
    for (const a of parse(read(p)).querySelectorAll('a[href="demos/try/"]')) {
      assert.equal(a.getAttribute('target'), '_blank', p);
      assert.equal(a.getAttribute('rel'), 'noopener noreferrer', p);
      assert.match(a.getAttribute('aria-label') ?? '', /\(opens in a new tab\)$/, p);
    }
  }
});

test('asking while editing uses the text in the box, not the last text used', () => {
  const cafe = EXAMPLES[0].text;
  assert.equal(textToAsk({ editing: true, box: 'Kopi O RM 2.80', current: cafe }), 'Kopi O RM 2.80');
  assert.equal(textToAsk({ editing: true, box: 'Kopi O RM 2.80', current: '' }), 'Kopi O RM 2.80');
  assert.equal(textToAsk({ editing: false, box: 'Kopi O RM 2.80', current: cafe }), cafe);
  assert.equal(textToAsk({ editing: true, box: cafe, current: cafe }), cafe);
});

test('an example never replaces the owner\'s own kept text', () => {
  assert.equal(nextKept('Kedai Contoh\nOpen 9am', EXAMPLES[1].text, true), 'Kedai Contoh\nOpen 9am');
  assert.equal(nextKept('Kedai Contoh\nOpen 9am', 'Kedai Contoh\nOpen 10am', false), 'Kedai Contoh\nOpen 10am');
  assert.equal(nextKept('Kedai Contoh\nOpen 9am', '', false), '');
  assert.equal(nextKept('', EXAMPLES[0].text, true), '');
});

test('the read view can be reached and scrolled by keyboard', () => {
  const box = root.querySelector('#read-box');
  assert.equal(box.getAttribute('tabindex'), '0');
  assert.ok(box.getAttribute('aria-label')?.startsWith('Your information'));
  assert.match(read('demos/try/ui.js'), /\$\('read-box'\)\.focus\(/, 'focus moves to the text after "Use this text"');
});
