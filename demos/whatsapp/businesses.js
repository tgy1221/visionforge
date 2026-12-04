// The made-up businesses in the WhatsApp demo. Every fact a bot states is listed in that business's `facts`
// (shown on the page as "What the assistant knows"); the café's and the clinic's match their own demo pages.
import { fmtDay, fmtTime, isoDay, openDays, slots, taken } from './calendar.js';
import { money, cartText, cartTotal } from './engine.js';

const H60 = { every: 60, lead: 60, lastGap: 60 };
const P15 = { every: 15, lead: 30, lastGap: 15 };
const pad = (n) => String(n).padStart(2, '0');
const fromIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const dayOptions = (hours, holidays, now) => openDays(hours, holidays, now, H60).map((d) => ({ id: isoDay(d), label: fmtDay(d) }));
const timeOptions = (hours, iso, now, withTaken) => {
  const day = fromIso(iso);
  return slots(hours, day, now, H60).map((m) => {
    const busy = withTaken && taken(day, m);
    return { id: String(m), label: busy ? `${fmtTime(m)} · taken` : fmtTime(m), ...(busy ? { disabled: true } : {}) };
  });
};
const range = (n) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }));

// ---------------------------------------------------------------- Kopi Contoh (café)
const CAFE_HOURS = [[480, 1200], [450, 1080], null, [450, 1080], [450, 1080], [450, 1080], [480, 1200]];
const CAFE_ITEMS = [
  { id: 'kopi-o', name: 'Kopi O', price: 350 },
  { id: 'kaya-toast', name: 'Kaya butter toast', price: 600 },
  { id: 'flat-white', name: 'Flat white', price: 1100 },
  { id: 'eggs', name: 'Half-boiled eggs', price: 450 },
  { id: 'chiffon', name: 'Pandan chiffon', price: 750 },
  { id: 'teh-tarik', name: 'Iced teh tarik', price: 500 },
];
const HAMPER = { name: 'CNY Kopi Hamper', price: 11800, ships: '12 Jan' };
const CAFE_HOURS_TEXT = [
  'Monday 7.30am – 6pm', 'Tuesday closed', 'Wednesday – Friday 7.30am – 6pm', 'Saturday – Sunday 8am – 8pm',
];

const cafe = {
  id: 'cafe',
  name: 'Kopi Contoh',
  kind: 'Café',
  staff: 'Mei, Kopi Contoh team',
  greeting: 'Hi! This is the Kopi Contoh assistant. Ask me anything, or pick an option below.',
  hours: CAFE_HOURS,
  holidays: [],
  facts: [
    { label: 'Menu', lines: CAFE_ITEMS.map((x) => `${x.name} — ${money(x.price)}`) },
    { label: 'CNY hamper', lines: [`${HAMPER.name} — ${money(HAMPER.price)}, pre-order, ships from ${HAMPER.ships}`] },
    { label: 'Hours', lines: CAFE_HOURS_TEXT },
    { label: 'Where', lines: ['Taman Contoh, Selangor (a made-up place)'] },
    { label: 'Note', lines: ['Example prices for this demo.'] },
  ],
  menu: [
    { id: 'menu', label: 'Menu & prices' },
    { id: 'order', label: 'Order for pickup' },
    { id: 'table', label: 'Book a table' },
    { id: 'hamper', label: 'CNY hamper' },
  ],
  intents: [
    { id: 'person', keys: ['person', 'human', 'staff', 'manager', 'boss', 'complain', 'orang'] },
    { id: 'hamper', keys: ['hamper', 'cny', 'chinese new year', 'tahun baru cina', 'gift'] },
    { id: 'table', keys: ['table', 'reserve', 'reservation', 'book', 'tempah', 'meja', 'seat'] },
    { id: 'order', keys: ['order', 'pickup', 'pick up', 'takeaway', 'take away', 'tapau', 'bungkus', 'pesan'] },
    { id: 'hours', keys: ['hour', 'open', 'close', 'buka', 'tutup', 'pukul', 'what time', 'jam'] },
    { id: 'where', keys: ['where', 'address', 'location', 'alamat', 'mana', 'direction', 'map'] },
    {
      id: 'menu',
      keys: ['menu', 'price', 'how much', 'berapa', 'harga', 'kopi', 'coffee', 'toast', 'kaya', 'drink', 'food',
        'makan', 'minum', 'teh', 'egg', 'chiffon', 'cake', 'flat white'],
    },
    { id: 'greet', keys: ['hi', 'hello', 'hai', 'helo', 'hey', 'salam', 'good morning', 'selamat'] },
  ],
  answers: {
    menu: `Our menu: ${CAFE_ITEMS.map((x) => `${x.name} ${money(x.price)}`).join(' · ')}.`,
    hours: "We're open Monday 7.30am to 6pm, closed on Tuesday, Wednesday to Friday 7.30am to 6pm, and Saturday and Sunday 8am to 8pm.",
    where: "We're in Taman Contoh, Selangor (a made-up place for this demo).",
    greet: 'Hi! Ask me about the menu, opening hours or where we are, or order for pickup.',
  },
  flows: {
    order: {
      steps: [
        { key: 'cart', kind: 'cart', ask: 'What would you like?', items: CAFE_ITEMS },
        {
          key: 'time',
          kind: 'pick',
          ask: 'When will you pick it up?',
          options: (ctx, now) => {
            const [day] = openDays(CAFE_HOURS, [], now, P15, 1);
            const today = isoDay(day) === isoDay(now);
            return slots(CAFE_HOURS, day, now, P15).slice(0, 8).map((m) => ({
              id: `${isoDay(day)}T${pad(Math.floor(m / 60))}:${pad(m % 60)}`,
              label: today ? fmtTime(m) : `${fmtDay(day)}, ${fmtTime(m)}`,
            }));
          },
        },
        {
          key: 'ok',
          kind: 'confirm',
          ask: (ctx) => `${cartText(CAFE_ITEMS, ctx.cart)}, total ${money(cartTotal(CAFE_ITEMS, ctx.cart))}, pickup ${when(ctx)}. Place the order?`,
        },
      ],
      done: (ctx, now, chat) => {
        const ref = `K-${1043 + chat.records.filter((r) => r.ref).length}`;
        const items = cartText(CAFE_ITEMS, ctx.cart);
        const total = money(cartTotal(CAFE_ITEMS, ctx.cart));
        return {
          say: [`Done! Order ${ref}: ${items}. Total ${total}. Pickup ${when(ctx)}. Pay at the counter when you collect.`],
          record: { kind: 'order', ref, summary: `${ref} · Pickup · ${items} · ${total} · ${when(ctx)}` },
        };
      },
    },
    table: {
      steps: [
        {
          key: 'party',
          kind: 'pick',
          ask: 'How many people?',
          options: () => [...['2', '3', '4', '5', '6'].map((n) => ({ id: n, label: n })), { id: '7+', label: '7 or more' }],
        },
        { key: 'day', kind: 'pick', ask: 'Which day?', when: (ctx) => ctx.party !== '7+', options: (ctx, now) => dayOptions(CAFE_HOURS, [], now) },
        { key: 'time', kind: 'pick', ask: 'What time?', when: (ctx) => ctx.party !== '7+', options: (ctx, now) => timeOptions(CAFE_HOURS, ctx.day, now, false) },
        {
          key: 'ok',
          kind: 'confirm',
          when: (ctx) => ctx.party !== '7+',
          ask: (ctx) => `A table for ${ctx.party} on ${ctx.dayLabel} at ${ctx.timeLabel}. Shall I book it?`,
        },
      ],
      done: (ctx) => {
        if (ctx.party === '7+') return { say: ["For 7 or more, the team will sort it out with you. I've passed this on."], person: true };
        return {
          say: [`Booked: a table for ${ctx.party} on ${ctx.dayLabel} at ${ctx.timeLabel}. See you then!`],
          record: { kind: 'booking', summary: `Table for ${ctx.party} · ${ctx.dayLabel}, ${ctx.timeLabel}` },
        };
      },
    },
    hamper: {
      steps: [
        {
          key: 'qty',
          kind: 'pick',
          ask: `The ${HAMPER.name} is ${money(HAMPER.price)}, a pre-order that ships from ${HAMPER.ships}. How many?`,
          options: () => range(3),
        },
        { key: 'ok', kind: 'confirm', ask: (ctx) => `${ctx.qty} × ${HAMPER.name}, ${money(HAMPER.price * Number(ctx.qty))}. Confirm the pre-order?` },
      ],
      done: (ctx) => {
        const line = `${ctx.qty} × ${HAMPER.name}`;
        const total = money(HAMPER.price * Number(ctx.qty));
        return {
          say: [
            `Noted: ${line}, ${total}. It's a pre-order and ships from ${HAMPER.ships}.`,
            { kind: 'link', text: 'Finish the pre-order in our online shop (demo)', href: '../shop/#/p/cny-hamper' },
          ],
          record: { kind: 'order', summary: `Hamper pre-order · ${line} · ${total}` },
        };
      },
    },
  },
  examples: [],
};

/** "today at 10:30am", or "Wed 9 Dec, 7:30am" when the pickup is on another day (its label then has a date). */
const when = (ctx) => (ctx.timeLabel.includes(',') ? ctx.timeLabel : `today at ${ctx.timeLabel}`);

export const BUSINESSES = { cafe };
export const BIZ_IDS = Object.keys(BUSINESSES);
