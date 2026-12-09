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
