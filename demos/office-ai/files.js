// The made-up Klinik Gigi Contoh's own files, shown in full on the demo page. The assistant answers only from these
// lines, and every answer names the lines it used. Prices come from the clinic data the WhatsApp demo uses, so the
// two demos never disagree; they are for staff only (the clinic's public pages show no prices).
import { CLINIC_SERVICES } from '../whatsapp/businesses.js';

/** Claims that wait for the model test: switch one off and its suggestion, file and answers go with it. */
export const SHOW = { bm: true, invoice: true };

/** A made-up supplier invoice; `each` is in sen. */
export const INVOICE = {
  supplier: 'Bekalan Contoh Sdn Bhd',
  number: 'BC-1207',
  date: '1 Dec 2026',
  due: '31 Dec 2026',
  dueDays: 30,
  items: [
    { id: 'i-gloves', name: 'Nitrile gloves', qty: 10, unit: 'boxes', each: 1800 },
    { id: 'i-masks', name: 'Face masks', qty: 20, unit: 'boxes', each: 950 },
    { id: 'i-filling', name: 'Filling material', qty: 4, unit: 'kits', each: 8500 },
  ],
};

/** RM with two decimals, from sen. */
export const money = (sen) => `RM ${(sen / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const invoiceTotal = (inv = INVOICE) => inv.items.reduce((sum, i) => sum + i.qty * i.each, 0);

const SERVICE_LINE_ID = { checkup: 'p-checkup', fillings: 'p-fillings', whitening: 'p-whitening' };

export const FILES = [
  {
    id: 'prices',
    title: 'Price list',
    note: 'For staff only. Not for advertising.',
    lines: [
      ...CLINIC_SERVICES.map((s) => ({ id: SERVICE_LINE_ID[s.id], text: `${s.name}: from RM ${s.from}` })),
      { id: 'p-confirm', text: 'The dentist confirms the price before any treatment.' },
    ],
  },
  {
    id: 'policies',
    title: 'Clinic policies',
    lines: [
      { id: 'o-hours', text: 'Open Monday to Saturday, 9am to 6pm.' },
      { id: 'o-closed', text: 'Closed on Sundays and public holidays.' },
      { id: 'o-late', text: 'More than 15 minutes late may mean a new appointment.' },
      { id: 'o-cancel', text: "Please give 24 hours' notice to cancel." },
      { id: 'o-pay', text: 'Payment by cash, card or online transfer.' },
    ],
  },
  {
    id: 'handbook',
    title: 'Staff handbook',
    lines: [
      { id: 'h-leave', text: '14 days of annual leave a year.' },
      { id: 'h-apply', text: 'Apply at least 2 weeks ahead on the leave form; the manager approves.' },
      { id: 'h-mc', text: 'On medical leave, send the MC to the manager the same day.' },
      { id: 'h-steriliser', text: 'Fill in the steriliser log every morning before 9am.' },
    ],
  },
  {
    id: 'invoice',
    title: 'Supplier invoice',
    image: true,
    lines: [
      { id: 'i-supplier', text: `Supplier: ${INVOICE.supplier}` },
      { id: 'i-number', text: `Invoice no.: ${INVOICE.number}` },
      { id: 'i-date', text: `Date: ${INVOICE.date}` },
      ...INVOICE.items.map((i) => ({ id: i.id, text: `${i.name}: ${i.qty} ${i.unit} × ${money(i.each)} = ${money(i.qty * i.each)}` })),
      { id: 'i-total', text: `Total: ${money(invoiceTotal())}` },
      { id: 'i-due', text: `Due: ${INVOICE.due} (${INVOICE.dueDays} days)` },
    ],
  },
];

/** The files the page shows, given the switches. */
export const files = (show = SHOW) => FILES.filter((f) => f.id !== 'invoice' || show.invoice);

/** The text of one line of one file. */
export function line(fileId, lineId) {
  const found = FILES.find((f) => f.id === fileId)?.lines.find((l) => l.id === lineId);
  if (!found) throw new Error(`no line ${fileId}/${lineId}`);
  return found.text;
}
