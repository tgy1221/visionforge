// Days, times and pickup slots for the café. Pure: `now` is passed in (Malaysia wall-clock time,
// read with local getters). Same rules as demos/whatsapp/calendar.js (Metro can't import outside the app).
import { HOURS } from './cafe.js';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
const PICKUP = { every: 15, lead: 30, lastGap: 15 };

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

/** Start times on `day`, every 15 minutes up to 15 minutes before closing; today only from now + 30 minutes. */
function slots(day, now) {
  const open = HOURS[day.getDay()];
  if (!open) return [];
  const earliest = isoDay(day) === isoDay(now) ? now.getHours() * 60 + now.getMinutes() + PICKUP.lead : -Infinity;
  const out = [];
  for (let m = open[0]; m <= open[1] - PICKUP.lastGap; m += PICKUP.every) if (m >= earliest) out.push(m);
  return out;
}

/** Up to `n` pickup times on the first day from today that still has one: { id: "2026-12-09T07:30", label }.
 *  The label is "7:30am" today, "Wed 9 Dec, 7:30am" on another day. */
export function pickupOptions(now, n = 8) {
  for (let i = 0; i < 14; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const s = slots(day, now);
    if (!s.length) continue;
    return s.slice(0, n).map((m) => ({
      id: `${isoDay(day)}T${pad(Math.floor(m / 60))}:${pad(m % 60)}`,
      label: i === 0 ? fmtTime(m) : `${fmtDay(day)}, ${fmtTime(m)}`,
    }));
  }
  return [];
}

/** Why the first pickup times are on a later day, or null when today still has some. */
export function laterDayNote(now) {
  const first = pickupOptions(now)[0];
  if (!first || first.id.startsWith(isoDay(now))) return null;
  const open = HOURS[now.getDay()];
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const why = !open ? 'We are closed today'
    : nowMin < open[1] ? `Too late to order ahead today (we close at ${fmtTime(open[1])})`
      : 'We are closed for the rest of today';
  return `${why}, so these times are for the next day we open.`;
}

/** Malaysia (UTC+8) wall-clock time as a Date to read with local getters. `tzOffsetMin` is
 *  the device's getTimezoneOffset(). */
export const malaysiaNow = (epochMs, tzOffsetMin) => new Date(epochMs + (480 + tzOffsetMin) * 60000);
