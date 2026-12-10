import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DENTISTS, HOLIDAYS, HOURS, PANELS, POLICIES, TREATMENTS } from '../../demos/clinic/data.js';
import {
  bookDays, dayBoard, exampleBookings, exampleTaken, freeStarts, icsFor, loadBookings, makeBooking, saveBookings,
} from '../../demos/clinic/booking.js';
import { reply } from '../../demos/clinic/chat.js';

const wa = readFileSync(new URL('../../demos/whatsapp/businesses.js', import.meta.url), 'utf8');

test('facts agree with the WhatsApp clinic', () => {
  for (const [name, does] of [['Dr. Aina', 'family dentistry'], ['Dr. Wei Ling', "children's dentistry"], ['Dr. Ravi', 'fillings and whitening']]) {
    assert.ok(wa.includes(`name: '${name}', does: ${does.includes("'") ? `"${does}"` : `'${does}'`}`), name);
    assert.equal(DENTISTS.find((d) => d.name === name).does, does);
  }
  assert.ok(wa.includes('const MON_SAT_9_6 = [null, [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080]]'));
  assert.deepEqual(HOURS, [null, ...Array(6).fill([540, 1080])]);
  const list = wa.match(/const CLINIC_HOLIDAYS = (\[.*?\]);/)[1].replaceAll("'", '"');
  assert.deepEqual(HOLIDAYS, JSON.parse(list));
});

test('data: five treatments, no price figure, no banned words', () => {
  assert.equal(TREATMENTS.length, 5);
  const all = JSON.stringify({ TREATMENTS, DENTISTS, PANELS, POLICIES });
  assert.doesNotMatch(all, /\bRM\s?\d|specialist|painless|pain-free|guaranteed|promo|discount|\bbest\b/i);
  assert.ok(PANELS.every((p) => /Contoh/.test(p)));
});

const wed = (h = 8, m = 0) => new Date(2026, 11, 9, h, m);
const taken = (day, min, id) => exampleTaken(day, min, id);

test('exampleTaken is deterministic and about 1 in 4', () => {
  let n = 0, hit = 0;
  for (let d = 1; d <= 28; d++) for (let min = 540; min < 1080; min += 30) for (const x of DENTISTS) {
    n++;
    const t = exampleTaken(`2026-12-${String(d).padStart(2, '0')}`, min, x.id);
    assert.equal(t, exampleTaken(`2026-12-${String(d).padStart(2, '0')}`, min, x.id));
    if (t) hit++;
  }
  assert.ok(hit / n > 0.18 && hit / n < 0.32, String(hit / n));
});

test('exampleBookings lists exactly the taken cells, with made-up names', () => {
  const day = new Date(2026, 11, 9);
  const list = exampleBookings(day);
  const cells = [];
  for (const d of DENTISTS) for (let min = 540; min < 1080; min += 30) if (taken(day, min, d.id)) cells.push(`${d.id}${min}`);
  assert.deepEqual(list.map((b) => `${b.dentist}${b.min}`).sort(), cells.sort());
  for (const b of list) {
    assert.match(b.name, /^[A-Z][a-z]+ Contoh$/);
    assert.equal(b.minutes, 30);
  }
});

test('freeStarts: fillings with Dr. Ravi stay inside hours and avoid taken cells', () => {
  const starts = freeStarts(wed(), wed(), 'fillings', 'ravi', []);
  assert.ok(starts.length > 0);
  for (const { min, dentist } of starts) {
    assert.ok(min >= 540 && min <= 1020);
    assert.equal(dentist, 'ravi');
    assert.ok(!taken(wed(), min, 'ravi') && !taken(wed(), min + 30, 'ravi'));
  }
});
test('freeStarts: same day needs 60 minutes of notice; late evening has none', () => {
  assert.deepEqual(freeStarts(wed(), wed(17, 30), 'checkup', 'any', []), []);
  const s = freeStarts(wed(), wed(11, 0), 'toothache', 'any', []);
  assert.ok(s.every((x) => x.min >= 720));
  assert.deepEqual(freeStarts(new Date(2026, 11, 13), wed(), 'checkup', 'any', []), []);
  assert.deepEqual(freeStarts(new Date(2026, 11, 25), wed(), 'checkup', 'any', []), []);
  assert.deepEqual(freeStarts(wed(), wed(), 'whitening', 'aina', []), []);
});
test('bookDays skips holidays and Sundays', () => {
  const days = bookDays(new Date(2026, 11, 24, 17, 30), 'checkup', 'any', []);
  assert.equal(days.length, 6);
  assert.deepEqual(days.slice(0, 3).map((d) => d.getDate()), [26, 28, 29]);
});

test('double booking: a booked visit blocks every half-hour it covers, and "any" moves to the other dentist', () => {
  const day = wed();
  const ainaStarts = freeStarts(day, day, 'fillings', 'aina', []).map((x) => x.min);
  const raviStarts = freeStarts(day, day, 'fillings', 'ravi', []).map((x) => x.min);
  const s = ainaStarts.find((m) => raviStarts.includes(m));
  assert.ok(s !== undefined, 'a start where both are free');
  const before = freeStarts(day, day, 'fillings', 'any', []).find((x) => x.min === s);
  assert.equal(before.dentist, 'aina');
  const b = makeBooking({ treatment: 'fillings', dentist: 'aina', day: '2026-12-09', min: s, name: 'Nurul Contoh', email: 'nurul@example.com', who: 'me', returning: false, note: '' }, day);
  const after = freeStarts(day, day, 'fillings', 'aina', [b]).map((x) => x.min);
  for (const m of [s - 30, s, s + 30]) assert.ok(!after.includes(m), String(m));
  const any = freeStarts(day, day, 'fillings', 'any', [b]).find((x) => x.min === s);
  assert.equal(any.dentist, 'ravi');
  assert.equal(b.arrived, false);
});

test('malformed saved entries are dropped and never crash', () => {
  const good = makeBooking({ treatment: 'checkup', dentist: 'aina', day: '2026-12-09', min: 600, name: 'Nurul Contoh', email: 'nurul@example.com' }, wed());
  const st = { getItem: () => JSON.stringify([null, 5, {}, { day: '2026-12-09' }, { day: '2026-12-09', dentist: 'aina', min: 600, treatment: 'nope' }, good]) };
  const list = loadBookings(st);
  assert.deepEqual(list, [good]);
  assert.doesNotThrow(() => freeStarts(wed(), wed(), 'checkup', 'any', list));
  assert.doesNotThrow(() => dayBoard(wed(), list));
});

test('storage never throws and round-trips', () => {
  assert.deepEqual(loadBookings({ getItem() { throw new Error('no'); } }), []);
  assert.deepEqual(loadBookings({ getItem: () => '{bad' }), []);
  assert.deepEqual(loadBookings({ getItem: () => null }), []);
  assert.doesNotThrow(() => saveBookings({ setItem() { throw new Error('full'); } }, [{}]));
  const m = new Map();
  const st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const b = makeBooking({ treatment: 'checkup', dentist: 'aina', day: '2026-12-09', min: 600, name: 'Nurul Contoh', email: 'nurul@example.com' }, wed());
  saveBookings(st, [b]);
  assert.ok(m.has('kgc-demo-bookings'));
  assert.deepEqual(loadBookings(st), [b]);
});

test('icsFor makes a calendar file', () => {
  const b = makeBooking({ treatment: 'fillings', dentist: 'ravi', day: '2026-12-09', min: 600, name: 'Nurul Contoh', email: 'nurul@example.com' }, wed());
  const ics = icsFor(b);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Kuala_Lumpur:20261209T100000'));
  assert.ok(ics.includes('SUMMARY:Fillings · Klinik Gigi Contoh (demo)'));
  assert.ok(ics.includes('LOCATION:Taman Contoh\\, Selangor (made-up)'));
  assert.ok(!/[^\r]\n/.test(ics));
  assert.ok(ics.includes('(demo)'));
  assert.equal(ics.split('@').length - 1, 1);
  assert.match(ics.split('\r\n').find((l) => l.includes('@')), /^UID:/);
});

test('dayBoard: three columns, visitor bookings marked mine', () => {
  const day = wed();
  const s = freeStarts(day, day, 'checkup', 'aina', [])[0].min;
  const b = makeBooking({ treatment: 'checkup', dentist: 'aina', day: '2026-12-09', min: s, name: 'Nurul Contoh', email: 'nurul@example.com' }, day);
  const board = dayBoard(day, [b]);
  assert.deepEqual(board.map((c) => c.dentist), ['aina', 'weiling', 'ravi']);
  const mine = board.flatMap((c) => c.rows).filter((r) => r.mine);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].id, b.id);
  assert.equal(mine[0].minutes, 45);
  for (const r of board.flatMap((c) => c.rows).filter((r) => !r.mine)) assert.match(r.label, / Contoh · /);
});

// ---- chat ----
test('chat answers', () => {
  assert.match(reply('dentist yang cakap 中文'), /Dr\. Wei Ling/);
  assert.match(reply('do you take Insurans Contoh'), /^Yes, Insurans Contoh is on our panel list/);
  assert.match(reply('which panels do you take'), /panel list/);
  assert.match(reply('pukul berapa buka'), /Monday to Saturday/);
  assert.match(reply('harga scaling berapa'), /before any treatment/);
  assert.equal(reply('can I pay by transfer'), POLICIES[0]);
  assert.match(reply('what should I bring'), /\bIC\b/);
  assert.match(reply('how do I book'), /Book page/);
  assert.match(reply('is there parking'), /parking/i);
  assert.match(reply('I am late for my visit'), /15 minutes/);
  assert.match(reply('what services do you have'), /Whitening consultation/);
});
test('chat: nothing risky and no invented names', () => {
  const qs = [
    'hi', 'what services do you have', 'how much is whitening', 'berapa harga', 'where are you', 'is there parking', 'can I pay by card',
    'do you take Panel Contoh Sdn Bhd', 'panel list', 'insurance', 'a dentist who speaks tamil', 'mandarin dentist', 'bahasa melayu', 'cantonese',
    'do you see children', 'my child is 3', 'cancel my visit', 'I am late', 'can I book online', 'book a check-up', 'what time do you close',
    'open on sunday', 'is it open on holiday', 'toothache', 'does whitening hurt', 'whitening price', 'best dentist?', 'specialist?', 'is it painless',
    'any discount', 'any promo', 'who is the dentist', 'tell me about Dr. Ravi', 'near the LRT', 'what to bring', 'first visit', 'braces?', 'do you sell cars',
    'gigi saya sakit', 'tempah janji',
  ];
  const names = DENTISTS.map((d) => d.name);
  for (const q of qs) {
    const t = reply(q);
    assert.doesNotMatch(t, /\bRM\s?\d|specialist|painless|pain-free/i, q);
    for (const n of t.match(/Dr\. [A-Z][a-z]+(?: Ling)?/g) ?? []) assert.ok(names.includes(n), `${q}: ${n}`);
    let rest = t;
    for (const p of PANELS) rest = rest.replaceAll(p, '');
    assert.doesNotMatch(rest, /Insurans|Takaful|Jaminan|Kad Kesihatan|Panel Contoh/, q);
  }
});

test('chat: cancel, reschedule and first-visit questions are not hours questions', () => {
  assert.match(reply('can I cancel within 24 hours'), /24 hours' notice/);
  assert.match(reply('can I reschedule to another time'), /Book page/);
  assert.doesNotMatch(reply('can I reschedule to another time'), /Monday to Saturday/);
  assert.match(reply('is this my first time'), /\bIC\b/);
  for (const q of ['what time do you open', 'pukul berapa buka', 'are you open on sunday']) assert.match(reply(q), /Monday to Saturday/, q);
  assert.match(reply('berapa harga'), /before any treatment/);
});
