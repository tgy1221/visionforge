// Café demo logic: pure functions, no DOM. Money is in sen.
import { GIFT_AMOUNTS, GIFT_DESIGNS } from './data.js';
import { fmtTime } from '../open-now.js';

export const rm = (sen) => `RM ${(sen / 100).toFixed(2)}`;

const wordStarts = (name, token) => name.toLowerCase().split(/[^a-z0-9]+/).some((w) => w.startsWith(token));

/** Menu after filters. A non-empty q searches every category and ignores cat. */
export function filterMenu(menu, { cat, veg, notSpicy, noEgg, q } = {}) {
  const tokens = (q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return menu.filter((m) => {
    if (tokens.length ? !tokens.every((t) => wordStarts(m.name, t)) : cat && m.cat !== cat) return false;
    return !(veg && !m.veg) && !(notSpicy && m.spicy) && !(noEgg && m.egg);
  });
}

/** New cart {id: qty}. Quantity 0 removes the line; at most 20 of a dish. */
export function cartAdd(cart, id, delta) {
  const qty = Math.max(0, Math.min(20, (cart[id] ?? 0) + delta));
  const next = { ...cart };
  if (qty) next[id] = qty;
  else delete next[id];
  return next;
}

export const cartTotal = (cart, menu) =>
  Object.entries(cart).reduce((sum, [id, qty]) => sum + (menu.find((m) => m.id === id)?.price ?? 0) * qty, 0);

/**
 * After a tray change, the line whose button takes focus: the same line, else the one that moved up into its place,
 * else the one above (it was the last line); null when the tray is empty. `before`/`after` are the cart ids in order.
 */
export function trayFocusAfter(before, after, id) {
  if (after.includes(id)) return id;
  if (!after.length) return null;
  return after[Math.min(Math.max(0, before.indexOf(id)), after.length - 1)];
}

/**
 * Pick-up times (minutes after midnight, every 15 min) from 20 min after now until 30 min before closing.
 * If nothing is left today, the next open day from its opening. `now` is read with local getters.
 */
export function pickupTimes(hours, now) {
  const earliest = Math.ceil((now.getHours() * 60 + now.getMinutes() + 20) / 15) * 15;
  for (let i = 0; i < 8; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const h = hours[day.getDay()];
    if (!h) continue;
    const times = [];
    for (let t = Math.max(h[0], i === 0 ? earliest : 0); t <= h[1] - 30; t += 15) times.push(t);
    if (times.length) return { day, times };
  }
  return { day: now, times: [] };
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** True while `min` on `day` is still one of the pick-up times offered at `now`. */
export function pickupOk(hours, day, min, now) {
  const { day: d, times } = pickupTimes(hours, now);
  return sameDay(d, day) && times.includes(min);
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Today, 7.30am", "Tomorrow, 7.30am" or "Wed 9 Dec, 7.30am". */
export function pickupLabel(day, min, now) {
  const diff = Math.round(
    (Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000,
  );
  const when = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : `${WEEKDAYS[day.getDay()]} ${day.getDate()} ${MONTHS[day.getMonth()]}`;
  return `${when}, ${fmtTime(min)}`;
}

/** Today (or `now`'s day) as YYYY-MM-DD, read with local getters: `now` carries Malaysia wall-clock time (myNow). */
export const isoDayMY = (now) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** True when the YYYY-MM-DD `value` is today or later in Malaysia time. */
export const dateOk = (value, now) => /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= isoDayMY(now);

const pad = (n, w) => String(n).padStart(w, '0');
const seedOf = (now) => Math.floor(now.getTime() / 1000);

export const orderNumber = (now) => `K-${pad(seedOf(now) % 10000, 4)}`;

/**
 * What the queue ticket's live region says: once on joining, once when the table is ready, nothing (null) on the
 * countdown steps in between, so a screen reader does not repeat the ticket every few seconds.
 */
export function queueSaid(ahead, joining) {
  if (ahead <= 0) return 'Your table is ready.';
  if (!joining) return null;
  return `You joined the queue: ${ahead} ${ahead === 1 ? 'group' : 'groups'} ahead, about ${ahead * 5} min. We will say when your table is ready.`;
}

export function queueTicket(now, party) {
  const s = seedOf(now) + party * 7919;
  const ahead = 1 + (s % 4);
  return { code: `A${pad(10 + ((s * 31) % 90), 2)}`, ahead, minutes: ahead * 5 };
}

export function giftCode(now) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ23456789';
  let s = seedOf(now);
  let out = '';
  for (let i = 0; i < 4; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    out += chars[Math.floor(s / 65536) % chars.length];
  }
  return `KC-${out}`;
}

export function giftProblems({ amount, design, to, from, message }) {
  const out = [];
  if (!GIFT_AMOUNTS.includes(amount)) out.push('Choose an amount.');
  if (!GIFT_DESIGNS.includes(design)) out.push('Choose a design.');
  const len = (s) => String(s ?? '').trim().length;
  if (len(to) < 1 || len(to) > 40) out.push('Write who the card is for (up to 40 characters).');
  if (len(from) < 1 || len(from) > 40) out.push('Write who it is from (up to 40 characters).');
  if (String(message ?? '').length > 120) out.push('Keep the message to 120 characters or fewer.');
  return out;
}

export function cateringMailto({ kind, date, people, name, email }) {
  const n = Math.max(10, Math.min(200, Math.round(Number(people)) || 10));
  const lines = [
    'Hello Kopi Contoh,',
    `Kind of event: ${kind}`,
    `Date: ${date}`,
    `People: ${n}`,
    `Name: ${name}`,
    `Email: ${email}`,
  ];
  return `mailto:hello@example.com?subject=Catering%20enquiry&body=${lines.map(encodeURIComponent).join('%0D%0A')}`;
}
