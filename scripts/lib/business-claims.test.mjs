import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registrationProblems } from './business-claims.mjs';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const NULLB = { name: 'Vision Forge', ssm: null };

test('no registration claim while ssm is null', () => {
  const bad = new Map([['a.html', '<p>Currently operating as a sole proprietorship</p>']]);
  assert.equal(registrationProblems(bad, NULLB).length, 1);
  const ok = new Map([['a.html', '<h3>Are you registered with SSM?</h3><p>Not yet.</p>']]);
  assert.deepEqual(registrationProblems(ok, NULLB), []);
  for (const t of ['We are registered with SSM', 'SSM no 123', 'Confidential Client']) {
    assert.equal(registrationProblems(new Map([['a.html', `<p>${t}</p>`]]), NULLB).length, 1, t);
  }
});

test('ssm set: every footer must show it', () => {
  const b = { name: 'Vision Forge', ssm: '202603123456 (TEST-X)' };
  const bad = new Map([['a.html', '<footer>© 2026 Vision Forge</footer>']]);
  const msgs = registrationProblems(bad, b);
  assert.equal(msgs.length, 1);
  assert.match(msgs[0], /a\.html/);
  const ok = new Map([['a.html', '<footer>© 2026 Vision Forge (SSM 202603123456 (TEST-X))</footer>']]);
  assert.deepEqual(registrationProblems(ok, b), []);
  const sb = new Map([['small-business.html', '<footer>Vision Forge (SSM 202603123456 (TEST-X))</footer>']]);
  const sbMsgs = registrationProblems(sb, b);
  assert.equal(sbMsgs.length, 1);
  assert.match(sbMsgs[0], /not only the footer/);
  const priv = new Map([['privacy.html', '<p>no number</p>']]);
  assert.equal(registrationProblems(priv, b).length, 1);
});

const SSM = '202603123456 (TEST-X)';
const SB = { name: 'Vision Forge', ssm: SSM };
const WANT = `Vision Forge (SSM ${SSM})`;
const faqPage = (answer, footer) => `<footer>${footer}</footer><main><details><summary><span>Are you registered with SSM?</span></summary><p>${answer}</p></details>
<script type="application/ld+json">${JSON.stringify({ '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Are you registered with SSM?', acceptedAnswer: { '@type': 'Answer', text: answer } }] })}</script>
<p>${WANT} is our name.</p></main>`;
const OLD = 'Not yet. We register Vision Forge with SSM before we take any payment.';

test('ssm set: number in footers only fails and names both FAQs', () => {
  const pages = new Map(['index.html', 'small-business.html'].map((p) => [p, faqPage(OLD, WANT)]));
  const msgs = registrationProblems(pages, SB);
  for (const p of ['index.html', 'small-business.html']) {
    assert.ok(msgs.some((m) => m.startsWith(p) && m.includes('FAQ answer (visible)')), p);
    assert.ok(msgs.some((m) => m.startsWith(p) && m.includes('FAQ answer (JSON-LD)')), p);
  }
});

test('ssm set: footers plus updated FAQ answers pass', () => {
  const pages = new Map(['index.html', 'small-business.html'].map((p) => [p, faqPage(`Yes. We are ${WANT}.`, WANT)]));
  assert.deepEqual(registrationProblems(pages, SB), []);
});

test('null state: wrapped text is matched, the wrapped question is not', () => {
  assert.equal(registrationProblems(new Map([['a.html', '<p>operating as a sole\n    proprietorship</p>']]), NULLB).length, 1);
  assert.deepEqual(registrationProblems(new Map([['a.html', '<h3>Are you\nregistered with SSM?</h3>']]), NULLB), []);
  for (const t of ['a registered business', 'registered company', 'registered Sdn Bhd', 'SSM-registered']) {
    assert.equal(registrationProblems(new Map([['a.html', `<p>${t}</p>`]]), NULLB).length, 1, t);
  }
});

test('registration FAQ is on both pages and the old question is gone', () => {
  for (const p of ['index.html', 'small-business.html']) {
    assert.ok(read(p).includes('<span>Are you registered with SSM?</span>'), p);
    assert.ok(!read(p).includes('Are you a registered Sdn Bhd?'), p);
  }
});

test('the live pages pass today', () => {
  const pages = new Map(['index.html', 'small-business.html', 'ai-ads.html'].map((p) => [p, read(p)]));
  for (const f of readdirSync(new URL('../../blog', import.meta.url))) {
    if (f.endsWith('.html')) pages.set(`blog/${f}`, read(`blog/${f}`));
  }
  assert.deepEqual(registrationProblems(pages, site.business), []);
});

test('ownership wording', () => {
  const sb = read('small-business.html');
  const home = read('index.html');
  const ads = read('ai-ads.html');
  assert.ok(!sb.includes('You own the code') && !home.includes('You own the code'));
  assert.ok(sb.includes('You get the code.'));
  assert.ok(sb.includes('we assign to you in writing all the rights we hold in what we made for you'));
  assert.ok(ads.includes('Character rights handed over'));
  assert.ok(ads.includes('we hand over all the rights we hold in it.'));
  for (const m of [ads.match(/<meta name="description" content="([^"]*)"/), ads.match(/<meta property="og:description" content="([^"]*)"/)]) {
    assert.ok(m, 'ai-ads meta');
    assert.ok(!/you can own/i.test(m[1]));
  }
  assert.ok(!/you can own/i.test(ads));
  assert.ok(!ads.includes('trademark'));
  assert.ok(!ads.includes('You do, once the work is paid for'));
  assert.ok(ads.includes('we assign to you in writing all the rights we hold in it, including your brand character'));
});

test('case study source', () => {
  // The AOI case moved to factories.html (about.html keeps a short card). front-door.test.mjs pins its labels
  // ("Founder's earlier work", "Before Vision Forge", "(founder's earlier work)", "Our founder has shipped to live
  // inspection lines.") and the NDA sentence exactly twice (visible + JSON-LD) on factories.html.
  assert.ok(!read('index.html').includes('Confidential Client'));
  for (const p of ['factories.html', 'about.html']) {
    const html = read(p);
    assert.ok(!html.includes('Confidential Client'), p);
    assert.ok(!html.includes('Engagement · Penang'), p);
    assert.ok(!html.includes("We've shipped to live inspection lines"), p);
    assert.ok(!html.includes("We've worked with semiconductor confidentiality"), p);
  }
  const blog = read('blog/aoi-defect-classification-methodology.html');
  for (const t of ['real engagements', 'We tell clients', 'we typically see', 'walked into engagements']) {
    assert.ok(!blog.includes(t), t);
  }
});

test('money and rules FAQ', () => {
  const sb = read('small-business.html');
  for (const q of ['How do I pay?', 'What else will I pay for?', 'Do you follow the rules for clinics and WhatsApp?']) {
    assert.ok(sb.includes(`<span>${q}</span>`), q);
  }
  for (const t of ['Half to start', 'about RM 0.35', 'Medicine Advertisements Board', 'never tie rewards to reviews']) {
    assert.ok(sb.includes(t), t);
  }
});
