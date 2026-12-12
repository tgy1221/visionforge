// Pure booking logic for the made-up "Klinik Gigi Contoh": 30-minute cells, example taken slots,
// the visitor's bookings, a calendar file and the front-desk board. No DOM. Dates are local
// (the page passes Malaysia wall-clock time from myNow()).
import { DENTISTS, HOLIDAYS, HOURS, TREATMENTS } from './data.js';

export const STORAGE_KEY = 'kgc-demo-bookings';
const STEP = 30;
const LEAD = 60;
const pad = (n) => String(n).padStart(2, '0');
const treatment = (id) => TREATMENTS.find((t) => t.id === id);
const dentistName = (id) => DENTISTS.find((d) => d.id === id)?.name ?? id;

/** Local "YYYY-MM-DD". */
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const asIso = (day) => (typeof day === 'string' ? day : isoDay(day));
const hoursFor = (day) => (HOLIDAYS.includes(isoDay(day)) ? null : HOURS[day.getDay()]);

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return h >>> 0;
}

/** Example "already booked" half-hours: deterministic, about 1 in 4 per dentist. */
export function exampleTaken(day, min, dentistId) {
  return hash(`${asIso(day)}|${min}|${dentistId}`) % 4 === 0;
}

const FIRST_NAMES = ['Mei', 'Hafiz', 'Siti', 'Arjun', 'Lina', 'Daniel', 'Aisha', 'Kumar', 'Jia', 'Farid', 'Priya', 'Zul'];
const EXAMPLE_TREATMENTS = {
  aina: ['followup', 'toothache'],
  weiling: ['child', 'followup'],
  ravi: ['whitening', 'followup'],
};
// Display-only: the Front desk example days show it, but it is not a bookable treatment.
const EXAMPLE_ONLY = { followup: 'Follow-up visit' };
const exampleName = (id) => EXAMPLE_ONLY[id] ?? treatment(id).name;

/** The example bookings for a day: exactly the taken half-hours, with made-up names. */
export function exampleBookings(day) {
  const iso = asIso(day);
  const out = [];
  for (const d of DENTISTS) {
    for (let min = 540; min < 1080; min += STEP) {
      if (!exampleTaken(iso, min, d.id)) continue;
      const h = hash(`${iso}|${min}|${d.id}|who`);
      const ids = EXAMPLE_TREATMENTS[d.id];
      out.push({
        dentist: d.id,
        min,
        minutes: 30,
        name: `${FIRST_NAMES[h % FIRST_NAMES.length]} Contoh`,
        treatment: ids[(h >>> 8) % ids.length],
      });
    }
  }
  return out;
}

const mineTaken = (iso, min, dentistId, bookings) =>
  bookings.some((b) => {
    if (b.day !== iso || b.dentist !== dentistId) return false;
    const len = treatment(b.treatment)?.minutes ?? STEP;
    return min >= b.min && min < b.min + len;
  });

/** Free start times: every 30 min that the dentist is free for the whole visit. */
export function freeStarts(day, now, treatmentId, dentistId, bookings = []) {
  const t = treatment(treatmentId);
  const hours = hoursFor(day);
  if (!t || !hours) return [];
  const iso = isoDay(day);
  const today = isoDay(now);
  if (iso < today) return [];
  const earliest = iso === today ? now.getHours() * 60 + now.getMinutes() + LEAD : 0;
  const pool = dentistId === 'any' ? t.dentists : t.dentists.filter((id) => id === dentistId);
  const order = DENTISTS.map((d) => d.id).filter((id) => pool.includes(id));
  const out = [];
  for (let min = hours[0]; min + t.minutes <= hours[1]; min += STEP) {
    if (min < earliest) continue;
    const free = order.find((id) => {
      for (let m = min; m < min + t.minutes; m += STEP) {
        if (exampleTaken(iso, m, id) || mineTaken(iso, m, id, bookings)) return false;
      }
      return true;
    });
    if (free) out.push({ min, dentist: dentistId === 'any' ? free : dentistId });
  }
  return out;
}

/** The next `n` open days that still have a free start. */
export function bookDays(now, treatmentId, dentistId, bookings = [], n = 6) {
  const days = [];
  for (let i = 0; i < 90 && days.length < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (freeStarts(d, now, treatmentId, dentistId, bookings).length) days.push(d);
  }
  return days;
}

/** A booking record. `fields.dentist` is a real dentist id (resolve "any" from freeStarts first). */
export function makeBooking(fields, now) {
  const { treatment: tr, dentist, day, min, name, email, who = 'me', child = '', returning = false, note = '' } = fields;
  return {
    id: `kgc-${now.getTime().toString(36)}-${min}`,
    treatment: tr,
    dentist,
    day: asIso(day),
    min,
    name,
    email,
    who,
    child: who === 'child' ? String(child).trim() : '',
    returning,
    note,
    arrived: false,
  };
}

/** Who sits in the chair: the child for a visit booked "for my child", else the person who booked. */
export const patientName = (b) => (b.who === 'child' && b.child ? b.child : b.name);

/** A calendar file (CRLF lines) made in the browser; nothing is sent anywhere. */
export function icsFor(b) {
  const t = treatment(b.treatment);
  const stamp = (min) => `${b.day.replaceAll('-', '')}T${pad(Math.floor(min / 60))}${pad(min % 60)}00`;
  const [y, m, d] = b.day.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 0, b.min - 480));
  const dtstamp = `${utc.getUTCFullYear()}${pad(utc.getUTCMonth() + 1)}${pad(utc.getUTCDate())}T${pad(utc.getUTCHours())}${pad(utc.getUTCMinutes())}00Z`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Klinik Gigi Contoh//Demo//EN',
    'BEGIN:VEVENT',
    `UID:${b.id}@example.com`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;TZID=Asia/Kuala_Lumpur:${stamp(b.min)}`,
    `DTEND;TZID=Asia/Kuala_Lumpur:${stamp(b.min + (t?.minutes ?? STEP))}`,
    `SUMMARY:${t?.name ?? 'Visit'} · Klinik Gigi Contoh (demo)`,
    'LOCATION:Taman Contoh\\, Selangor (made-up)',
    `DESCRIPTION:With ${dentistName(b.dentist)}. A made-up booking for a demo.`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

const valid = (b) =>
  !!b && typeof b === 'object' && typeof b.day === 'string' && typeof b.dentist === 'string' &&
  Number.isFinite(b.min) && !!treatment(b.treatment) && DENTISTS.some((d) => d.id === b.dentist);

/** Saved bookings; any storage problem or bad data gives an empty list. */
export function loadBookings(storage) {
  try {
    const list = JSON.parse(storage.getItem(STORAGE_KEY));
    return Array.isArray(list) ? list.filter(valid) : [];
  } catch {
    return [];
  }
}

export function saveBookings(storage, bookings) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    // private mode or full storage: the demo just forgets
  }
}

/**
 * The front-desk board for a day: one column per dentist, one row per booking (example bookings and the
 * visitor's), earliest first. Free times are not rows.
 */
export function dayBoard(day, bookings = []) {
  const iso = asIso(day);
  return DENTISTS.map((d) => {
    const rows = exampleBookings(iso)
      .filter((b) => b.dentist === d.id)
      .map((b) => ({ min: b.min, minutes: b.minutes, label: `${b.name} · ${exampleName(b.treatment)}`, mine: false, arrived: false }));
    for (const b of bookings) {
      if (b.day !== iso || b.dentist !== d.id) continue;
      const t = treatment(b.treatment);
      rows.push({ min: b.min, minutes: t?.minutes ?? STEP, label: `${patientName(b)} · ${t?.name ?? 'Visit'}`, mine: true, arrived: !!b.arrived, id: b.id });
    }
    rows.sort((a, b) => a.min - b.min);
    return { dentist: d.id, rows };
  });
}
