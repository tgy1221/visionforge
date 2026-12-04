// Options and price rules for the Kopi Contoh enamel mug configurator (a made-up café). No DOM and no three.js, so
// node can test them (scripts/configurator.test.mjs) and the form works even where 3D can't run.
// Money is in sen (RM 1 = 100 sen), like the café's online shop; the default mug is the shop's RM 29 Abang Tapi mug.

export const BODY = [
  { id: 'cream', label: 'Cream', hex: '#efe4cc' },
  { id: 'pandan', label: 'Pandan green', hex: '#5d8c57' },
  { id: 'kaya', label: 'Kaya yellow', hex: '#e2b545' },
  { id: 'midnight', label: 'Midnight blue', hex: '#26365a' },
];
export const RIM = [
  { id: 'navy', label: 'Navy', hex: '#1d2b57' },
  { id: 'red', label: 'Chilli red', hex: '#b5322a' },
  { id: 'black', label: 'Black', hex: '#1b1b1d' },
];
export const BASE = 2500;   // a plain enamel mug
export const PRINT = 400;   // Abang Tapi, the café's tapir barista, on the front
export const NAME = 800;    // a short name under the print
export const NAME_MAX = 12;
export const QTY = { min: 1, max: 50 };
export const DEFAULTS = Object.freeze({ body: 'cream', rim: 'navy', print: true, name: '', qty: 1 });

export const colour = (list, id) => list.find((c) => c.id === id) ?? list[0];

// the print's ink: dark brown on light enamel, cream on dark enamel (relative luminance, as WCAG works it out)
export function inkFor(hex) {
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18 ? '#f6efe4' : '#2a1a12';
}

export function clampQty(v) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(QTY.max, Math.max(QTY.min, n)) : QTY.min;
}

// What may be printed: letters in any script, digits, single spaces and . ' & - ! — nothing that could be read as
// markup. Control and invisible characters go first (so a line break doesn't become a space), curly apostrophes
// (what a phone keyboard types) become straight ones and any kind of space becomes a space, then at most 12.
export function cleanName(s) {
  const kept = String(s ?? '')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/\p{Zs}/gu, ' ')
    .replace(/[^\p{L}\p{M}\p{N} .'&!-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(kept).slice(0, NAME_MAX).join('').trim();
}

export const discountFor = (qty) => (qty >= 24 ? 15 : qty >= 6 ? 10 : 0);

export function priceOf({ print, name, qty }) {
  const each = BASE + (print ? PRINT : 0) + (cleanName(name) ? NAME : 0);
  const q = clampQty(qty);
  const pct = discountFor(q);
  const eachAfter = Math.round((each * (100 - pct)) / 100);
  return { each, pct, eachAfter, qty: q, total: eachAfter * q };
}

export function formatRM(sen) {
  const [whole, cents] = (sen / 100).toFixed(2).split('.');
  return `RM ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${cents}`;
}

// the "Done" card: every choice in words, as [label, value] rows
export function describe(config) {
  const p = priceOf(config);
  const name = cleanName(config.name);
  return [
    ['Body', colour(BODY, config.body).label],
    ['Rim', colour(RIM, config.rim).label],
    ['Print', config.print ? 'Abang Tapi' : 'No print'],
    ['Name', name || 'None'],
    ['Quantity', `${p.qty} ${p.qty === 1 ? 'mug' : 'mugs'}${p.pct ? `, ${p.pct}% off` : ''}`],
    ['Each', formatRM(p.eachAfter)],
    ['Total', formatRM(p.total)],
  ];
}
