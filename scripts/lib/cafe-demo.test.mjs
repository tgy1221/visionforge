import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import {
  MENU, FAQ, HOURS, GIFT_AMOUNTS, GIFT_DESIGNS, CATEGORIES, STORY, STAMPS, HAMPER, PLACE, STREET, BUSY,
} from '../../demos/cafe/data.js';
import { CUSTOM_TAG, allowedTags, tagProblems } from './package-tags.mjs';
import { findPhoneNumbers } from './contact-rules.mjs';
import { splitNoPreference } from './css-motion.mjs';
import { contrastRatio } from './contrast.mjs';
import { ITEMS } from '../../demos/cafe/menu3d/items.js';
import {
  rm, filterMenu, cartAdd, cartTotal, pickupTimes, pickupLabel, pickupOk, orderNumber, queueTicket,
  giftProblems, giftCode, cateringMailto,
} from '../../demos/cafe/logic.js';
import { reply } from '../../demos/cafe/chat.js';

const byId = (id) => MENU.find((m) => m.id === id);

test('the six highlights keep their names and prices', () => {
  const want = {
    'kopi-o': ['Kopi O', 350], 'kaya-toast': ['Kaya butter toast', 600], 'flat-white': ['Flat white', 1100],
    'half-boiled-eggs': ['Half-boiled eggs', 450], 'pandan-chiffon': ['Pandan chiffon', 750], 'iced-teh-tarik': ['Iced teh tarik', 500],
  };
  for (const [id, [name, price]] of Object.entries(want)) {
    assert.equal(byId(id).name, name);
    assert.equal(byId(id).price, price);
  }
  assert.equal(MENU.length, 18);
});

test('ids match menu3d/items.js', () => {
  for (const it of ITEMS) {
    assert.ok(byId(it.id), it.id);
    assert.equal(byId(it.id).name, it.name);
  }
});

test('filterMenu', () => {
  assert.equal(filterMenu(MENU, { cat: 'drinks', veg: true, notSpicy: true, noEgg: true }).length, 6);
  const nasi = filterMenu(MENU, { cat: 'cakes', q: 'nasi' });
  assert.equal(nasi.length, 2);
  assert.ok(nasi.every((m) => /^Nasi lemak/.test(m.name)));
  assert.deepEqual(filterMenu(MENU, { cat: 'cakes', noEgg: true }).map((m) => m.name), ['Kuih lapis', 'Onde-onde']);
  assert.equal(filterMenu(MENU, { q: 'LAKS' }).length, 1);
  assert.equal(filterMenu(MENU, { q: 'emak' }).length, 0);
});

test('pickupTimes', () => {
  // 2026-12-07 is a Monday
  let r = pickupTimes(HOURS, new Date(2026, 11, 7, 8, 0));
  assert.equal(r.day.getDate(), 7);
  assert.equal(r.times[0], 510);
  assert.equal(r.times.at(-1), 1050);
  r = pickupTimes(HOURS, new Date(2026, 11, 7, 17, 45));
  assert.equal(r.day.getDate(), 9);
  assert.equal(r.times[0], 450);
  r = pickupTimes(HOURS, new Date(2026, 11, 8, 10, 0));
  assert.equal(r.day.getDate(), 9);
  r = pickupTimes(HOURS, new Date(2026, 11, 12, 6, 0));
  assert.equal(r.day.getDate(), 12);
  assert.equal(r.times[0], 480);
  assert.equal(r.times.at(-1), 1170);
  for (const [h, m] of [[8, 0], [8, 1], [12, 14], [12, 15], [17, 29]]) {
    const now = new Date(2026, 11, 7, h, m);
    const t = pickupTimes(HOURS, now);
    if (t.day.getDate() === 7) assert.ok(t.times.every((x) => x >= h * 60 + m + 20));
  }
});

test('cart', () => {
  let c = cartAdd({}, 'kopi-o', 1);
  c = cartAdd(c, 'kopi-o', 1);
  c = cartAdd(c, 'kaya-toast', 1);
  assert.equal(cartTotal(c, MENU), 1300);
  const c2 = cartAdd(c, 'kopi-o', -2);
  assert.equal('kopi-o' in c2, false);
  assert.equal(c.ids === undefined && c['kopi-o'], 2);
  assert.equal(cartAdd({ 'kopi-o': 20 }, 'kopi-o', 1)['kopi-o'], 20);
  assert.equal(rm(350), 'RM 3.50');
  assert.equal(rm(1100), 'RM 11.00');
});

test('giftProblems', () => {
  const ok = { amount: 2000, design: 'kopi', to: 'Aisyah', from: 'Hafiz', message: 'Happy birthday' };
  assert.deepEqual(giftProblems(ok), []);
  assert.equal(giftProblems({ ...ok, amount: 2500 }).length, 1);
  assert.equal(giftProblems({ ...ok, to: '  ' }).length, 1);
  assert.equal(giftProblems({ ...ok, message: 'x'.repeat(121) }).length, 1);
  assert.equal(giftProblems({ ...ok, message: 'x'.repeat(120) }).length, 0);
});

test('cateringMailto', () => {
  const u = cateringMailto({ kind: 'Open house', date: '2027-01-10', people: 5, name: 'Aisyah Contoh', email: 'aisyah@example.com' });
  assert.ok(u.startsWith('mailto:hello@example.com?subject=Catering%20enquiry&body='));
  assert.ok(u.includes('%0D%0A'));
  assert.ok(u.includes('10'));
  assert.ok(/People%3A%2010(%0D|$)/.test(u));
  assert.ok(/People%3A%20200(%0D|$)/.test(cateringMailto({ kind: 'x', date: '', people: 900, name: 'n', email: 'e' })));
});

test('queueTicket, orderNumber and giftCode are deterministic', () => {
  const now = new Date(2026, 11, 12, 10, 31, 7);
  assert.deepEqual(queueTicket(now, 3), queueTicket(new Date(now), 3));
  const t = queueTicket(now, 3);
  assert.match(t.code, /^A\d\d$/);
  assert.ok(t.ahead >= 1 && t.ahead <= 4);
  assert.equal(t.minutes, t.ahead * 5);
  assert.equal(orderNumber(now), orderNumber(new Date(now)));
  assert.match(orderNumber(now), /^K-\d{4}$/);
  assert.equal(giftCode(now), giftCode(new Date(now)));
  assert.match(giftCode(now), /^KC-[A-Z2-9]{4}$/);
});

test('chat answers', () => {
  assert.match(reply('pukul berapa buka'), /Tuesday/);
  assert.match(reply('is there parking near the LRT'), /park/i);
  assert.match(reply('how much is kopi peng'), /RM 4\.50/);
  const h = reply('do you have halal food');
  assert.match(h, /pork-free/);
  assert.doesNotMatch(h, /certified/i);
  assert.match(reply('can I order ahead'), /pick-?up/i);
  assert.match(reply('do you deliver'), /online shop/);
  assert.match(reply('do you sell cars'), /hello@example\.com/);
  assert.doesNotMatch(JSON.stringify(FAQ), /halal/i);
});

test('every RM figure in chat answers is a known price', () => {
  const allowed = new Set([...MENU.map((m) => rm(m.price)), 'RM 118', ...GIFT_AMOUNTS.map((a) => `RM ${a / 100}`)]);
  const qs = [
    'hi', 'hours', 'what time do you open', 'tuesday', 'buka pukul berapa', 'where are you', 'parking', 'order ahead', 'takeaway',
    'menu', 'price', 'harga', 'berapa', 'vegetarian', 'pork', 'halal', 'lard', 'children', 'wifi', 'laptop', 'pets', 'payment',
    'reserve a table', 'queue', 'catering', 'gift card', 'stamps', 'delivery', 'nasi lemak', 'curry laksa', 'breakfast set', 'hamper',
  ];
  for (const q of qs) {
    const a = reply(q);
    assert.doesNotMatch(a, /halal/i, q);
    for (const m of a.match(/\bRM\s?\d+(\.\d\d)?/g) ?? []) assert.ok(allowed.has(m), `${q}: ${m}`);
  }
  assert.match(reply('gift card'), /RM 20/);
});

test('hamper, beans and stamps are not shadowed by dish names', () => {
  for (const q of ['how much is the cny kopi hamper', 'how much is the hamper', 'berapa harga hamper']) assert.match(reply(q), /RM 118/, q);
  const beans = reply('do you sell kopi beans');
  assert.match(beans, /online shop/);
  assert.doesNotMatch(beans, /RM 3\.80/);
  assert.match(reply('tell me about kopi kaki'), /10 stamps/);
  assert.match(reply('how much is kopi peng'), /RM 4\.50/);
  assert.match(reply('kopi o price'), /RM 3\.50/);
});

test('chat: a greeting does not hide the real question', () => {
  assert.match(reply('Hi, are you open on Tuesday?'), /Tuesday closed/);
  assert.match(reply('hello, can I order ahead?'), /pick-up time/);
  assert.match(reply('good morning, is there parking?'), /car park/);
  assert.match(reply('hi'), /^Hi!/);
  assert.match(reply('salam'), /^Hi!/);
});

test('chat: "close to" and "near" ask where, "open house" is catering, not hours', () => {
  for (const q of ['are you close to the LRT?', 'is the café near the train?']) {
    assert.match(reply(q), /Jalan Contoh 3/, q);
    assert.doesNotMatch(reply(q), /Monday/, q);
  }
  assert.match(reply('is there parking near the LRT'), /car park/);
  for (const q of ['open house catering', 'can you cater my open house?']) {
    assert.match(reply(q), /at least 3 days/, q);
    assert.doesNotMatch(reply(q), /Monday/, q);
  }
  assert.match(reply('what time do you close'), /Monday/);
});

test('chat: "kopi-o" is Kopi O, not Kopi', () => {
  for (const q of ['kopi-o', 'do you have kopi-o?', 'Kopi-O price']) {
    assert.match(reply(q), /^Kopi O: RM 3\.50/, q);
  }
  assert.match(reply('kopi'), /^Kopi: RM 3\.80/);
  assert.match(reply('onde-onde'), /^Onde-onde: RM 3\.50/);
  assert.match(reply('half boiled eggs'), /^Half-boiled eggs: RM 4\.50/);
});

test('chat: Malay order words', () => {
  for (const q of ['boleh tapau?', 'nak bungkus']) assert.match(reply(q), /pick-up time/, q);
  for (const q of ['nak tempah meja', 'ada meja kosong?']) assert.match(reply(q), /queue/, q);
});

test('chat: delivery and the shop are answered only from the page', () => {
  for (const q of ['do you deliver', 'do you sell kopi beans', 'delivery']) {
    const a = reply(q);
    assert.match(a, /online shop/, q);
    assert.match(a, /pick-up/i, q);
    assert.ok(a.includes(HAMPER.name) && a.includes(`RM ${HAMPER.price / 100}`) && a.includes(HAMPER.ships), q);
    assert.doesNotMatch(a, /don't deliver|do not deliver|beans? ship|coffee beans/i, q);
  }
});

test('chat: pets are whole words; dish questions give price, note and labels', () => {
  assert.doesNotMatch(reply('do you have petai'), /patio/);
  assert.match(reply('do you have petai'), /hello@example\.com/);
  for (const q of ['can I bring my pet', 'are dogs allowed', 'pets?']) assert.match(reply(q), /patio/, q);
  const laksa = reply('is the curry laksa spicy');
  assert.match(laksa, /RM 13\.50/);
  assert.match(laksa, /spicy/);
  assert.match(laksa, /egg/);
  const set = reply("what's in the breakfast set");
  assert.match(set, /RM 12\.50/);
  assert.ok(set.includes(byId('breakfast-set').note), set);
  assert.match(set, /vegetarian/);
  assert.doesNotMatch(reply('kopi o price'), /spicy|egg/);
  assert.match(reply('kuih lapis'), /2 pieces/);
});

test('pickupLabel: today, tomorrow or a short date, then the time', () => {
  const mon = new Date(2026, 11, 7, 6, 0); // Mon 7 Dec 2026
  assert.equal(pickupLabel(new Date(2026, 11, 7), 450, mon), 'Today, 7.30am');
  assert.equal(pickupLabel(new Date(2026, 11, 8), 450, mon), 'Tomorrow, 7.30am');
  assert.equal(pickupLabel(new Date(2026, 11, 9), 450, mon), 'Wed 9 Dec, 7.30am');
  assert.equal(pickupLabel(new Date(2026, 11, 9), 1080, mon), 'Wed 9 Dec, 6pm');
  assert.equal(pickupLabel(new Date(2027, 0, 1), 480, new Date(2026, 11, 31, 22, 0)), 'Tomorrow, 8am');
});

test('pickupOk: a chosen time is still offered for the same day', () => {
  const mon = new Date(2026, 11, 7);
  assert.equal(pickupOk(HOURS, mon, 1050, new Date(2026, 11, 7, 17, 0)), true);
  assert.equal(pickupOk(HOURS, mon, 1050, new Date(2026, 11, 7, 17, 15)), false, 'the cut-off has passed');
  assert.equal(pickupOk(HOURS, new Date(2026, 11, 9), 1050, new Date(2026, 11, 7, 17, 15)), true, 'Wednesday is now the day');
  assert.equal(pickupOk(HOURS, mon, 1065, new Date(2026, 11, 7, 8, 0)), false, 'not a time on the list');
});

// ---------------------------------------------------------------- the page (demos/cafe/index.html)

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const html = read('demos/cafe/index.html');
const root = parse(html);
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const tagName = (el) => squash(el.querySelector('.pkg')?.text ?? '').replace(/^Package: /, '');
const css = root.querySelectorAll('style').map((s) => s.text).join('\n');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('page: every section in main starts with one package tag, and every tag names an allowed package', () => {
  const sections = root.querySelectorAll('main section');
  assert.ok(sections.length >= 11);
  for (const s of sections) {
    assert.ok(s.firstElementChild?.classList.contains('pkg'), `#${s.id} starts with its tag`);
    assert.equal(s.querySelectorAll('.pkg').length, 1, `#${s.id} has one tag`);
  }
  assert.deepEqual(tagProblems(html, allowedTags(read)), []);
});

test('page: sections come in the design order with the design tags', () => {
  const want = {
    festive: 'E-commerce Site', menu: '3D menu', 'full-menu': 'Corporate Landing Page', order: 'E-commerce Site',
    queue: CUSTOM_TAG, visit: 'Corporate Landing Page', gift: 'E-commerce Site', stamps: 'Mobile App MVP',
    story: 'Corporate Landing Page', catering: 'Corporate Landing Page', faq: 'Corporate Landing Page',
  };
  assert.deepEqual(root.querySelectorAll('main section').map((s) => s.id), Object.keys(want));
  for (const [id, name] of Object.entries(want)) assert.equal(tagName(root.querySelector(`section#${id}`)), name, id);
  assert.equal(root.querySelector('.hero').firstElementChild.classList.contains('pkg'), true);
  assert.equal(tagName(root.querySelector('.hero')), 'Corporate Landing Page');
  assert.equal(tagName(root.querySelector('#chat-panel')), 'AI Chatbot Widget');
  assert.equal(tagName(root.querySelector('#order-panel')), 'E-commerce Site');
});

test('page: the tag is a small black pill that "Hide tags" can hide', () => {
  assert.match(css, /\.pkg\s*\{[^}]*background:\s*#0b0b0c[^}]*color:\s*#f2f0eb/);
  assert.match(css, /\.pkg\s*\{[^}]*font:[^;}]*1[12](\.\d+)?px[^;}]*monospace/);
  assert.match(css, /\.no-tags \.pkg\s*\{\s*display:\s*none/);
  const banner = root.querySelector('.demo-banner');
  assert.match(squash(banner.text), /a made-up business, not a real one/);
  assert.match(squash(banner.text), /Black tags show which Vision Forge package each part comes with/);
  assert.ok(banner.querySelector('button.tags-toggle[type="button"]'));
  assert.equal(banner.querySelector('button.tags-toggle').getAttribute('aria-pressed'), undefined, 'label changes, so no aria-pressed');
});

test('page: the header has the design nav and an Order ahead button; phones get a bottom bar', () => {
  const nav = root.querySelector('header.top nav.links');
  assert.deepEqual(nav.querySelectorAll('a').map((a) => [squash(a.text), a.getAttribute('href')]), [
    ['Menu', '#menu'], ['Order', '#order'], ['Visit', '#visit'], ['Gift cards', '#gift'], ['Story', '#story'], ['Shop online', '../shop/'],
  ]);
  assert.match(squash(root.querySelector('header.top [data-order]').text), /^Order ahead$/);
  const bar = root.querySelector('#bottom-bar');
  assert.ok(bar && !bar.closest('main'), 'the bottom bar sits outside main');
  assert.ok(bar.querySelector('[data-status]'), 'status in the bar');
  assert.match(squash(bar.querySelector('[data-order]').text), /^Order ahead$/);
  assert.match(css, /@media \(min-width: 760px\)\s*\{[^@]*#bottom-bar\s*\{\s*display:\s*none/);
  assert.ok(squash(root.querySelector('#status-line').text).length > 0, 'a static status fallback');
});

test('page: the hero keeps its photo, caption and growth link, and adds the status line', () => {
  const hero = root.querySelector('.hero');
  assert.ok(hero.querySelector('img[src="media/kaya-toast.webp"]'));
  assert.match(squash(hero.text), /Photo: AI-generated for this demo/);
  assert.ok(hero.querySelector('#status-line'));
  assert.ok(hero.querySelector('a[href="../growth/"]'));
  assert.ok(hero.querySelector('[data-order]'));
});

test('page: the festive strip sells the hamper from the shop', () => {
  const s = root.querySelector('section#festive');
  const t = squash(s.text);
  assert.ok(t.includes(HAMPER.name) && t.includes(`RM ${HAMPER.price / 100}`) && t.includes(HAMPER.ships), t);
  assert.match(t, /pre-order/i);
  assert.ok(s.querySelector('a[href^="../shop/"]'));
});

test('page: full menu rows equal MENU, in category order, under four headings', () => {
  const fm = root.querySelector('section#full-menu');
  const cats = fm.querySelectorAll('.cat');
  assert.deepEqual(cats.map((c) => squash(c.querySelector('h3').text)), CATEGORIES.map((c) => c.name));
  assert.deepEqual(cats.map((c) => c.id), CATEGORIES.map((c) => `cat-${c.id}`));
  const labelsOf = (m) => [m.veg && 'Vegetarian', m.spicy && 'Spicy', m.egg && 'Egg'].filter(Boolean);
  const rows = fm.querySelectorAll('.mi').map((li) => ({
    id: li.getAttribute('data-id'),
    cat: li.closest('.cat').id,
    name: squash(li.querySelector('b').text),
    price: squash(li.querySelector('.price').text),
    labels: li.querySelectorAll('.labels > *').map((x) => squash(x.text)),
  }));
  const want = CATEGORIES.flatMap((c) => MENU.filter((m) => m.cat === c.id))
    .map((m) => ({ id: m.id, cat: `cat-${m.cat}`, name: m.name, price: rm(m.price), labels: labelsOf(m) }));
  assert.deepEqual(rows, want);
  for (const m of MENU.filter((x) => x.note)) {
    assert.match(squash(fm.querySelector(`.mi[data-id="${m.id}"] small`).text), new RegExp(escapeRe(m.note)), m.id);
  }
  assert.equal(squash(fm.text).split('example prices for this demo').length - 1, 1, 'said once');
  assert.equal(root.querySelectorAll('.item').length, 6, 'the 3D list keeps its six rows; the full menu uses .mi');
});

test('page: menu tabs, filters and search are there for the UI', () => {
  const fm = root.querySelector('section#full-menu');
  const tabs = fm.querySelectorAll('[role="tablist"] [role="tab"]');
  assert.deepEqual(tabs.map((t) => squash(t.text)), CATEGORIES.map((c) => c.name));
  for (const t of tabs) assert.ok(fm.querySelector(`#${t.getAttribute('aria-controls')}`), t.getAttribute('aria-controls'));
  assert.deepEqual(tabs.map((t) => t.getAttribute('aria-selected')), ['true', 'false', 'false', 'false']);
  const filters = fm.querySelectorAll('#menu-filters button');
  assert.deepEqual(filters.map((b) => [squash(b.text), b.getAttribute('aria-pressed')]), [
    ['Vegetarian', 'false'], ['Not spicy', 'false'], ['No egg', 'false'],
  ]);
  const search = fm.querySelector('#menu-search');
  assert.ok(search && root.querySelector('label[for="menu-search"]'));
});

test('page: #order is a short section and the order dialog has every part the UI fills', () => {
  const order = root.querySelector('section#order');
  assert.match(squash(order.querySelector('h2').text), /Order ahead, skip the queue/);
  const t = squash(order.text);
  for (const w of [/pick dishes/i, /pick-up time/i, /pay at the counter/i]) assert.match(t, w);
  assert.ok(order.querySelector('[data-order]'), 'a button that opens the dialog');
  const dlg = root.querySelector('dialog#order-panel');
  assert.ok(dlg && !dlg.closest('main') && !dlg.hasAttribute('open'));
  for (const id of ['order-tray', 'order-total', 'order-name', 'order-place']) assert.ok(dlg.querySelector(`#${id}`), id);
  assert.equal(dlg.querySelector('#pickup-time').tagName, 'SELECT');
  assert.ok(dlg.querySelector('label[for="pickup-time"]') && dlg.querySelector('label[for="order-name"]'));
  assert.equal(dlg.querySelector('#order-ticket').getAttribute('role'), 'status');
  assert.equal(dlg.querySelector('#order-name').getAttribute('value'), 'Aisyah Contoh');
  assert.match(squash(dlg.querySelector('#order-place').text), /^Place order \(no real payment\)$/);
  assert.match(squash(dlg.text), /pay at the counter/i);
  const openers = root.querySelectorAll('[data-order]');
  assert.ok(openers.length >= 4);
  for (const a of openers) assert.equal(a.getAttribute('href'), '#full-menu', 'without JavaScript, Order ahead goes to the menu');
});

test('page: tables and queue: busy bars, party size, join button, ticket and the weekday reserve line', () => {
  const q = root.querySelector('section#queue');
  const bars = q.querySelectorAll('#busy-bars li');
  assert.equal(bars.length, BUSY.length);
  assert.deepEqual(bars.map((li) => Number(li.getAttribute('style').match(/--v:\s*(\d+)/)[1])), BUSY);
  assert.match(squash(q.text), /example numbers/i);
  assert.deepEqual(q.querySelectorAll('#queue-party option').map((o) => Number(o.getAttribute('value'))), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(root.querySelector('label[for="queue-party"]'));
  assert.equal(q.querySelector('#queue-join').tagName, 'BUTTON');
  assert.equal(q.querySelector('#queue-ticket').getAttribute('role'), 'status');
  assert.ok(q.querySelector('a[href^="mailto:hello@example.com"]'));
  assert.ok(q.querySelector('a[href="../whatsapp/#cafe"]'));
});

test('page: visit keeps the hours, draws the made-up street and says how to get there', () => {
  const v = root.querySelector('section#visit');
  assert.equal(v.querySelectorAll('.hours div').length, 4);
  assert.equal(root.querySelectorAll('.hours').length, 1);
  const map = v.querySelector('svg[role="img"]');
  assert.ok(map, 'a drawn map');
  const mapText = squash([...map.querySelectorAll('title, desc'), ...v.querySelectorAll('figure.map .ml')].map((x) => x.text).join(' '));
  for (const w of [STREET, 'LRT', 'Car park']) assert.ok(mapText.includes(w), w);
  const t = squash(v.text);
  assert.ok(t.includes(`${STREET}, ${PLACE}`));
  for (const w of [/getting here/i, /parking/i, /LRT/, /step-free/i]) assert.match(t, w);
});

test('page: gift cards: amounts, three drawn designs, to/from/message, preview and the done message', () => {
  const g = root.querySelector('section#gift');
  assert.equal(squash(g.querySelector('h2').text), 'Gift cards');
  const form = g.querySelector('#gift-form');
  const amounts = form.querySelectorAll('input[name="amount"]');
  assert.deepEqual(amounts.map((i) => Number(i.getAttribute('value'))), GIFT_AMOUNTS);
  for (const i of amounts) assert.equal(squash(root.querySelector(`label[for="${i.id}"]`).text), `RM ${Number(i.getAttribute('value')) / 100}`);
  assert.deepEqual(form.querySelectorAll('input[name="design"]').map((i) => i.getAttribute('value')), GIFT_DESIGNS);
  for (const id of ['gift-to', 'gift-from', 'gift-message']) assert.ok(form.querySelector(`#${id}`) && root.querySelector(`label[for="${id}"]`), id);
  assert.equal(form.querySelector('#gift-message').getAttribute('maxlength'), '120');
  assert.match(squash(form.querySelector('button[type="submit"]').text), /^Buy \(no real payment\)$/);
  const preview = g.querySelector('#gift-preview');
  assert.ok(GIFT_DESIGNS.includes(preview.getAttribute('data-design')));
  for (const d of GIFT_DESIGNS) assert.ok(root.querySelector(`symbol#gc-${d}`), `drawn design ${d}`);
  const done = g.querySelector('#gift-done');
  assert.equal(done.getAttribute('role'), 'status');
  assert.match(squash(done.text), /in a real build this is emailed; here nothing is sent/i);
});

test('page: Kopi Kaki stamps state the rule and link the app', () => {
  const s = root.querySelector('section#stamps');
  assert.match(squash(s.querySelector('h2').text), /Kopi Kaki/);
  const t = squash(s.text);
  assert.ok(t.includes(STAMPS.per) && t.includes(STAMPS.reward), t);
  assert.match(squash(s.querySelector('a[href="../app/"]').text), /Get the Kopi Contoh app \(demo\)/);
  assert.match(squash(root.querySelector('a[href="../app/"]').text), /Get the Kopi Contoh app \(demo\)/, 'the first app link');
});

test('page: the story timeline equals STORY and says it is made up', () => {
  const s = root.querySelector('section#story');
  const items = s.querySelectorAll('.timeline li').map((li) => ({ year: squash(li.querySelector('.year').text), text: squash(li.querySelector('p').text) }));
  assert.deepEqual(items, STORY);
  assert.match(squash(s.text), /a made-up story/);
});

test('page: catering form fields, and it writes an email instead of sending', () => {
  const f = root.querySelector('section#catering #catering-form');
  assert.match(f.getAttribute('action'), /^mailto:hello@example\.com/);
  const kinds = f.querySelectorAll('select option').map((o) => squash(o.text).toLowerCase());
  assert.deepEqual(kinds, ['office breakfast', 'open house', 'birthday', 'other']);
  const people = f.querySelector('input[type="number"]');
  assert.deepEqual([people.getAttribute('min'), people.getAttribute('max')], ['10', '200']);
  assert.ok(f.querySelector('input[type="date"]'));
  assert.match(f.querySelector('input[type="email"]').getAttribute('value'), /@example\.com$/);
  for (const el of f.querySelectorAll('input, select')) assert.ok(root.querySelector(`label[for="${el.id}"]`), el.id);
  assert.match(squash(root.querySelector('section#catering').text), /nothing/i);
});

test('page: FAQ equals FAQ', () => {
  const items = root.querySelectorAll('section#faq details').map((d) => [squash(d.querySelector('summary').text), squash(d.querySelector('p').text)]);
  assert.deepEqual(items, FAQ.map((f) => [f.q, f.a]));
});

test('page: chat widget as on the clinic page, with the café quick asks, answered from the script', () => {
  assert.equal(root.querySelector('#chat-log').getAttribute('aria-live'), 'polite');
  assert.deepEqual(root.querySelectorAll('[aria-live]').map((e) => e.id), ['menu-viewer-name', 'chat-log'],
    'the 3D viewer caption and the chat log; tickets use role="status"');
  assert.ok(root.querySelector('label[for="chat-input"]'));
  const toggle = root.querySelector('#chat-toggle');
  assert.equal(toggle.getAttribute('aria-controls'), 'chat-panel');
  assert.ok(root.querySelector('#chat-panel').hasAttribute('hidden'));
  const quick = root.querySelector('.quick');
  assert.equal(quick.getAttribute('role'), 'group');
  assert.ok(quick.getAttribute('aria-label'));
  const asks = quick.querySelectorAll('button[data-ask]');
  assert.deepEqual(asks.map((b) => squash(b.text)), ['Hours', 'Menu', 'Order ahead', 'Parking']);
  const fallback = reply('do you sell cars');
  for (const b of asks) assert.notEqual(reply(b.getAttribute('data-ask')), fallback, b.getAttribute('data-ask'));
  // The chat sends visitors to these sections by name.
  const h2s = root.querySelectorAll('main h2').map((h) => squash(h.text));
  assert.ok(h2s.includes('Gift cards'));
  assert.ok(h2s.some((h) => /Kopi Kaki/.test(h)));
});

test('page: honesty labels, demo rules and contact', () => {
  const body = squash(root.querySelector('body').text);
  for (const w of ['made-up business', 'no real payment', 'AI-generated', 'example prices for this demo', 'a made-up story']) {
    assert.ok(body.includes(w), w);
  }
  assert.match(squash(root.querySelector('#order-panel').text), /no real payment/);
  assert.match(squash(root.querySelector('#gift').text), /no real payment/);
  assert.equal(root.querySelector('meta[name="robots"]').getAttribute('content'), 'noindex');
  assert.deepEqual(findPhoneNumbers(html), []);
  for (const a of root.querySelectorAll('a[href^="mailto:"]')) assert.match(a.getAttribute('href'), /^mailto:hello@example\.com/);
  for (const m of html.match(/[\w.+-]+@[\w-]+(\.[a-z]{2,})+\b/gi) ?? []) assert.match(m, /@example\.com$/, m);
  assert.doesNotMatch(html, /halal/i);
});

test('page: the links to the other café demos stay', () => {
  for (const href of ['../whatsapp/#cafe', '../app/', '../growth/', '../cafe-3d/', '../shop/', '../../small-business.html']) {
    assert.ok(root.querySelector(`a[href="${href}"]`), href);
  }
  const ids = new Set(root.querySelectorAll('[id]').map((e) => e.id));
  for (const a of root.querySelectorAll('a[href^="#"]')) assert.ok(ids.has(a.getAttribute('href').slice(1)), a.getAttribute('href'));
});

test('page: scripts load after the import map; chat, tags and UI are modules', () => {
  const map = html.indexOf('type="importmap"');
  for (const src of ['menu3d/entry.js', '../tags.js', 'chat.js', 'ui.js']) {
    const at = html.indexOf(`<script type="module" src="${src}"></script>`);
    assert.ok(at > map, `${src} after the import map`);
  }
});

test('page: motion only under no-preference (the 3D viewer fade keeps its own reduce rule)', () => {
  const { outside } = splitNoPreference(css.replace(/\.viewer canvas\s*\{[^}]*\}/g, ''));
  assert.doesNotMatch(outside, /transition:\s*(?!none)/);
  assert.doesNotMatch(outside, /animation(-name)?:\s*(?!none)/);
  assert.doesNotMatch(outside, /scroll-behavior:\s*smooth/);
});

test('page: no div reads as an hours row outside the hours table (other demos parse it)', () => {
  const rows = root.querySelectorAll('div').filter((d) => (d.childNodes.length === 2 && d.querySelectorAll('span').length === 2
    && /^\d/.test(d.querySelectorAll('span')[1].text)) || (/Closed/.test(d.text) && d.querySelectorAll('span').length === 2));
  for (const r of rows) assert.ok(r.parentNode.classList?.contains('hours'), squash(r.text));
});

test('page: focus rings reach 3:1 on the light catering card inside its dark band, and on the kaya band', () => {
  const vars = Object.fromEntries([...css.match(/:root\s*\{[^}]*\}/)[0].matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
  const hex = (v) => (v.startsWith('var(') ? vars[v.match(/var\(--([\w-]+)\)/)[1]] : v);
  const ring = (sel) => {
    const m = css.match(new RegExp(`(?:^|[,}\\s])${escapeRe(sel)} :focus-visible\\s*\\{\\s*outline-color:\\s*([^;}]+)`, 'm'));
    assert.ok(m, `${sel} :focus-visible has its own outline colour`);
    return { color: hex(m[1].trim()), at: m.index };
  };
  const bg = (sel) => hex(css.match(new RegExp(`${escapeRe(sel)}\\s*\\{[^}]*background:\\s*([^;}]+)`))[1].trim());
  const bandRule = css.indexOf('.band :focus-visible');
  assert.ok(bandRule > 0);

  assert.ok(root.querySelector('section#catering.band #catering-form.form-card button[type="submit"]'), 'the card sits in a dark band');
  const card = ring('.form-card');
  assert.ok(card.at > bandRule, 'the card rule comes after the band rule, so it wins');
  assert.ok(contrastRatio(card.color, bg('.form-card')) >= 3, `${card.color} on ${bg('.form-card')}`);

  assert.ok(root.querySelector('section#stamps.kaya-band a.btn[href="../app/"]'));
  const kaya = ring('.kaya-band');
  assert.ok(kaya.at > bandRule);
  assert.ok(contrastRatio(kaya.color, bg('.kaya-band')) >= 3, `${kaya.color} on ${bg('.kaya-band')}`);
});

test('page: weekend tables agree with the WhatsApp café (walk-in queue here, or a table on WhatsApp)', () => {
  const q = squash(root.querySelector('section#queue').text);
  const faq = FAQ.find((f) => f.id === 'reserve').a;
  for (const t of [q, faq]) {
    assert.doesNotMatch(t, /don't take bookings|do not take reservations|no bookings/i, t);
    assert.match(t, /WhatsApp/, t);
  }
  assert.match(faq, /weekends/i);
  assert.match(faq, /queue/i);
  assert.ok(root.querySelector('section#faq a[href="../whatsapp/#cafe"]'), 'the FAQ links the WhatsApp café');
  assert.equal(reply('do you take reservations'), faq);
});

test('page: the hero caption adds up from MENU', () => {
  const tag = squash(root.querySelector('.hero .dish .tag').text);
  assert.equal(tag, `Kaya toast + Kopi O · ${rm(byId('kaya-toast').price + byId('kopi-o').price)}`);
});

test('page: a skip link to main, shown on focus', () => {
  const first = root.querySelector('body').childNodes.find((n) => n.nodeType === 1);
  assert.equal(first.tagName, 'A');
  assert.equal(first.getAttribute('href'), '#main');
  assert.equal(first.classList.contains('skip'), true);
  assert.equal(squash(first.text), 'Skip to content');
  assert.equal(root.querySelector('main').id, 'main');
  assert.match(css, /\.skip\s*\{[^}]*position:\s*absolute[^}]*top:\s*-\d+px/);
  assert.match(css, /\.skip:focus\s*\{\s*top:\s*\d+px/);
});

test('page: the order ticket says "Pick-up:" and its number can take focus', () => {
  const t = root.querySelector('#order-ticket .ticket');
  assert.match(squash(t.text), /Pick-up: \S/);
  assert.doesNotMatch(squash(t.text), /Pick up at/);
  assert.equal(t.querySelector('[data-slot="number"]').getAttribute('tabindex'), '-1');
});

// ---- Task 4: demos/cafe/ui.js source guards ----
const ui = () => read('demos/cafe/ui.js');

test('ui.js: the order status line has its own class (not the 3D viewer\'s .stage)', () => {
  const src = ui();
  assert.doesNotMatch(src, /['"`.]stage\b/);
  assert.match(src, /order-stage/);
});

test('ui.js: placing an order moves focus to the ticket number; a stale pick-up time is re-listed and explained', () => {
  const src = ui();
  const place = src.slice(src.indexOf('function placeOrder'), src.indexOf('placeBtn.addEventListener'));
  assert.match(place, /const (\w+) = \$\('\[data-slot="number"\]', ticket\);[\s\S]*\b\1\.focus\(\)/);
  assert.match(place, /pickupOk\(/);
  assert.match(place, /renderPickup\(\)/);
  assert.match(place, /pickupLabel\(/);
  assert.doesNotMatch(place, /pickupTimes\(/, 'the ticket uses the day the visitor saw');
});

test('ui.js: imports the open-now and logic modules and calls initTags', () => {
  const src = ui();
  assert.match(src, /from '\.\.\/open-now\.js'/);
  assert.match(src, /from '\.\/logic\.js'/);
  assert.match(src, /from '\.\.\/tags\.js'/);
  assert.match(src, /initTags\(\)/);
  assert.match(src, /openStatus\(HOURS, myNow\(\)\)/);
});

test('ui.js: no network calls and no storage of its own', () => {
  const src = ui().replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(src, /\bfetch\s*\(/);
  assert.doesNotMatch(src, /XMLHttpRequest/);
  assert.doesNotMatch(src, /sendBeacon/);
  assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB|document\.cookie/);
});

test('ui.js: timers are cleared on a new order or ticket', () => {
  const src = ui();
  assert.match(src, /clearTimeout/);
  assert.match(src, /clearInterval/);
  assert.match(src, /setInterval\([^)]*3000\)/s);
});

test('ui.js: tickets are written by text only, inside role="status" nodes', () => {
  const src = ui().replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(src, /innerHTML|insertAdjacentHTML|outerHTML/);
  for (const id of ['order-ticket', 'queue-ticket', 'gift-done']) {
    assert.match(src, new RegExp(`#${id}\\b`), id);
    assert.match(html, new RegExp(`id="${id}"[^>]*role="status"`), `${id} is a status node`);
  }
  assert.match(src, /textContent/);
});

test('ui.js: opens the dialog from [data-order] and Add buttons, and keeps focus manners', () => {
  const src = ui();
  assert.match(src, /\[data-order\]/);
  assert.match(src, /showModal\(\)/);
  assert.match(src, /preventDefault\(\)/);
  assert.match(src, /\.focus\(\)/);
  assert.match(src, /ArrowRight/);
  assert.match(src, /Home/);
  assert.match(src, /aria-selected/);
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /cateringMailto/);
  assert.match(src, /giftProblems/);
  assert.match(src, /giftCode/);
});

test('ui.js: no role="alert"; a catering problem is described on its field, which takes focus', () => {
  const src = ui();
  assert.doesNotMatch(src, /'alert'|role="alert"/);
  const cater = src.slice(src.indexOf('// ---- Catering'));
  assert.match(cater, /aria-invalid/);
  assert.match(cater, /aria-describedby/);
  assert.match(cater, /\.focus\(\)/);
});

test('header "Order ahead" is hidden below 760px and shown from 760px (specificity matches .btn)', () => {
  const html = read('demos/cafe/index.html');
  assert.match(html, /\.btn\.head-order\s*\{\s*display:\s*none/);
  assert.match(html, /@media[^{]*min-width:\s*760px[^{]*\{[^]*?\.btn\.head-order\s*\{\s*display:\s*inline-flex/);
});

test('order panel: the sheet-head text block takes the free space so the package tag stays on one line', () => {
  const html = read('demos/cafe/index.html');
  assert.match(html, /\.sheet-head > div\s*\{[^}]*flex:\s*1[^}]*min-width:\s*0/);
});

test('isoDayMY / dateOk: today in Malaysia time, past days rejected', async () => {
  const { isoDayMY, dateOk } = await import('../../demos/cafe/logic.js');
  const my = (y, mo, d, h = 12, mi = 0) => new Date(y, mo - 1, d, h, mi); // wall-clock fields are Malaysia time
  assert.equal(isoDayMY(my(2026, 12, 9, 0, 5)), '2026-12-09');
  assert.equal(isoDayMY(my(2026, 12, 9, 23, 59)), '2026-12-09');
  assert.equal(isoDayMY(my(2027, 1, 1, 0, 0)), '2027-01-01');
  assert.equal(dateOk('2026-12-09', my(2026, 12, 9, 23, 59)), true);
  assert.equal(dateOk('2026-12-10', my(2026, 12, 9)), true);
  assert.equal(dateOk('2026-12-08', my(2026, 12, 9, 0, 5)), false);
  assert.equal(dateOk('2026-12-31', my(2027, 1, 1, 0, 0)), false);
});

test('catering form: min date from myNow and a past date is rejected on the date field', () => {
  const src = read('demos/cafe/ui.js');
  const cater = src.slice(src.indexOf('// ---- Catering'));
  assert.match(cater, /elements\.date\.min\s*=\s*isoDayMY\(myNow\(\)\)/);
  assert.match(cater, /Choose today or a later date\./);
  assert.match(cater, /dateOk\(f\.date, myNow\(\)\)/);
});

// ---- small screens: no text under 10 px (map) or 12 px (gift card) ----
const rule = (sel) => css.match(new RegExp(`(?:^|[\\s}])${escapeRe(sel)}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
const sizes = (sel) => [...rule(sel).matchAll(/font-size:\s*([^;]+);?/g)].map((m) => m[1].trim());

test('small screens: gift card words keep at least 12 px however small the card gets', () => {
  for (const sel of ['.gc-label', '.gc-msg', '.gc-names']) {
    const all = sizes(sel);
    assert.ok(all.length >= 1, `${sel} has a font size`);
    const last = all.at(-1);
    assert.match(last, /^max\(12px,\s*[\d.]+cqi\)$/, `${sel}: ${last}`);
    for (const f of all.slice(0, -1)) assert.ok(parseFloat(f) >= 12, `${sel} fallback ${f}`);
  }
});

test('small screens: map labels are page text with a 10 px floor, not SVG text that shrinks with the drawing', () => {
  const fig = root.querySelector('section#visit figure.map');
  assert.equal(fig.querySelectorAll('svg text').length, 0, 'no <text> inside the map drawing');
  const labels = fig.querySelectorAll('.ml').map((x) => squash(x.text));
  assert.deepEqual(labels.sort(), [STREET, 'P', 'Car park', 'Kopi Contoh', 'short walk', 'LRT', 'LRT Taman Contoh', 'N'].sort());
  for (const l of fig.querySelectorAll('.ml')) assert.equal(l.getAttribute('aria-hidden'), 'true', 'the drawing\'s title and description already say it');
  assert.match(sizes('.ml').at(-1), /^max\(10px,/);
  assert.match(rule('.map-draw'), /container-type:\s*inline-size/);
  assert.match(rule('.map-draw'), /position:\s*relative/);
});

test('small screens: under 400 px a tray line puts the price under the dish name, so the name gets the width', () => {
  const m = css.match(/@media \(max-width: 399\.98px\)\s*\{([\s\S]*?)\n    \}/);
  assert.ok(m, 'a max-width 399.98px block');
  const block = m[1];
  const r = (sel) => block.match(new RegExp(`${escapeRe(sel)}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
  assert.match(r('.tray li'), /grid-template-columns:\s*minmax\(0, 1fr\) auto;/);
  assert.match(r('.tray .qty'), /grid-column:\s*2;[^}]*grid-row:\s*1 \/ span 2/);
  assert.match(r('.tray .t-price'), /grid-column:\s*1;[^}]*grid-row:\s*2;[^}]*text-align:\s*left/);
});

test('trayFocusAfter: a removed line hands focus to the line that took its place, else the one above, else nothing', async () => {
  const { trayFocusAfter } = await import('../../demos/cafe/logic.js');
  assert.equal(trayFocusAfter(['a', 'b', 'c'], ['a', 'b', 'c'], 'b'), 'b', 'line still there');
  assert.equal(trayFocusAfter(['a', 'b', 'c'], ['a', 'c'], 'b'), 'c', 'next line moves up');
  assert.equal(trayFocusAfter(['a', 'b', 'c'], ['a', 'b'], 'c'), 'b', 'last line: the one above');
  assert.equal(trayFocusAfter(['a'], [], 'a'), null, 'tray empty');
});

test('ui.js: after a tray change focus lands on a button, never on the plain list', () => {
  const src = ui();
  const tray = src.slice(src.indexOf('function renderTray'), src.indexOf('pickup.addEventListener'));
  assert.doesNotMatch(tray, /:\s*tray\)\.focus/, 'the <ul> cannot take focus');
  assert.match(tray, /trayFocusAfter\(/);
  assert.match(tray, /\$\('\.close', dialog\)/, 'an empty tray hands focus to Close');
});

test('queueSaid: the queue ticket speaks on joining and when the table is ready, not on every countdown step', async () => {
  const { queueSaid } = await import('../../demos/cafe/logic.js');
  assert.match(queueSaid(3, true), /^You joined the queue: 3 groups ahead, about 15 min\./);
  assert.match(queueSaid(1, true), /1 group ahead, about 5 min/);
  assert.equal(queueSaid(2, false), null);
  assert.equal(queueSaid(1, false), null);
  assert.equal(queueSaid(0, false), 'Your table is ready.');
});

test('page + ui.js: the 3-second countdown line is not in the live region; a spoken line changes only through queueSaid', () => {
  const box = root.querySelector('#queue-ticket');
  assert.equal(box.getAttribute('role'), 'status');
  assert.equal(box.querySelector('[data-slot="line"]').getAttribute('aria-hidden'), 'true');
  assert.ok(box.querySelector('.sr-only[data-slot="said"]'), 'a spoken line for screen readers');
  const src = ui();
  const q = src.slice(src.indexOf('// ---- Queue'), src.indexOf('// ---- Gift cards'));
  const writes = [...q.matchAll(/\[data-slot="said"\][^;]*;/g)].map((m) => m[0]);
  assert.ok(writes.length >= 1, 'the spoken line is written');
  for (const w of writes) assert.match(w, /\.textContent = (queueSaid\(ahead, true\)|said);$/, w);
  assert.match(q, /const said = queueSaid\(ahead, false\);\s*if \(said\)/, 'a silent step writes nothing');
  assert.match(q, /queueSaid\(ahead, true\)/, 'on joining');
  assert.match(q, /queueSaid\(ahead, false\)/, 'on each step, which is silent until ready');
});

test('chat: a Malay day name on its own reaches the hours; with another topic word, that topic still wins', () => {
  for (const d of ['isnin', 'selasa', 'rabu', 'khamis', 'jumaat', 'sabtu', 'ahad']) {
    for (const q of [d, `${d}?`, `hari ${d.toUpperCase()} macam mana`]) assert.match(reply(q), /^We're open Monday/, q);
  }
  assert.match(reply('boleh tempah meja hari sabtu?'), /queue/, 'tables');
  assert.match(reply('kopi o hari ahad'), /^Kopi O: RM 3\.50/, 'a dish');
  assert.match(reply('ahad ada wifi?'), new RegExp(escapeRe(FAQ.find((f) => f.id === 'wifi').a.slice(0, 20))), 'wifi');
  assert.doesNotMatch(reply('rabun'), /We're open/, 'whole words only');
  // Review: a day name inside another question is not an hours question.
  for (const q of ['jumaat ni ada kek?', 'sabtu ada durian?', 'isnin ada promo?']) assert.doesNotMatch(reply(q), /^We're open Monday/, q);
  for (const q of ['sabtu ni?', 'hari ahad buka?', 'Jumaat ni macam mana']) assert.match(reply(q), /^We're open Monday/, q);
});
