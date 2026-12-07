// The home page is split into one page per kind of customer. These tests pin the pages that took the content.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { site } from '../../site.config.mjs';
import { MAIN_PAGES, BLOG_PAGES } from './site-pages.mjs';
import { tierOnePackages, adsPackages } from './contact-rules.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const page = (p) => parse(read(p));
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const text = (el) => squash(el.text);
const bodyText = (p) => text(page(p).querySelector('body'));

test('about: carries the research, credentials and process that leave the home page', () => {
  const root = page('about.html');
  const h2s = root.querySelectorAll('h2').map(text);
  assert.ok(h2s.includes('Research and industry projects.'), 'research h2');
  assert.ok(root.querySelector('#work'), 'id work');
  assert.ok(root.querySelector('#process'), 'id process');
  assert.equal(root.querySelectorAll('.hairline-grid.grid-cols-2.border-y-0 .headline').length, 4, 'credentials stats');
  const body = bodyText('about.html');
  assert.ok(body.includes('182,122 points'));
  assert.ok(body.includes('Research-grade'));
  assert.ok(body.includes('Why is this priced lower than other agencies?'));
  assert.doesNotMatch(body, /3–5×/);
  assert.doesNotMatch(read('about.html'), /3–5×|Claude Code/);
  assert.ok(body.includes('Second, we build with AI tools, and a person designs, checks and tests everything before you see it.'));
  assert.ok(root.querySelector('a[href="factories.html"]'), 'the AOI card links to factories.html');
});

// Literal copies of the home page's Tier 2 cards as they are today (the home page loses them later).
const TIER2 = [
  ['Vision System Audit', 'RM 8k–18k'],
  ['Defect Classification Improvement', 'RM 40k–120k'],
  ['Custom Vision Pipeline', 'RM 60k–150k'],
  ['Research Prototype', 'RM 25k–80k'],
];

test('factories: leads with the audit and keeps the AOI case', () => {
  const root = page('factories.html');
  assert.match(text(root.querySelector('h1')), /AOI false calls/);
  const cards = root.querySelectorAll('article').filter((a) => a.querySelector('h4') && a.querySelector('.headline') && /^RM /.test(text(a.querySelector('.headline'))));
  assert.deepEqual(cards.map((a) => [text(a.querySelector('h4')), text(a.querySelector('.headline'))]).sort(), [...TIER2].sort());
  const body = bodyText('factories.html');
  for (const s of ["Founder's earlier work", 'Before Vision Forge', "(founder's earlier work)", 'Our founder has shipped to live inspection lines.']) {
    assert.ok(body.includes(s), s);
  }
  const nda = 'Our founder has worked under semiconductor confidentiality requirements before.';
  assert.equal(read('factories.html').split(nda).length - 1, 2, 'NDA sentence: FAQPage JSON-LD + visible answer');
  assert.ok(root.querySelector('#audit'), 'id audit');
});

test('factories: structured data has one Service per Tier 2 card, with the card price', () => {
  const root = page('factories.html');
  const services = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === 'object') {
      if (n['@type'] === 'Service' && n.offers) services.push(n);
      Object.values(n).forEach(walk);
    }
  };
  for (const s of root.querySelectorAll('script[type="application/ld+json"]')) walk(JSON.parse(s.text));
  assert.equal(services.length, 4);
  for (const [name] of TIER2) assert.ok(services.some((s) => s.name.startsWith(name)), name);
});

test('factories: two inspection-demo links, none in the case study', () => {
  const root = page('factories.html');
  const links = root.querySelectorAll('a[href="demos/inspection/"]');
  assert.equal(links.length, 2);
  for (const a of links) {
    assert.equal(text(a), 'Try the inspection demo →');
    assert.equal(a.getAttribute('target'), '_blank');
    assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
  }
  const firstSection = root.querySelector('main section');
  assert.ok(links.some((a) => firstSection.querySelectorAll('a').includes(a)), 'one in the first section');
  const dci = root.querySelectorAll('article').find((a) => a.querySelector('h4') && text(a.querySelector('h4')) === 'Defect Classification Improvement');
  assert.ok(dci.querySelector('a[href="demos/inspection/"]'), 'one in the Defect Classification Improvement card');
  const caseStudy = root.querySelectorAll('article').find((a) => text(a).includes("Founder's earlier work"));
  assert.ok(!caseStudy.querySelector('a[href="demos/inspection/"]'), 'none in the case study');
});

test('diy box: same three headings on every door page', () => {
  for (const p of ['factories.html', 'small-business.html', 'clinics.html', 'sellers.html']) {
    const boxes = page(p).querySelectorAll('[data-diy]');
    assert.equal(boxes.length, 1, `${p}: one box`);
    const box = boxes[0];
    assert.equal(box.getAttribute('id'), 'diy');
    assert.equal(text(box.querySelector('h2')), 'Do it yourself, or us?');
    assert.deepEqual(box.querySelectorAll('h3').map(text), ['You can do this yourself', 'Where it usually stops', 'What we do']);
    assert.doesNotMatch(text(box), /without us|slop|can't do (it|this) yourself/i, p);
  }
});

test('site pages: every main page is published, in the sitemap and has a footer Privacy link', () => {
  for (const p of [...MAIN_PAGES, ...BLOG_PAGES]) {
    const top = p.split('/')[0];
    assert.ok(site.publish.includes(p) || site.publish.includes(top), `${p} is published`);
    assert.ok(site.sitemap.some(([s]) => s === p || (s === 'blog/*.html' && p.startsWith('blog/'))), `${p} is in the sitemap`);
    const href = p.startsWith('blog/') ? '../privacy.html' : 'privacy.html';
    if (p === 'privacy.html') continue;
    const a = page(p).querySelector(`footer a[href="${href}"]`);
    assert.ok(a && text(a) === 'Privacy', `${p}: footer Privacy link`);
  }
});

test('new pages: skip link first, main landmark, one h1', () => {
  for (const p of ['about.html', 'factories.html', 'clinics.html', 'sellers.html']) {
    const root = page(p);
    const first = root.querySelector('body a');
    assert.equal(first.getAttribute('href'), '#main', p);
    assert.ok(root.querySelector('main#main'), p);
    assert.equal(root.querySelectorAll('h1').length, 1, p);
  }
});

const cardsOf = (p, fn) => fn(read(p));
const priceOf = (p, fn, name) => {
  const c = cardsOf(p, fn).find((x) => x.name === name);
  assert.ok(c, `${p} has ${name}`);
  return c.price;
};

test('clinics: WhatsApp first, never a diagnosis', () => {
  const root = page('clinics.html');
  assert.equal(text(root.querySelector('h1')), 'Never miss a booking message, even at lunch.');
  const names = ['WhatsApp AI Assistant', 'Business Website', 'AI Chatbot Widget', 'Google Listing Starter'];
  const cards = cardsOf('clinics.html', tierOnePackages);
  assert.deepEqual(cards.map((c) => c.name), names);
  for (const c of cards) assert.equal(c.price, priceOf('small-business.html', tierOnePackages, c.name), c.name);
  const body = bodyText('clinics.html');
  assert.match(body, /never diagnoses/i);
  assert.ok(body.includes('Medicine Advertisements Board'));
  assert.ok(body.includes('Malaysian Dental Council'));
  assert.ok(body.includes('After the 30-day support: care plan, RM 150 or RM 300 a month.'));
  assert.ok(root.querySelector('a[href="privacy.html"]'));
  assert.ok(root.querySelector('a[href="demos/clinic/"]'));
  assert.ok(root.querySelector('a[href="demos/whatsapp/"]'));
});

test('sellers: ads first, real product', () => {
  const root = page('sellers.html');
  assert.equal(text(root.querySelector('h1')), 'Ads that show your real product.');
  const ads = cardsOf('sellers.html', adsPackages);
  assert.deepEqual(ads.map((c) => c.name), ['Single ad', 'Festive ad', 'Brand character', 'Monthly series']);
  for (const c of ads) assert.equal(c.price, priceOf('ai-ads.html', adsPackages, c.name), c.name);
  const t1 = cardsOf('sellers.html', tierOnePackages);
  assert.deepEqual(t1.map((c) => c.name), ['E-commerce Site', 'WhatsApp AI Assistant']);
  for (const c of t1) assert.equal(c.price, priceOf('small-business.html', tierOnePackages, c.name), c.name);
  const all = root.querySelector('a[href="ai-ads.html"]');
  assert.ok(root.querySelectorAll('a[href="ai-ads.html"]').some((a) => text(a) === 'See the demo and all prices →'));
  assert.ok(all);
  const body = bodyText('sellers.html');
  assert.ok(body.includes('TikTok Shop'));
  assert.ok(body.includes('Shopee'));
  for (const d of ['demos/ads/', 'demos/shop/', 'demos/app/']) assert.ok(root.querySelector(`a[href="${d}"]`), d);
});

test('small-business: DIY box, clinic pointer, no tool names', () => {
  const root = page('small-business.html');
  assert.equal(root.querySelectorAll('[data-diy]').length, 1);
  assert.ok(root.querySelector('main section').querySelector('a[href="clinics.html"]'), 'clinic pointer in the first section');
  assert.doesNotMatch(read('small-business.html'), /Claude Code|3–5×/);
  const faq = root.querySelectorAll('details').find((d) => text(d.querySelector('summary')).includes('Why is this priced lower'));
  assert.ok(text(faq).includes('a person designs, checks and tests everything'));
});
