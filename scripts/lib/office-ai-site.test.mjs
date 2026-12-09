// The Private Office AI package on the site: the owning card on small-business, its copy on clinics, the care-plan
// line and the demo cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { tierOnePackages } from './contact-rules.mjs';
import { SHOW } from '../../demos/office-ai/files.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const t = (n) => n.text.replace(/\s+/g, ' ').trim();
const sb = read('small-business.html');
const root = parse(sb);
const card = root.querySelectorAll('article[data-tier1]').find((a) => a.querySelector('h3')?.text.trim() === 'Private Office AI');

test('the card: price, line, delivery, small print, links', () => {
  assert.ok(card, 'no Private Office AI card');
  assert.equal(card.querySelector('.headline').text.trim(), 'RM 2,500');
  for (const s of [
    'An AI assistant on a computer in your office. It answers your staff from your own files.', '7–10 days delivery',
    'After 30 days: care plan RM 300 a month, optional.', 'It can be wrong: staff check before sending.',
  ]) assert.ok(t(card).includes(s), s);
  const demo = card.querySelector('a[href="demos/office-ai/"]');
  assert.equal(demo.getAttribute('target'), '_blank');
  assert.match(demo.getAttribute('rel'), /noreferrer/);
  assert.ok(card.querySelectorAll('a[href^="mailto:"]')
    .some((a) => new URL(a.getAttribute('href')).searchParams.get('subject') === 'Enquiry: Private Office AI'));
});

test('the card sits just before Growth Kit', () => {
  assert.deepEqual(tierOnePackages(sb).map((p) => p.name).slice(-2), ['Private Office AI', 'Growth Kit']);
});

test('no weekly check, remote fixes, platform promises or brands for office AI', () => {
  const office = t(root.querySelector('[data-care-office-ai]'));
  // The spec's model: a monthly check and updates with the office's OK, by screen share or a visit when needed. No "fix".
  assert.equal(office, 'Office AI: RM 300 a month. Each month we check it and install updates with your OK, in a screen share you start, or on a visit when needed. We keep no access to your computer in between.');
  for (const s of [t(card), office]) assert.doesNotMatch(s, /weekly|remote|WhatsApp, Meta|GPT|Claude|Gemini|Llama|Mac ?mini|MacBook|NVIDIA/i);
  const lis = root.querySelector('[data-care-plan]').querySelectorAll('li').map(t);
  for (const re of [/weekly check/, /WhatsApp, Meta or browsers/]) assert.match(lis.find((l) => re.test(l)), /\(not for office AI\)$/);
});

test('structured data offers it at the card price', () => {
  const graph = root.querySelectorAll('script[type="application/ld+json"]').flatMap((s) => JSON.parse(s.text)['@graph'] ?? []);
  assert.equal(graph.find((g) => g.name === 'Private Office AI')?.offers.price, 2500);
});

test('a demo card for the office assistant; the clinic demo card claims no prices', () => {
  const demos = root.querySelector('#demos');
  const a = demos.querySelectorAll('article').find((x) => x.querySelector('a[href="demos/office-ai/"]'));
  assert.ok(a, 'no office assistant demo card');
  assert.match(t(a), /Matches: Private Office AI/);
  assert.equal(a.querySelector('iframe').getAttribute('title'), 'Preview of the office assistant demo');
  assert.ok(a.querySelector('iframe').parentNode.hasAttribute('inert'));
  assert.doesNotMatch(t(demos), /clear prices/);
});

// ---- Task 5: the clinics page and the clinic demo ----
test('clinics carries an exact copy of the card and a demo card', () => {
  const c = parse(read('clinics.html'));
  const copy = c.querySelectorAll('article[data-tier1]').find((a) => a.querySelector('h3')?.text.trim() === 'Private Office AI');
  assert.ok(copy, 'no copy on clinics.html');
  assert.equal(t(copy), t(card));
  assert.equal(copy.toString(), card.toString());
  const demo = c.querySelector('#demos').querySelectorAll('article').find((x) => x.querySelector('a[href="demos/office-ai/"]'));
  assert.ok(demo, 'no office assistant demo card on clinics.html');
  assert.equal(demo.querySelector('iframe').getAttribute('title'), 'Preview of the office assistant demo');
  assert.doesNotMatch(t(c.querySelector('#demos')), /in both/);
});

test('the clinic demo links to the office assistant and still shows no prices', () => {
  const clinic = parse(read('demos/clinic/index.html'));
  assert.ok(clinic.querySelector('a[href="../office-ai/"]'));
  assert.doesNotMatch(clinic.querySelector('body').text, /RM\s?\d/);
});

// Each waiting claim has one switch (files.js SHOW). Turning it off must not leave page copy promising it.
export function copyAgainstSwitches(show, read) {
  const texts = [
    ['demos/office-ai/index.html', parse(read('demos/office-ai/index.html'))],
    ['small-business.html', parse(read('small-business.html'))],
    ['clinics.html', parse(read('clinics.html'))],
  ].flatMap(([file, r]) => r.querySelectorAll('p').map(t).filter((s) => s.includes('"Show where"')).map((s) => [file, s]));
  const problems = [];
  for (const [file, s] of texts) {
    if (!show.invoice && /invoice/i.test(s)) problems.push(`${file}: mentions the invoice`);
    if (!show.bm && /Bahasa|\bBM\b/.test(s)) problems.push(`${file}: mentions Bahasa Malaysia`);
  }
  return { count: texts.length, problems };
}

test('the demo copy promises only what the switches show', () => {
  const { count, problems } = copyAgainstSwitches(SHOW, read);
  assert.equal(count, 3, 'the demo lede and the two demo cards');
  assert.deepEqual(problems, []);
});
