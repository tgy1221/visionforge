import test from 'node:test';
import assert from 'node:assert/strict';
import { MENU, FAQ, HOURS, GIFT_AMOUNTS } from '../../demos/cafe/data.js';
import { ITEMS } from '../../demos/cafe/menu3d/items.js';
import {
  rm, filterMenu, cartAdd, cartTotal, pickupTimes, orderNumber, queueTicket,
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
