// The made-up supplier invoice, drawn in code as if it were a scanned page. The lines the assistant used are
// marked behind the text. Pure: returns SVG markup.
import { INVOICE, money, invoiceTotal } from './files.js';

// Page width and the right edges of the two number columns.
const W = 440;
const QTY = 290;
const AMOUNT = 416;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * @param {typeof INVOICE} inv
 * @param {string[]} marked line ids to mark (e.g. ['i-total'])
 */
export function invoiceSvg(inv = INVOICE, marked = []) {
  const rows = [
    { id: 'i-supplier', y: 48, cells: [[24, inv.supplier, 'b big']] },
    { id: 'i-number', y: 96, cells: [[24, 'Invoice no.'], [150, inv.number, 'b']] },
    { id: 'i-date', y: 120, cells: [[24, 'Date'], [150, inv.date, 'b']] },
    ...inv.items.map((it, i) => ({
      id: it.id,
      y: 184 + i * 26,
      cells: [[24, it.name], [QTY, `${it.qty} × ${money(it.each)}`, 'end'], [AMOUNT, money(it.qty * it.each), 'end']],
    })),
    { id: 'i-total', y: 184 + inv.items.length * 26 + 22, cells: [[24, 'Total', 'b'], [AMOUNT, money(invoiceTotal(inv)), 'b end']] },
    { id: 'i-due', y: 184 + inv.items.length * 26 + 52, cells: [[24, `Due ${inv.due} (${inv.dueDays} days)`]] },
  ];
  const marks = rows.filter((r) => marked.includes(r.id))
    .map((r) => `<rect class="mark" data-line="${esc(r.id)}" x="16" y="${r.y - 17}" width="${W - 32}" height="24" rx="4"/>`);
  const text = rows.flatMap((r) => r.cells.map(([x, t, cls = '']) =>
    `<text x="${x}" y="${r.y}"${cls.includes('end') ? ' text-anchor="end"' : ''}${cls.includes('b') ? ' font-weight="700"' : ''}${cls.includes('big') ? ' font-size="17"' : ''}>${esc(t)}</text>`));
  const ruleY = 184 + inv.items.length * 26 - 8;
  const label = `Supplier invoice from ${inv.supplier}, ${inv.number}, total ${money(invoiceTotal(inv))}, due ${inv.due} (a made-up invoice)`;
  return [
    `<svg role="img" aria-labelledby="invoice-title" viewBox="0 0 ${W} ${ruleY + 112}" xmlns="http://www.w3.org/2000/svg" font-family="ui-monospace, Menlo, monospace" font-size="13" fill="#1c1917">`,
    `<title id="invoice-title">${esc(label)}</title>`,
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${ruleY + 111}" fill="#fffdf8" stroke="#d6d3cc"/>`,
    ...marks,
    `<text x="24" y="70" font-size="11" fill="#57534e">Taman Contoh, Selangor</text>`,
    `<text x="24" y="160" font-size="11" fill="#57534e">Item</text><text x="${QTY}" y="160" font-size="11" fill="#57534e" text-anchor="end">Qty × price</text><text x="${AMOUNT}" y="160" font-size="11" fill="#57534e" text-anchor="end">Amount</text>`,
    `<line x1="24" x2="${AMOUNT}" y1="${ruleY}" y2="${ruleY}" stroke="#a8a29e"/>`,
    ...text,
    `<g transform="rotate(-8 358 95)"><rect x="292" y="82" width="132" height="26" rx="4" fill="none" stroke="#b91c1c" stroke-width="1.5"/><text x="358" y="100" text-anchor="middle" font-size="12" font-weight="700" fill="#b91c1c">made-up invoice</text></g>`,
    '</svg>',
  ].join('');
}
