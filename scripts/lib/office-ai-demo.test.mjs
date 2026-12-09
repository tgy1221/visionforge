// The office assistant demo (demos/office-ai/): the clinic's files, the answer engine and the invoice drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLINIC_SERVICES } from '../../demos/whatsapp/businesses.js';
import { FILES, files, INVOICE, invoiceTotal, money, line, SHOW } from '../../demos/office-ai/files.js';

// ---- Task 1: the clinic's files ----
test('the price list is the clinic data, staff only', () => {
  const prices = FILES.find((f) => f.id === 'prices');
  assert.equal(prices.title, 'Price list');
  assert.equal(prices.note, 'For staff only. Not for advertising.');
  assert.deepEqual(prices.lines.slice(0, 3).map((l) => l.text), CLINIC_SERVICES.map((s) => `${s.name}: from RM ${s.from}`));
  assert.equal(prices.lines.at(-1).text, 'The dentist confirms the price before any treatment.');
});

test('policies and handbook hold the facts in the spec', () => {
  const t = (id) => FILES.find((f) => f.id === id).lines.map((l) => l.text).join(' ');
  for (const s of ['Monday to Saturday, 9am to 6pm', 'Sundays and public holidays', '15 minutes', '24 hours', 'cash, card or online transfer']) {
    assert.ok(t('policies').includes(s), s);
  }
  for (const s of ['14 days of annual leave', '2 weeks ahead', 'leave form', 'MC', 'same day', 'steriliser log', 'before 9am']) {
    assert.ok(t('handbook').includes(s), s);
  }
});

test('the invoice adds up and is due 30 days after its date', () => {
  assert.equal(invoiceTotal(), INVOICE.items.reduce((s, i) => s + i.qty * i.each, 0));
  assert.equal(money(invoiceTotal()), 'RM 710.00');
  assert.equal(INVOICE.items.length, 3);
  const d = new Date(`${INVOICE.date} UTC`);
  d.setUTCDate(d.getUTCDate() + 30);
  assert.equal(d.toISOString().slice(0, 10), '2026-12-31');
  assert.equal(INVOICE.due, '31 Dec 2026');
  const inv = FILES.find((f) => f.id === 'invoice');
  assert.equal(inv.image, true);
  assert.ok(inv.lines.some((l) => l.text === 'Total: RM 710.00'));
});

test('line ids are unique, and the invoice switch hides the invoice', () => {
  const ids = FILES.flatMap((f) => f.lines.map((l) => l.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(files({ ...SHOW, invoice: false }).map((f) => f.id), ['prices', 'policies', 'handbook']);
  assert.equal(files().length, 4);
  assert.throws(() => line('prices', 'nope'));
});

// ---- Task 2: the answer engine ----
import { answer, chips, CLINICAL_TEXT, NOT_FOUND_TEXT } from '../../demos/office-ai/engine.js';

const nums = (s) => new Set(String(s).match(/\d+(?:\.\d+)?/g) ?? []);
const cited = (a) => a.lines.map((id) => line(a.source, id)).join(' ');
const ASKED = [
  ...chips().map((c) => c.ask), 'how much is a filling', 'scaling cost', 'price list', 'when do we close',
  'can patients pay by card?', 'draft a reply about cancelling', 'balas dalam BM: pesakit lewat', 'steriliser log',
  'when is the invoice due?', 'cuti sakit macam mana?', 'reply to a patient asking the whitening price',
];

test('the four suggestions, in order', () => {
  assert.deepEqual(chips().map((c) => c.label), [
    'What do we charge for whitening?', 'Reply in BM: a patient asks if we open on Sunday', 'Summarise the leave rules', 'Read the supplier invoice',
  ]);
  for (const c of chips()) assert.equal(c.ask, c.label);
});

test('each suggestion gets its kind of answer', () => {
  const [w, bm, leave, inv] = chips().map((c) => answer(c.ask));
  assert.deepEqual([w.kind, w.source, w.lines], ['answer', 'prices', ['p-whitening', 'p-confirm']]);
  assert.match(w.text, /RM 600/);
  assert.deepEqual([bm.kind, bm.source], ['draft', 'policies']);
  assert.match(bm.text, /Ahad/);
  assert.deepEqual([leave.kind, leave.source, leave.text.split('\n').length], ['answer', 'handbook', 3]);
  assert.equal(inv.kind, 'table');
  assert.deepEqual(inv.rows.find((r) => r[0] === 'Total'), ['Total', 'RM 710.00']);
  assert.deepEqual(inv.rows.find((r) => r[0] === 'Supplier'), ['Supplier', 'Bekalan Contoh Sdn Bhd']);
});

test('guard: every number and weekday in an answer is in the lines it cites', () => {
  for (const q of ASKED) {
    const a = answer(q);
    assert.ok(a.source && a.lines.length, q);
    const have = nums(cited(a));
    for (const n of nums(a.text + ' ' + (a.rows ?? []).flat().join(' '))) assert.ok(have.has(n), `${q}: ${n}`);
    for (const d of a.text.match(/\b\w+day\b/g) ?? []) assert.ok(cited(a).includes(d.replace(/s$/, '')), `${q}: ${d}`);
  }
});

test('replies meant for patients never carry a price', () => {
  for (const q of ASKED) {
    const a = answer(q);
    if (a.kind === 'draft') assert.doesNotMatch(a.text, /RM\s?\d/, q);
  }
  const p = answer('reply to a patient asking the whitening price');
  assert.equal(p.kind, 'answer');
  assert.doesNotMatch(p.text, /RM\s?\d/);
  assert.deepEqual(p.lines, ['p-confirm']);
});

test('medical questions go to the dentists', () => {
  for (const q of ['is my tooth infected?', 'which antibiotic should the patient take?', 'does whitening hurt?', 'patient has a swollen gum, what is it?']) {
    assert.deepEqual(answer(q), { kind: 'clinical', text: CLINICAL_TEXT, source: null, lines: [] }, q);
  }
  assert.equal(CLINICAL_TEXT, "That's a question for the dentists. The assistant doesn't give medical advice.");
});

test('not in the files: never a guess (Review Focus 4)', () => {
  assert.equal(NOT_FOUND_TEXT, "I can't find that in the clinic's files. Ask the clinic manager.");
  for (const q of ["What is Nurul's salary?", "What is Ahmad's phone number?", 'patient record for Siti', 'Do we sell braces?', 'parking', 'what time is lunch', 'pukul berapa rehat?', 'x'.repeat(300)]) {
    assert.deepEqual(answer(q), { kind: 'notfound', text: NOT_FOUND_TEXT, source: null, lines: [] }, q);
  }
});

test('empty, punctuation or a greeting gets a prompt', () => {
  for (const q of ['', '   ', '???', 'hi', 'Hello!']) assert.equal(answer(q).kind, 'prompt', JSON.stringify(q));
  assert.equal(answer('hi, what do we charge for whitening?').source, 'prices');
  assert.equal(answer('can I apply for leave later?').source, 'handbook');
});

test('noisy and mixed-language input (Review Focus 2)', () => {
  for (const q of ['WHITENING PRICE??', 'whitening 🙂 how much', 'berapa harga whitening?']) {
    assert.deepEqual(answer(q).lines, ['p-whitening', 'p-confirm'], q);
  }
  assert.deepEqual(answer('price list').lines, ['p-checkup', 'p-fillings', 'p-whitening', 'p-confirm']);
});

test('Malay words that collide (Review Focus 3)', () => {
  assert.deepEqual(answer('cuti sakit macam mana?').lines, ['h-mc']);
  assert.deepEqual(answer('buka cuti umum?').lines, ['o-hours', 'o-closed']);
  assert.deepEqual(answer('pukul berapa buka?').lines, ['o-hours', 'o-closed']);
  assert.deepEqual(answer('berapa hari cuti tahunan?').lines, ['h-leave', 'h-apply', 'h-mc']);
  assert.doesNotMatch(answer('which is the closest branch').text, /Monday/);
});

test('the switches: no BM, no invoice', () => {
  const off = { bm: false, invoice: false };
  assert.deepEqual(chips(off).map((c) => c.label), [
    'What do we charge for whitening?', 'Draft a reply: a patient asks if we open on Sunday', 'Summarise the leave rules',
  ]);
  const d = answer('Reply in BM: a patient asks if we open on Sunday', off);
  assert.equal(d.kind, 'draft');
  assert.match(d.text, /Sunday/);
  assert.doesNotMatch(d.text, /Ahad/);
  assert.equal(answer('Read the supplier invoice', off).kind, 'notfound');
  assert.doesNotMatch(answer('', off).text, /invoice/);
});

// ---- Task 3: the invoice drawing ----
import { invoiceSvg } from '../../demos/office-ai/invoice.js';

test('the invoice drawing is labelled, made up, and marks only the cited lines', () => {
  const svg = invoiceSvg(INVOICE, ['i-total', 'i-due']);
  for (const s of ['role="img"', '<title', 'Bekalan Contoh Sdn Bhd', 'BC-1207', 'RM 710.00', '31 Dec 2026', 'made-up invoice']) assert.ok(svg.includes(s), s);
  assert.deepEqual([...svg.matchAll(/class="mark" data-line="([^"]+)"/g)].map((m) => m[1]), ['i-total', 'i-due']);
  assert.doesNotMatch(invoiceSvg(), /class="mark"/);
});

test('the invoice drawing: no text runs into another, and the stamp covers no text', () => {
  const svg = invoiceSvg(INVOICE, []);
  const width = Number(svg.match(/viewBox="0 0 (\d+)/)[1]);
  // Monospace: each character is 0.6 em wide.
  const boxes = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"([^>]*)>([^<]*)<\/text>/g)].map(([, x, y, attrs, s]) => {
    const size = Number(attrs.match(/font-size="(\d+)"/)?.[1] ?? 13);
    const w = s.replace(/&amp;/g, '&').length * 0.6 * size;
    const anchor = attrs.match(/text-anchor="(\w+)"/)?.[1] ?? 'start';
    const left = anchor === 'end' ? +x - w : anchor === 'middle' ? +x - w / 2 : +x;
    return { s, left, right: left + w, top: +y - size, bottom: +y + 3, stamp: s === 'made-up invoice' };
  });
  const overlap = (a, b) => a.left < b.right + 6 && b.left < a.right + 6 && a.top < b.bottom && b.top < a.bottom;
  for (const b of boxes) assert.ok(b.left >= 0 && b.right <= width, `"${b.s}" runs off the page`);
  const stampRect = svg.match(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" rx="4" fill="none"/).slice(1).map(Number);
  const stamp = { left: stampRect[0], right: stampRect[0] + stampRect[2], top: stampRect[1], bottom: stampRect[1] + stampRect[3] };
  for (let i = 0; i < boxes.length; i++) {
    if (!boxes[i].stamp) assert.ok(!overlap(boxes[i], stamp), `stamp covers "${boxes[i].s}"`);
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxes[i].stamp || boxes[j].stamp) continue;
      assert.ok(!overlap(boxes[i], boxes[j]), `"${boxes[i].s}" runs into "${boxes[j].s}"`);
    }
  }
});

// ---- Final review: everyday questions that must not get an answer from the wrong file ----
const EXPECT = [
  // Private or missing facts: "not in the files", never a price or a policy (Review Focus 4).
  ...["how much does Dr Aina earn?", 'how much do nurses make', 'what is my pay?', 'staff pay', 'pay day', 'pay rise',
    "show me today's patient list", 'patient list', 'how much does patient Ali owe?', "Siti's bill", 'patient bill',
    'how much are braces?', "what's the price of braces?", 'how much is a root canal?', 'implant cost', 'consultation fee',
    'patient feedback', 'how do I log in to the computer', 'check if Dr Aina is free', 'clean the room', 'fill in the form',
    'loyalty card', 'transfer patient to another clinic', 'who is the cashier', 'open the door', 'open the till',
    'what time can I leave today', 'patient wants to leave a review', 'annual dinner', 'do we have masks in stock',
    'supplier address'].map((q) => [q, 'notfound']),
  // Medical questions about a named treatment go to the dentists.
  ...['is whitening safe for pregnant women?', 'can whitening damage teeth', 'sensitive teeth after whitening',
    'pregnant patient whitening', 'can patient eat after a filling'].map((q) => [q, 'clinical']),
  // Sick leave in Malay or English, even when the words are apart (Review Focus 3).
  ...['saya sakit, boleh ambil cuti?', 'saya sakit nak cuti', "I'm sick can I take leave", 'I feel sick, can I go home?'].map((q) => [q, 'answer', ['h-mc']]),
  // "bukan" ("…, right?") is not "buka" (open).
  ['cuti tahunan 14 hari, bukan?', 'answer', ['h-leave', 'h-apply', 'h-mc']],
  ['harga whitening RM 600, bukan?', 'answer', ['p-whitening', 'p-confirm']],
  ['steriliser log kena isi sebelum 9 pagi, bukan?', 'answer', ['h-steriliser']],
  // Small talk gets the prompt, not "I can't find that".
  ...['thanks', 'ok', 'hi there', 'bye', 'thank you'].map((q) => [q, 'prompt']),
  // Still answered.
  ['how much do we owe the supplier', 'table'],
  ['do we take card?', 'answer', ['o-pay']],
  ['is the clinic open on Saturday?', 'answer', ['o-hours', 'o-closed']],
  ['can I take leave next week?', 'answer', ['h-leave', 'h-apply', 'h-mc']],
  ['how much is a check-up?', 'answer', ['p-checkup', 'p-confirm']],
];

test('everyday questions land on the right answer, or on "not in the files"', () => {
  const wrong = [];
  for (const [q, kind, lines] of EXPECT) {
    const a = answer(q);
    if (a.kind !== kind || (lines && JSON.stringify(a.lines) !== JSON.stringify(lines))) wrong.push(`${q} → ${a.kind} ${a.lines.join(',')}`);
  }
  assert.deepEqual(wrong, []);
});
