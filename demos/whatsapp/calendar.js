// Days, time slots and formatting for the WhatsApp demo. Pure: it never reads the clock.
// `now` is a wall-clock Date (the page passes Malaysia time); local getters are used throughout.
// `hours` has 7 entries indexed by getDay() (0 = Sunday): null when closed, else [openMin, closeMin].

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');

/** 450 → "7:30am", 600 → "10am", 720 → "12pm". */
export function fmtTime(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${pad(m)}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

/** "Wed 9 Dec". */
export const fmtDay = (d) => `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** "2026-12-09". */
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Bookable start times (minutes) on `day`: from opening to `close - lastGap`, every `every` minutes;
 *  on `now`'s own day, only those at least `lead` minutes away. */
export function slots(hours, day, now, { every, lead, lastGap }) {
  const open = hours[day.getDay()];
  if (!open) return [];
  const sameDay = isoDay(day) === isoDay(now);
  const earliest = sameDay ? now.getHours() * 60 + now.getMinutes() + lead : -Infinity;
  const out = [];
  for (let m = open[0]; m <= open[1] - lastGap; m += every) if (m >= earliest) out.push(m);
  return out;
}

/** The next `n` days from today that are open, not a listed holiday, and still have a slot
 *  (a free one, when `opts.skipTaken` is set). */
export function openDays(hours, holidays, now, opts, n = 5) {
  const out = [];
  for (let i = 0; out.length < n && i < 60; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (holidays.includes(isoDay(day))) continue;
    const s = slots(hours, day, now, opts);
    if (opts.skipTaken ? s.some((m) => !taken(day, m)) : s.length) out.push(midnight(day));
  }
  return out;
}

/** Example "already booked" slots, fixed by the date and hour so tests can predict them. */
export const taken = (day, min) => (day.getDate() + Math.floor(min / 60)) % 3 === 0;
