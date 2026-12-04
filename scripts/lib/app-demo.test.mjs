// Logic of the Kopi Contoh app demo (apps/kopi-app/lib): pure modules, tested without React.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { CAFE, MENU, HOURS, START_STAMPS, REWARD, PROMOS, CODE, money } from '../../apps/kopi-app/lib/cafe.js';
import { fmtTime, fmtDay, isoDay, pickupOptions, malaysiaNow } from '../../apps/kopi-app/lib/time.js';
import * as wa from '../../demos/whatsapp/calendar.js';
import { BUSINESSES } from '../../demos/whatsapp/businesses.js';

const cafePage = readFileSync('demos/cafe/index.html', 'utf8');

// ---- Café facts ----
test('every menu item and price is the one on the café page', () => {
  const items = parse(cafePage).querySelectorAll('.item').map((el) => [el.querySelector('b').text, el.querySelector('.price').text]);
  assert.deepEqual(MENU.map((x) => [x.name, money(x.price)]), items);
  assert.deepEqual(MENU.map((x) => x.id), ['kopi-o', 'kaya-toast', 'flat-white', 'eggs', 'chiffon', 'teh-tarik']);
});
test('opening hours are the ones on the café page', () => {
  const toMin = (t) => {
    const [, h, m, ap] = t.match(/(\d+)(?:\.(\d+))?(am|pm)/);
    return ((Number(h) % 12) + (ap === 'pm' ? 12 : 0)) * 60 + Number(m ?? 0);
  };
  const DAY = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
  const expected = Array(7).fill(undefined);
  for (const row of cafePage.matchAll(/<span>([A-Za-z– ]+)<\/span><span>([^<]+)<\/span>/g)) {
    const [from, to = from] = row[1].split(' – ');
    if (!(from in DAY)) continue;
    const times = row[2] === 'Closed' ? null : row[2].split(' – ').map(toMin);
    for (let d = DAY[from]; ; d = (d + 1) % 7) {
      expected[d] = times;
      if (d === DAY[to]) break;
    }
  }
  assert.deepEqual(HOURS, expected);
});
test('café facts: name, place, staff, loyalty, promos and the sign-in code', () => {
  assert.deepEqual(CAFE, { name: 'Kopi Contoh', place: 'Taman Contoh, Selangor', staff: 'Mei, Kopi Contoh team' });
  assert.ok(cafePage.includes(CAFE.place));
  assert.equal(START_STAMPS, 4);
  assert.deepEqual(REWARD, { stamps: 10, items: ['kopi-o', 'teh-tarik'] });
  assert.equal(PROMOS.length, 2);
  assert.equal(PROMOS[0], 'Pandan chiffon 20% off this weekend');
  assert.equal(CODE, '2468');
  assert.equal(money(350), 'RM 3.50');
  assert.equal(money(0), 'RM 0.00');
});

// ---- Time ----
test('date and time words match the WhatsApp demo', () => {
  for (const m of [450, 600, 720, 765, 1080]) assert.equal(fmtTime(m), wa.fmtTime(m));
  const d = new Date(2026, 11, 9);
  assert.equal(fmtDay(d), 'Wed 9 Dec');
  assert.equal(isoDay(d), '2026-12-09');
});
test('pickup on a Tuesday (closed) starts on Wednesday and says so', () => {
  const opts = pickupOptions(new Date(2026, 11, 8, 10, 0));
  assert.equal(opts[0].label, 'Wed 9 Dec, 7:30am');
  assert.equal(opts[0].id, '2026-12-09T07:30');
  assert.equal(opts.length, 8);
});
test('pickup today is at least 30 minutes ahead, every 15 minutes', () => {
  const opts = pickupOptions(new Date(2026, 11, 7, 10, 10));
  assert.deepEqual(opts.slice(0, 3).map((o) => o.label), ['10:45am', '11am', '11:15am']);
});
test('pickup after the last slot moves to the next open day, never past 15 minutes before closing', () => {
  assert.equal(pickupOptions(new Date(2026, 11, 7, 17, 40))[0].label, 'Wed 9 Dec, 7:30am');
  const late = pickupOptions(new Date(2026, 11, 7, 16, 50));
  assert.equal(late.at(-1).label, '5:45pm');
  assert.ok(late.length < 8);
});
test('pickup times are the ones the WhatsApp demo offers for the café', () => {
  const step = BUSINESSES.cafe.flows.order.steps.find((s) => s.key === 'time');
  for (let i = 0; i < 20; i++) {
    const now = new Date(2026, 11, 6 + Math.floor(i / 3), 6 + ((i * 5) % 15), (i * 17) % 60);
    assert.deepEqual(pickupOptions(now), step.options({}, now), String(now));
  }
});
test('malaysiaNow reads Malaysia wall-clock time with local getters', () => {
  const ms = Date.UTC(2026, 11, 7, 2, 0);
  const now = malaysiaNow(ms, new Date(ms).getTimezoneOffset());
  assert.equal(now.getHours(), 10);
  assert.equal(now.getDate(), 7);
});
