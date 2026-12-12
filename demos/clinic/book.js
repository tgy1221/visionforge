// Klinik Gigi Contoh demo: the booking flow (Patient tab) and Farah's front-desk view (Front desk tab).
// Bookings live only in this browser (localStorage, through booking.js). No network calls: nothing is sent.
import { DENTISTS, FRONT_DESK, HOLIDAYS, HOURS, TREATMENTS } from './data.js';
import {
  bookDays, dayBoard, freeStarts, icsFor, isoDay, loadBookings, makeBooking, saveBookings,
} from './booking.js';
import { fmtTime, myNow } from '../open-now.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const treatmentOf = (id) => TREATMENTS.find((t) => t.id === id);
const dentistOf = (id) => DENTISTS.find((d) => d.id === id);

/** Calm toothache wording; only says "come to the clinic" when the clinic is open today. */
export const toothacheNote = (isOpen) =>
  `For a toothache the first free dentist sees you. If you are in severe pain or your face is swollen, please ${isOpen ? 'come to the clinic or go to a hospital today' : 'see a clinic or a hospital today'} instead of waiting for a slot.`;

// ---------- pure helpers (unit-tested) ----------

export const parseIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** `reason` and `dentist` from a query string; unknown values are ignored. */
export function parseParams(search) {
  const p = new URLSearchParams(search);
  const reason = p.get('reason');
  const dentist = p.get('dentist');
  return {
    reason: TREATMENTS.some((t) => t.id === reason) ? reason : null,
    dentist: DENTISTS.some((d) => d.id === dentist) ? dentist : null,
  };
}

/** Where the flow goes once a reason is known. Toothache is always the first free dentist. */
export function stepAfterReason(reasonId, dentistId) {
  const t = treatmentOf(reasonId);
  if (!t) return { step: 'reason', dentist: null };
  if (reasonId === 'toothache') return { step: 'day', dentist: 'any' };
  if (dentistId && t.dentists.includes(dentistId)) return { step: 'day', dentist: dentistId };
  return { step: 'dentist', dentist: null };
}

/** "Today", "Tomorrow" or "Wed 16 Dec". */
export function dayLabel(day, now) {
  const d = typeof day === 'string' ? parseIso(day) : day;
  const diff = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return shortDay(d);
}
export const shortDay = (d) => `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
/** "Today, Thu 10 Dec" or "Wed 16 Dec". */
export function dayLabelLong(day, now) {
  const d = typeof day === 'string' ? parseIso(day) : day;
  const l = dayLabel(d, now);
  return l === shortDay(d) ? l : `${l}, ${shortDay(d)}`;
}

/** The dentist for a chosen start, re-checked against the given bookings; null if the slot is gone. */
export function resolveSlot(day, now, treatmentId, dentistId, min, bookings, preferred = dentistId) {
  const hit = freeStarts(day, now, treatmentId, dentistId, bookings).find((s) => s.min === min);
  if (!hit) return null;
  if (dentistId === 'any' && preferred && preferred !== 'any') {
    if (freeStarts(day, now, treatmentId, preferred, bookings).some((s) => s.min === min)) return preferred;
  }
  return hit.dentist;
}

/** Put `b` in the list, taking the place of the booking `oldId` (if any). */
export const replaceBooking = (list, b, oldId) => [...list.filter((x) => x.id !== oldId && x.id !== b.id), b];
export const removeBooking = (list, id) => list.filter((x) => x.id !== id);
export const toggleArrived = (list, id) => list.map((b) => (b.id === id ? { ...b, arrived: !b.arrived } : b));

/** The first missing detail on the details form as [field, message], or null. A visit for a child needs the child's name. */
export function detailsProblem({ who, name, child, email }) {
  if (!name?.trim()) return ['name', 'Please type your name.'];
  if (who === 'child' && !child?.trim()) return ['child', "Please type your child's name."];
  if (!/^\S+@\S+\.\S+$/.test(email?.trim() ?? '')) return ['email', 'Please type an email address like nurul@example.com.'];
  return null;
}

/** The next open days (no Sundays or holidays), today included. */
export function openDays(now, n = 6) {
  const out = [];
  for (let i = 0; i < 60 && out.length < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (HOURS[d.getDay()] && !HOLIDAYS.includes(isoDay(d))) out.push(d);
  }
  return out;
}

/**
 * The front desk's day picker: the next 6 open days plus every day the visitor has an upcoming booking on, in date order.
 * The patient flow can offer a day past those 6 (after about 5pm today has no free times), so a booking is never missed.
 */
export function deskDays(now, bookings) {
  const byIso = new Map(openDays(now, 6).map((d) => [isoDay(d), d]));
  for (const b of sortMine(bookings, now)) if (!byIso.has(b.day)) byIso.set(b.day, parseIso(b.day));
  return [...byIso.keys()].sort().map((k) => byIso.get(k));
}

/** One column per dentist, rows earliest first; the visitor's rows carry `returning` for the "New / Returning" badge. */
export function deskColumns(day, bookings) {
  return dayBoard(day, bookings).map((col) => ({
    dentist: col.dentist,
    rows: col.rows.map((r) => {
      const i = r.label.indexOf(' · ');
      const own = r.mine ? bookings.find((b) => b.id === r.id) : null;
      return {
        min: r.min, minutes: r.minutes, patient: r.label.slice(0, i), treatment: r.label.slice(i + 3),
        mine: r.mine, arrived: r.arrived, id: r.id, returning: !!own?.returning,
      };
    }),
  }));
}

/** Every start from opening to closing minus the visit, same-day ones at least an hour ahead; `free` is false for taken ones. */
export function allStarts(day, now, treatmentId, dentistId, bookings = []) {
  const t = treatmentOf(treatmentId);
  const hours = HOURS[day.getDay()];
  if (!t || !hours || HOLIDAYS.includes(isoDay(day))) return [];
  const free = new Set(freeStarts(day, now, treatmentId, dentistId, bookings).map((s) => s.min));
  const earliest = isoDay(day) === isoDay(now) ? now.getHours() * 60 + now.getMinutes() + 60 : 0;
  const out = [];
  for (let min = hours[0]; min + t.minutes <= hours[1]; min += 30) {
    if (min >= earliest) out.push({ min, free: free.has(min) });
  }
  return out;
}

/** The visitor's bookings from today on, by day and then by start time. */
export const sortMine = (list, now) =>
  list.filter((b) => b.day >= isoDay(now)).sort((a, b) => a.day.localeCompare(b.day) || a.min - b.min);

/** Is the clinic still open at some point today? */
export function openToday(now) {
  const h = HOURS[now.getDay()];
  return !!h && !HOLIDAYS.includes(isoDay(now)) && now.getHours() * 60 + now.getMinutes() < h[1];
}

/** A storage that never throws: if the real one fails, this visit keeps its bookings in memory. */
export function makeStore(real) {
  let mem = null;
  let failed = false;
  return {
    get failed() { return failed; },
    getItem(k) {
      if (failed) return mem;
      try { return real.getItem(k); } catch { failed = true; return mem; }
    },
    setItem(k, v) {
      mem = v;
      if (failed) return;
      try { real.setItem(k, v); } catch { failed = true; }
    },
  };
}

// ---------- the page ----------

function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids) if (kid != null) node.append(kid);
  return node;
}

function init() {
  const app = document.getElementById('book-app');
  const patientPanel = document.getElementById('panel-patient');
  const deskPanel = document.getElementById('panel-desk');
  const statusNode = document.getElementById('book-status');
  if (!app || !patientPanel || !deskPanel) return;

  let real = null;
  try { real = window.localStorage; } catch { real = null; }
  const store = makeStore(real ?? { getItem() { throw new Error('no storage'); }, setItem() { throw new Error('no storage'); } });
  const load = () => loadBookings(store);
  const save = (list) => saveBookings(store, list);
  const setStatus = (text) => { statusNode.textContent = text; };

  const params = parseParams(window.location.search);
  const state = {
    step: 'reason', history: [], reason: null, dentist: null, day: null, min: null, pickedDentist: null,
    name: 'Nurul Contoh', email: 'nurul@example.com', note: '', who: 'me', child: '', returning: false,
    booking: null, editing: null, confirmingCancel: false, mismatch: null, deskDay: null,
  };
  let presetDentist = params.dentist; // from ?dentist=; used once, by the first reason that is chosen

  // ----- tabs -----
  const tabs = [...app.querySelectorAll('[role="tab"]')];
  function selectTab(tab, focus) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
    if (tab.id === 'tab-desk') renderDesk();
  }
  for (const t of tabs) {
    t.addEventListener('click', () => selectTab(t, false));
    t.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(t);
      const to = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      selectTab(tabs[to], true);
    });
  }

  // ----- patient flow -----
  const STEP_TITLES = {
    reason: 'What is the visit for?', dentist: 'Which dentist?', day: 'Which day?', time: 'Which time?', details: 'Your details',
    confirm: 'Check and confirm',
  };
  let focusNext = false;
  let quiet = false; // the first screen must not steal focus

  function go(step) {
    state.history.push(state.step);
    state.step = step;
    focusNext = !quiet;
    renderPatient();
  }
  function back() {
    state.step = state.history.pop() ?? 'reason';
    if (state.step === 'done') state.editing = null;
    if (state.step === 'done' && !state.booking) state.step = 'reason';
    focusNext = true;
    renderPatient();
  }
  function restart() {
    Object.assign(state, { step: 'reason', history: [], reason: null, dentist: null, day: null, min: null, pickedDentist: null,
      booking: null, editing: null, confirmingCancel: false, mismatch: null, note: '', who: 'me', returning: false });
    presetDentist = null;
    focusNext = true;
    renderPatient();
  }

  /** A reason is chosen (by a tap, or from the link). A dentist from the link is used once; Back from the day step reaches the dentist step. */
  function chooseReason(id) {
    state.reason = id;
    state.day = null;
    state.min = null;
    const next = stepAfterReason(id, presetDentist);
    state.mismatch = presetDentist && next.step === 'dentist' ? dentistOf(presetDentist).name : null;
    state.dentist = next.dentist;
    presetDentist = null;
    if (next.step === 'day' && id !== 'toothache') {
      state.history.push(state.step);
      state.step = 'dentist';
    }
    go(next.step);
  }

  const others = () => load().filter((b) => b.id !== state.editing);
  const treatment = () => treatmentOf(state.reason);
  const whoText = () => (state.dentist === 'any' ? 'the first free dentist' : dentistOf(state.dentist).name);
  const changing = () => (state.editing
    ? el('p', { class: 'callout', text: 'Changing your visit. Your name and details stay the same; pick a new day and time.' }) : null);

  function stepBox(step, ...body) {
    const h = el('h2', { tabindex: '-1', id: 'step-heading', text: STEP_TITLES[step] });
    const wrap = el('fieldset', { class: 'step' }, el('legend', {}, h), ...body);
    return { wrap, heading: h };
  }
  const backButton = () => el('button', { type: 'button', class: 'btn ghost small back', text: 'Back', onclick: back });
  const choice = (label, sub, onclick) =>
    el('button', { type: 'button', class: 'choice', onclick }, el('b', { text: label }), sub ? el('span', { text: sub }) : null);

  function renderPatient() {
    patientPanel.replaceChildren();
    const s = state.step;
    let box;
    if (s === 'reason') box = reasonStep();
    else if (s === 'dentist') box = dentistStep();
    else if (s === 'day') box = dayStep();
    else if (s === 'time') box = timeStep();
    else if (s === 'details') box = detailsStep();
    else if (s === 'confirm') box = confirmStep();
    else if (s === 'done') box = doneStep();
    else box = cancelledStep();
    patientPanel.append(box.wrap);
    if (focusNext && s in STEP_TITLES) setStatus(STEP_TITLES[s]);
    if (focusNext) box.heading.focus();
    focusNext = false;
  }

  function reasonStep() {
    const list = el('div', { class: 'choices' });
    for (const t of TREATMENTS) list.append(choice(t.name, `${t.minutes} minutes`, () => chooseReason(t.id)));
    const box = stepBox('reason', list);
    const now = myNow();
    const mine = sortMine(load(), now);
    if (mine.length) {
      const ul = el('ul', { class: 'mine' });
      for (const b of mine) {
        const what = `${treatmentOf(b.treatment).name}, ${dayLabel(b.day, now)} ${fmtTime(b.min)}`;
        ul.append(el('li', {},
          el('span', { text: `${what}, ${dentistOf(b.dentist).name}` }),
          el('button', { type: 'button', class: 'btn ghost small', text: 'Manage', 'aria-label': `Manage: ${what}`,
            onclick: () => { state.booking = b; state.confirmingCancel = false; go('done'); } })));
      }
      box.wrap.append(el('div', { class: 'mine-box' }, el('h3', { text: 'Your bookings in this browser' }), ul));
    }
    return box;
  }

  function dentistStep() {
    const t = treatment();
    const list = el('div', { class: 'choices' });
    const pick = (id) => () => { state.dentist = id; state.mismatch = null; state.day = null; state.min = null; go('day'); };
    list.append(choice('First free dentist', 'The earliest time with anyone who does this', pick('any')));
    for (const id of t.dentists) {
      const d = dentistOf(id);
      list.append(choice(d.name, d.does, pick(id)));
    }
    const body = [el('p', { class: 'hint', text: t.name })];
    if (state.mismatch) body.push(el('p', { class: 'callout', text: `${state.mismatch} does not do this treatment. Please choose from the dentists below.` }));
    return stepBox('dentist', ...body, list, backButton());
  }

  function dayStep() {
    const now = myNow();
    const t = treatment();
    const days = bookDays(now, t.id, state.dentist, others(), 6);
    const body = [el('p', { class: 'hint', text: `${t.name} with ${whoText()}` }), changing()];
    if (state.reason === 'toothache') body.push(el('p', { class: 'callout', text: toothacheNote(openToday(now)) }));
    if (days.length) {
      const list = el('div', { class: 'choices' });
      for (const d of days) {
        list.append(choice(dayLabel(d, now), dayLabel(d, now) === shortDay(d) ? null : shortDay(d), () => { state.day = isoDay(d); state.min = null; go('time'); }));
      }
      body.push(list);
    } else {
      body.push(el('p', { text: 'There are no free times in the next few weeks. You can email hello@example.com and Farah will find a time.' }));
    }
    body.push(backButton());
    return stepBox('day', ...body);
  }

  function timeStep() {
    const now = myNow();
    const t = treatment();
    const day = parseIso(state.day);
    const cells = allStarts(day, now, t.id, state.dentist, others());
    const free = freeStarts(day, now, t.id, state.dentist, others());
    const body = [el('p', { class: 'hint', text: `${dayLabelLong(day, now)} · ${t.name}, ${t.minutes} minutes, with ${whoText()}` }), changing()];
    if (state.reason === 'toothache') body.push(el('p', { class: 'callout', text: toothacheNote(openToday(now)) }));
    if (free.length) {
      body.push(el('p', { class: 'hint', text: 'Times marked "taken" are already booked.' }));
      const list = el('div', { class: 'slots' });
      for (const c of cells) {
        if (c.free) {
          const s = free.find((f) => f.min === c.min);
          list.append(el('button', { type: 'button', class: 'choice slot', text: fmtTime(c.min), onclick: () => {
            state.min = c.min;
            state.pickedDentist = s.dentist;
            go(state.editing ? 'confirm' : 'details');
          } }));
        } else {
          list.append(el('button', { type: 'button', class: 'choice slot taken', disabled: true }, el('span', { text: fmtTime(c.min) }), el('small', { text: 'taken' })));
        }
      }
      body.push(list);
    } else {
      body.push(el('p', { text: 'No free times on this day any more. Please pick another day.' }));
    }
    body.push(backButton());
    return stepBox('time', ...body);
  }

  const WHO = { me: 'Me', child: 'My child' };
  function summaryList(b, now) {
    const t = treatmentOf(b.treatment);
    const rows = [
      ['Visit', `${t.name} (${t.minutes} minutes)`],
      ['Dentist', dentistOf(b.dentist).name],
      ['When', `${dayLabelLong(b.day, now)}, ${fmtTime(b.min)}`],
    ];
    if (b.name) rows.push(['Name', b.name]);
    if (b.email) rows.push(['Email', b.email]);
    rows.push(['For', WHO[b.who] ?? 'Me']);
    if (b.who === 'child' && b.child) rows.push(["Child's name", b.child]);
    rows.push(['Patient', b.returning ? 'Returning' : 'New']);
    if (b.note) rows.push(['Note', b.note]);
    const dl = el('dl', { class: 'summary' });
    for (const [k, v] of rows) dl.append(el('dt', { text: k }), el('dd', { text: v }));
    return dl;
  }

  function radios(name, legend, options, current, onchange) {
    const fs = el('fieldset', { class: 'radios' }, el('legend', { text: legend }));
    for (const [value, label] of options) {
      const id = `f-${name}-${value}`;
      const input = el('input', { type: 'radio', name, id, value, checked: value === current });
      input.addEventListener('change', () => onchange(value));
      fs.append(el('label', { class: 'radio', for: id }, input, el('span', { text: label })));
    }
    return fs;
  }

  function detailsStep() {
    const now = myNow();
    const t = treatment();
    const who = state.dentist === 'any' ? `${dentistOf(state.pickedDentist).name} (first free)` : dentistOf(state.dentist).name;
    const form = el('form', { class: 'details', novalidate: true });
    const nameIn = el('input', { id: 'f-name', type: 'text', autocomplete: 'off', required: true });
    const childIn = el('input', { id: 'f-child', type: 'text', autocomplete: 'off', maxlength: '60' });
    const mailIn = el('input', { id: 'f-email', type: 'email', autocomplete: 'off', required: true });
    const noteIn = el('textarea', { id: 'f-note', rows: '3', maxlength: '300' });
    nameIn.value = state.name;
    childIn.value = state.child;
    mailIn.value = state.email;
    noteIn.value = state.note;
    const childField = el('div', { class: 'field' }, el('label', { for: 'f-child', text: "Child's name" }), childIn);
    childField.hidden = state.who !== 'child';
    childIn.required = state.who === 'child';
    const err = el('p', { class: 'error', id: 'f-error', hidden: true });
    const clear = (input) => {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
      if (!form.querySelector('[aria-invalid]')) err.hidden = true;
    };
    nameIn.addEventListener('input', () => { state.name = nameIn.value; clear(nameIn); });
    childIn.addEventListener('input', () => { state.child = childIn.value; clear(childIn); });
    mailIn.addEventListener('input', () => { state.email = mailIn.value; clear(mailIn); });
    noteIn.addEventListener('input', () => { state.note = noteIn.value; });
    noteIn.setAttribute('aria-describedby', 'f-note-hint');
    form.append(
      radios('who', 'Who is the visit for?', [['me', 'Me'], ['child', 'My child']], state.who, (v) => {
        state.who = v;
        childField.hidden = v !== 'child';
        childIn.required = v === 'child';
        if (childField.hidden) clear(childIn);
      }),
      radios('returning', 'Have you visited us before?', [['new', 'No, I am new'], ['returning', 'Yes, I am returning']],
        state.returning ? 'returning' : 'new', (v) => { state.returning = v === 'returning'; }),
      el('div', { class: 'field' }, el('label', { for: 'f-name', text: 'Your name' }), nameIn),
      childField,
      el('div', { class: 'field' }, el('label', { for: 'f-email', text: 'Email' }), mailIn),
      el('div', { class: 'field' }, el('label', { for: 'f-note', text: 'Note for the dentist (optional)' }), noteIn,
        el('p', { class: 'hint', id: 'f-note-hint', text: 'Nervous about the visit? Say so here so the dentist knows.' })),
      err,
      el('div', { class: 'actions' }, el('button', { type: 'submit', class: 'btn', text: 'Review booking' }), backButton()));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      state.name = nameIn.value.trim();
      state.child = childIn.value.trim();
      state.email = mailIn.value.trim();
      state.note = noteIn.value.trim();
      const problem = detailsProblem(state);
      const bad = problem && [{ name: nameIn, child: childIn, email: mailIn }[problem[0]], problem[1]];
      if (bad) {
        err.textContent = bad[1];
        err.hidden = false;
        bad[0].setAttribute('aria-invalid', 'true');
        bad[0].setAttribute('aria-describedby', 'f-error');
        bad[0].focus();
        setStatus(bad[1]);
        return;
      }
      go('confirm');
    });
    return stepBox('details',
      el('p', { class: 'hint', text: `${t.name} with ${who}, ${dayLabelLong(state.day, now)}, ${fmtTime(state.min)}` }), form);
  }

  /** What would be saved: new details from the form, or (when changing a visit) the old booking's details. */
  function pending() {
    const old = state.editing ? load().find((b) => b.id === state.editing) : null;
    return {
      treatment: state.reason, dentist: state.pickedDentist, day: state.day, min: state.min,
      name: old?.name ?? state.name, email: old?.email ?? state.email, who: old?.who ?? state.who,
      child: old ? old.child ?? '' : state.child, returning: old?.returning ?? state.returning, note: old?.note ?? state.note,
    };
  }

  function confirmStep() {
    const now = myNow();
    const confirmBtn = el('button', { type: 'button', class: 'btn', text: 'Confirm booking', onclick: confirmBooking });
    return stepBox('confirm',
      changing(),
      summaryList(pending(), now),
      el('p', { class: 'fine', text: 'Nothing is sent. The booking is saved only in this browser.' }),
      el('div', { class: 'actions' }, confirmBtn, backButton()));
  }

  /** Re-check the slot against what is stored right now (another tab may have taken it), then save. */
  function confirmBooking() {
    const now = myNow();
    const t = treatment();
    const fresh = load().filter((b) => b.id !== state.editing);
    const dentist = resolveSlot(parseIso(state.day), now, t.id, state.dentist, state.min, fresh, state.pickedDentist);
    if (!dentist) {
      // Back from the time step must reach the day step: drop the time step (and anything after it) from the history.
      const i = state.history.lastIndexOf('time');
      state.history = i >= 0 ? state.history.slice(0, i) : state.history;
      state.step = 'time';
      state.min = null;
      focusNext = true;
      renderPatient();
      const note = el('p', { class: 'callout', text: 'Sorry, that time was just taken. Please pick another time.' });
      patientPanel.querySelector('fieldset').insertBefore(note, patientPanel.querySelector('.slots, .back'));
      setStatus('That time was just taken. Please pick another time.');
      return;
    }
    const b = makeBooking({ ...pending(), dentist }, now);
    save(replaceBooking(load(), b, state.editing));
    state.booking = b;
    state.deskDay = b.day; // the Front desk tab opens on the day just booked
    state.editing = null;
    state.history = [];
    state.step = 'done';
    state.confirmingCancel = false;
    focusNext = true;
    renderPatient();
    setStatus('Your booking is confirmed.');
  }

  function downloadIcs(b) {
    const blob = new Blob([icsFor(b)], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: 'klinik-gigi-contoh-visit.ics' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function doneStep() {
    const b = state.booking;
    const now = myNow();
    const h = el('h2', { tabindex: '-1', id: 'step-heading', text: state.confirmingCancel ? 'Cancel this visit?' : 'You are booked in' });
    const body = [summaryList(b, now)];
    if (state.confirmingCancel) {
      body.push(el('p', { text: "This removes the visit from this browser. Please give 24 hours' notice to cancel a real visit." }));
      body.push(el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn', text: 'Yes, cancel the visit', onclick: () => {
          save(removeBooking(load(), b.id));
          state.booking = null;
          state.confirmingCancel = false;
          state.step = 'cancelled';
          focusNext = true;
          renderPatient();
          setStatus('Your booking is cancelled.');
        } }),
        el('button', { type: 'button', class: 'btn ghost', text: 'Keep it', onclick: () => { state.confirmingCancel = false; focusNext = true; renderPatient(); } })));
    } else {
      body.push(el('p', { class: 'fine', text: 'Nothing is sent. This booking is saved only in this browser, and Farah sees it on the Front desk tab.' }));
      if (store.failed) body.push(el('p', { class: 'fine', text: 'This browser would not keep the booking, so it lasts only until you leave the page.' }));
      body.push(el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn', text: 'Add to calendar', onclick: () => downloadIcs(b) }),
        el('button', { type: 'button', class: 'btn ghost', text: 'Change time', onclick: () => {
          state.editing = b.id;
          state.reason = b.treatment;
          state.dentist = b.dentist;
          state.pickedDentist = b.dentist;
          state.history = ['done'];
          state.step = 'day';
          focusNext = true;
          renderPatient();
        } }),
        el('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: () => { state.confirmingCancel = true; focusNext = true; renderPatient(); } })));
      body.push(el('p', { class: 'fine' }, el('button', { type: 'button', class: 'linklike', text: 'Book another visit', onclick: restart })));
    }
    return { wrap: el('fieldset', { class: 'step' }, el('legend', {}, h), ...body), heading: h };
  }

  function cancelledStep() {
    const h = el('h2', { tabindex: '-1', id: 'step-heading', text: 'Your booking is cancelled' });
    return {
      wrap: el('fieldset', { class: 'step' }, el('legend', {}, h),
        el('p', { text: 'The visit has been removed from this browser. Nothing was sent.' }),
        el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn', text: 'Book another visit', onclick: restart }))),
      heading: h,
    };
  }

  // ----- front desk -----
  function renderDesk(focusKey) {
    deskPanel.replaceChildren();
    const now = myNow();
    const bookings = load();
    const days = deskDays(now, bookings);
    if (!state.deskDay || !days.some((d) => isoDay(d) === state.deskDay)) state.deskDay = isoDay(days[0]);
    const picker = el('div', { class: 'choices days', role: 'group', 'aria-label': 'Day' });
    for (const d of days) {
      const on = isoDay(d) === state.deskDay;
      picker.append(el('button', { type: 'button', class: 'choice slot', 'aria-pressed': String(on), text: dayLabel(d, now) === shortDay(d) ? shortDay(d) : `${dayLabel(d, now)} ${shortDay(d)}`,
        'data-key': `day-${isoDay(d)}`, onclick: () => { state.deskDay = isoDay(d); renderDesk(`day-${isoDay(d)}`); } }));
    }
    const day = parseIso(state.deskDay);
    const cols = el('div', { class: 'desk-cols' });
    for (const col of deskColumns(day, bookings)) {
      const list = el('ul', { class: 'desk' });
      for (const r of col.rows) {
        const li = el('li', { class: r.mine ? 'mine-row' : null });
        li.append(el('span', { class: 'time', text: fmtTime(r.min) }));
        const who = el('span', { class: 'who' }, el('b', { text: r.patient }), el('span', { text: r.treatment }));
        if (r.mine) who.append(el('span', { class: 'badge', text: `${r.returning ? 'Returning' : 'New'} · booked online` }));
        li.append(who);
        if (r.mine) {
          li.append(el('button', { type: 'button', class: 'btn small arrive', 'aria-pressed': String(r.arrived), text: 'Mark arrived', 'aria-label': `Mark arrived: ${r.patient}, ${fmtTime(r.min)}`,
            'data-key': `arr-${r.id}`, onclick: () => { save(toggleArrived(load(), r.id)); renderDesk(`arr-${r.id}`); } }));
        }
        list.append(li);
      }
      cols.append(el('div', { class: 'desk-col' }, el('h4', { text: dentistOf(col.dentist).name }), col.rows.length ? list : el('p', { class: 'hint', text: 'No bookings.' })));
    }
    deskPanel.append(
      el('h2', { class: 'desk-title', text: `${FRONT_DESK}'s view of the day` }),
      el('p', { class: 'hint', text: 'This is what the front desk sees. Your own bookings appear here too, marked "booked online".' }),
      picker,
      el('h3', { class: 'desk-day', text: dayLabelLong(day, now) }),
      cols);
    if (focusKey) deskPanel.querySelector(`[data-key="${focusKey}"]`)?.focus();
  }

  app.hidden = false;
  if (params.reason) {
    quiet = true;
    chooseReason(params.reason);
    quiet = false;
  } else {
    renderPatient();
  }
}

if (typeof document !== 'undefined') init();
