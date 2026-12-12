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
  const names = ['WhatsApp AI Assistant', 'Business Website', 'AI Chatbot Widget', 'Private Office AI', 'Google Listing Starter'];
  const cards = cardsOf('clinics.html', tierOnePackages);
  assert.deepEqual(cards.map((c) => c.name), names);
  for (const c of cards) assert.equal(c.price, priceOf('small-business.html', tierOnePackages, c.name), c.name);
  const body = bodyText('clinics.html');
  assert.match(body, /never diagnoses/i);
  assert.match(body, /quotes treatment prices/i, 'the page says the bot does not promote prices');
  assert.ok(body.includes('Medicine Advertisements Board'));
  assert.ok(body.includes('Malaysian Dental Council'));
  assert.ok(body.includes('After the 30-day support: care plan, RM 150 or RM 300 a month.'));
  assert.ok(root.querySelector('a[href="privacy.html"]'));
  assert.ok(root.querySelector('a[href="demos/clinic/"]'));
  assert.ok(root.querySelector('a[href="demos/whatsapp/"]'));
});

test('clinics: the clinic demo card says what small-business says (five pages, tagged custom feature)', () => {
  const card = (p) => page(p).querySelectorAll('article').find((a) => a.querySelector('iframe[src="demos/clinic/"]'));
  const here = card('clinics.html');
  const there = card('small-business.html');
  for (const sel of ['h3', 'p.secondary.mt-3', 'p.mono-label.secondary.mt-4']) {
    assert.equal(text(here.querySelector(sel)), text(there.querySelector(sel)), sel);
  }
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

// ---- Task 5: the home page is the front door ----
// Visible text only: scripts (the cal.com embed, JSON-LD), styles and templates are not read by a visitor.
const HIDDEN = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
const visibleText = (el) => {
  const out = [];
  (function walk(node) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) out.push(child.text);
      else if (child.nodeType === 1 && !HIDDEN.has(child.tagName)) walk(child);
    }
  })(el);
  return squash(out.join(' '));
};
const DOORS = [
  ['small-business.html', 'Shop, café or service'],
  ['clinics.html', 'Clinic'],
  ['sellers.html', 'Online seller or brand'],
  ['factories.html', 'Factory or engineering team'],
];
const doors = () => page('index.html').querySelectorAll('a[data-door]');

test('home: four doors in order', () => {
  const root = page('index.html');
  const all = doors();
  assert.equal(all.length, 4);
  assert.equal(root.querySelector('section#services').querySelectorAll('a[data-door]').length, 4, 'doors sit in #services');
  assert.deepEqual(all.map((d) => d.getAttribute('href')), DOORS.map(([href]) => href));
  assert.deepEqual(all.map((d) => text(d.querySelector('h3'))), DOORS.map(([, title]) => title));
  for (const d of all) {
    assert.equal(d.querySelectorAll('a, button').length, 0, `${d.getAttribute('href')}: nothing clickable inside a door`);
    assert.ok(d.querySelector('p[data-door-price]'), `${d.getAttribute('href')}: a price`);
  }
});

test('home: door prices are the range of the cards behind each door', () => {
  const num = (s) => Number(s.replace(/,/g, ''));
  const all = doors();
  for (const d of all.slice(0, 3)) {
    const href = d.getAttribute('href');
    const cards = [...tierOnePackages(read(href)), ...adsPackages(read(href))];
    assert.ok(cards.length, `${href} has package cards`);
    const amounts = cards.map((c) => num(c.price.match(/^RM ([\d,]+)/)[1]));
    const m = text(d.querySelector('[data-door-price]')).match(/^RM ([\d,]+)–([\d,]+)$/);
    assert.ok(m, `${href}: "${text(d.querySelector('[data-door-price]'))}" is not "RM low–high"`);
    assert.deepEqual([num(m[1]), num(m[2])], [Math.min(...amounts), Math.max(...amounts)], href);
  }
  for (const href of ['clinics.html', 'sellers.html']) {
    const readout = page(href).querySelector('[data-price-range]');
    const door = all.find((d) => d.getAttribute('href') === href);
    assert.equal(text(readout), text(door.querySelector('[data-door-price]')), `${href}: readout matches the home door`);
  }
  const audit = page('factories.html').querySelectorAll('article')
    .find((a) => a.querySelector('h4') && text(a.querySelector('h4')) === 'Vision System Audit');
  assert.equal(text(all[3].querySelector('[data-door-price]')), `Audit ${text(audit.querySelector('.headline'))}`);
  assert.equal(text(all[3].querySelector('[data-door-price]')), 'Audit RM 8k–18k');
});

test('home: hero says what we do, with a call button and a way to the doors', () => {
  const root = page('index.html');
  assert.equal(text(root.querySelector('h1')), 'AI and web tools for your business, set up and looked after.');
  const hero = root.querySelector('h1').parentNode;
  const primary = hero.querySelector('a.btn-primary');
  assert.equal(primary.getAttribute('href'), '#contact');
  assert.equal(text(primary), 'Book a call →');
  const ghost = hero.querySelector('a.btn-ghost');
  assert.equal(ghost.getAttribute('href'), '#services');
  assert.equal(text(ghost), 'Find your page ↓');
});

test('home: hero kicker links to the four pages, in order', () => {
  const hero = page('index.html').querySelector('main section');
  const links = hero.querySelectorAll('a').filter((a) => DOORS.some(([href]) => href === a.getAttribute('href')));
  assert.deepEqual(links.map((a) => a.getAttribute('href')), DOORS.map(([href]) => href));
});

test('home: short', () => {
  const words = visibleText(page('index.html').querySelector('main')).split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w));
  assert.ok(words.length <= 800, `${words.length} visible words in <main>`);
});

test('home: no package cards, no research sections', () => {
  const root = page('index.html');
  const html = read('index.html');
  assert.equal(root.querySelectorAll('article[data-tier1]').length, 0);
  assert.equal(root.querySelectorAll('article[data-ads]').length, 0);
  for (const s of ['Research and industry projects.', '3–5×', 'Claude Code']) assert.ok(!html.includes(s), s);
  for (const sel of ['title', 'h1']) {
    assert.doesNotMatch(text(root.querySelector(sel)), /Malaysia (&|&amp;) USA/, sel);
    assert.doesNotMatch(root.querySelector(sel).rawText, /Malaysia (&|&amp;) USA/, sel);
  }
});

test('home: old links still land', () => {
  const root = page('index.html');
  for (const id of ['services', 'faq', 'contact']) assert.ok(root.querySelector(`#${id}`), `id ${id}`);
  const contact = root.querySelector('#contact');
  assert.ok(contact.querySelector('#my-cal-inline'), 'cal.com embed target');
  assert.match(contact.toString(), /app\.cal\.com\/embed\/embed\.js/, 'cal.com embed script');
  assert.ok(contact.querySelector('a[href="mailto:tguanyuan@gmail.com"]'), 'email');
});

test('home: something else row', () => {
  const row = page('index.html').querySelector('[data-something-else]');
  assert.ok(row, 'a [data-something-else] row');
  assert.deepEqual(row.querySelectorAll('a').map((a) => a.getAttribute('href')),
    ['ai-ads.html', 'interactive-3d.html', '3d-4d.html#spaces', '3d-4d.html#motion', 'physical-ai.html', 'about.html', 'blog/index.html']);
  assert.deepEqual(row.querySelectorAll('a').map(text), [
    'AI video ads',
    'Interactive 3D for shops, cafés and showrooms',
    '3D walk-throughs for property, hotels and venues',
    'Motion analysis for coaches and gyms',
    'Physical AI data for robotics teams',
    'About us and our research',
    'Blog',
  ]);
});

test('3d-4d: anchors for the home links sit on the right cards', () => {
  const root = page('3d-4d.html');
  assert.match(text(root.querySelector('#spaces')), /Good for property, hotels and venues/);
  assert.match(text(root.querySelector('#motion')), /Good for coaches, gyms and factories/);
});

test('package cards use plain words', () => {
  for (const p of ['index.html', ...MAIN_PAGES]) {
    const t = read(p);
    for (const w of ['RAG over', 'with CMS', 'React Native', 'Billplz integration']) assert.ok(!t.includes(w), `${p} still says "${w}"`);
  }
});

test('home: four FAQ questions, visible and in the structured data, with the current answers', () => {
  const root = page('index.html');
  const faq = root.querySelector('#faq');
  const visible = faq.querySelectorAll('details').map((d) => [text(d.querySelector('summary')), squash(d.text.replace(d.querySelector('summary').text, ''))]);
  const ld = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === 'object') {
      if (n['@type'] === 'Question') ld.push([n.name, squash(n.acceptedAnswer.text)]);
      Object.values(n).forEach(walk);
    }
  };
  for (const s of root.querySelectorAll('script[type="application/ld+json"]')) walk(JSON.parse(s.text));
  assert.deepEqual(visible.map(([q]) => q), ['Are you registered with SSM?', 'Who owns what you make?', 'How do I pay?', 'Where are you based?']);
  assert.deepEqual(ld, visible, 'JSON-LD FAQPage says the same as the page');
  const sbAnswer = (q) => {
    const d = page('small-business.html').querySelectorAll('details').find((x) => text(x.querySelector('summary')) === q);
    return squash(d.text.replace(d.querySelector('summary').text, ''));
  };
  assert.equal(visible[0][1], sbAnswer('Are you registered with SSM?'));
  assert.equal(visible[1][1], sbAnswer('Who owns the code we build?'));
  assert.equal(visible[2][1], sbAnswer('How do I pay?'));
  assert.doesNotMatch(visible[3][1], /Malaysia (&|and) (the )?USA/);
  assert.ok(read('index.html').includes('<span>Are you registered with SSM?</span>'));
});

test('privacy: names the About page for the 3D viewer', () => {
  const root = page('privacy.html');
  const ms = root.querySelector('article[lang="ms"]');
  const lis = root.querySelectorAll('li').filter((li) => text(li).startsWith('jsDelivr.'));
  assert.equal(lis.length, 2, 'one jsDelivr line in each language');
  const [en, bm] = lis;
  assert.ok(!ms.querySelectorAll('li').includes(en) && ms.querySelectorAll('li').includes(bm), 'English first, then Malay');
  assert.ok(text(en).includes('our About page, our 3D & 4D page and some demos'), text(en));
  assert.doesNotMatch(text(en), /home page/);
  assert.ok(text(bm).includes('laman Tentang Kami'), text(bm));
  assert.doesNotMatch(text(bm), /laman utama/);
  assert.ok(bodyText('privacy.html').includes('9 December 2026'), 'last updated date stays as on main');
  const home = read('index.html');
  assert.ok(!home.includes('cdn.jsdelivr.net'), 'home loads nothing from jsDelivr');
  assert.ok(!home.includes('assets/flag4d-demo.html'), 'the FLAG-4D viewer left the home page');
});

test('no page says 3–5× or names the AI tools', () => {
  for (const p of [...MAIN_PAGES, ...BLOG_PAGES]) {
    assert.deepEqual([...read(p).matchAll(/3–5×|3-5x|Claude Code|\bv0\b|\bCursor\b/g)].map((m) => m[0]), [], p);
  }
});

test('home: DIY note', () => {
  assert.ok(visibleText(page('index.html').querySelector('main')).includes('A lot of this you can now do yourself'));
});

test('founder facts: no page says "PhD researcher"', () => {
  for (const p of [...MAIN_PAGES, ...BLOG_PAGES]) {
    assert.ok(!read(p).includes('PhD researcher'), `${p} says "PhD researcher"; use "PhD candidate"`);
  }
});

test('home: first door line names workshops, tuition centres and home businesses', () => {
  assert.ok(
    bodyText('index.html').includes('Cafés, shops, workshops, tuition centres and home businesses: get found on Google, take orders and bookings on WhatsApp.'),
  );
});

test('small-business: hero links the workshop WhatsApp demo', () => {
  const a = page('small-business.html').querySelectorAll('a').find((x) => x.getAttribute('href') === 'demos/whatsapp/#workshop');
  assert.ok(a, 'link to demos/whatsapp/#workshop');
  assert.equal(text(a), 'Try the workshop WhatsApp demo.');
});

test('clinics: patient messages are promised in writing', () => {
  const t = bodyText('clinics.html');
  assert.ok(t.includes('Patient messages, in writing'));
  assert.ok(t.includes('You approve every reply it can send.'));
});

test('sellers: links to the AI ads questions', () => {
  const a = page('sellers.html').querySelectorAll('a').find((x) => x.getAttribute('href') === 'ai-ads.html#questions');
  assert.ok(a, 'link to ai-ads.html#questions');
  assert.ok(text(a).includes('What you send us and how many revisions: see the AI ads questions'));
  assert.ok(page('ai-ads.html').querySelector('#questions'), 'target id exists');
});

test('door pages: no unexplained "Tier 1" / "Tier 2" in what a visitor reads', () => {
  for (const p of ['index.html', 'small-business.html', 'clinics.html', 'sellers.html', 'factories.html', 'about.html']) {
    const seen = visibleText(page(p).querySelector('body')).match(/[^.]*\bTier [12]\b[^.]*/g) ?? [];
    assert.deepEqual(seen, [], p);
  }
  const about = visibleText(page('about.html').querySelector('body'));
  assert.ok(about.includes('Small-business packages: 3 days–6 weeks · Factory projects: 4–10 weeks'), 'build-time readout in plain words');
  assert.ok(about.includes('Every small-business package has a fixed public price. Every factory project has written acceptance criteria.'));
});

test('home footer: one way to write to us, no extra "Contact" link', () => {
  const footer = page('index.html').querySelector('footer');
  assert.deepEqual(footer.querySelectorAll('a').filter((a) => /^contact$/i.test(text(a)) || a.getAttribute('href') === '#contact').map(text), []);
  assert.equal(footer.querySelectorAll('a[href^="mailto:tguanyuan@gmail.com"]').length, 1, 'the email stays');
  assert.deepEqual(footer.querySelectorAll('ul').at(-1).querySelectorAll('a').map(text), ['About', 'Blog']);
});
