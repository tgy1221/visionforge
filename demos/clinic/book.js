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

export const TOOTHACHE_NOTE =
  'For a toothache the first free dentist sees you. If you are in severe pain or your face is swollen, please come to the clinic or go to a hospital today instead of waiting for a slot.';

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

/** The next open days (no Sundays or holidays), today included. */
export function openDays(now, n = 6) {
  const out = [];
  for (let i = 0; i < 60 && out.length < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (HOURS[d.getDay()] && !HOLIDAYS.includes(isoDay(d))) out.push(d);
  }
  return out;
}

/** One flat, time-ordered list for the front desk. */
export function deskRows(day, bookings) {
  const rows = [];
  for (const col of dayBoard(day, bookings)) {
    for (const r of col.rows) {
      const i = r.label.indexOf(' · ');
      rows.push({
        min: r.min, minutes: r.minutes, patient: r.label.slice(0, i), treatment: r.label.slice(i + 3),
        dentist: col.dentist, mine: r.mine, arrived: r.arrived, id: r.id,
      });
    }
  }
  return rows.sort((a, b) => a.min - b.min);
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
    name: 'Nurul Contoh', email: 'nurul@example.com', note: '', booking: null, editing: null, confirmingCancel: false,
    cancelled: null, deskDay: null,
  };
  let presetDentist = null;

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
  };
  let focusNext = false;

  function go(step) {
    state.history.push(state.step);
    state.step = step;
    focusNext = true;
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
      booking: null, editing: null, confirmingCancel: false, cancelled: null, note: '' });
    focusNext = true;
    renderPatient();
  }

  const others = () => load().filter((b) => b.id !== state.editing);
  const treatment = () => treatmentOf(state.reason);

  function stepBox(step, ...body) {
    const h = el('h2', { tabindex: '-1', id: 'step-heading', text: STEP_TITLES[step] });
    const wrap = el('fieldset', { class: 'step' }, el('legend', {}, h), ...body);
    return { wrap, heading: h };
  }
  const backButton = () => el('button', { type: 'button', class: 'btn ghost small back', text: 'Back', onclick: back });
  const choice = (label, sub, onclick, extra = {}) =>
    el('button', { type: 'button', class: 'choice', onclick, ...extra }, el('b', { text: label }), sub ? el('span', { text: sub }) : null);

  function renderPatient() {
    patientPanel.replaceChildren();
    const s = state.step;
    let box;
    if (s === 'reason') box = reasonStep();
    else if (s === 'dentist') box = dentistStep();
    else if (s === 'day') box = dayStep();
    else if (s === 'time') box = timeStep();
    else if (s === 'details') box = detailsStep();
    else if (s === 'done') box = doneStep();
    else box = cancelledStep();
    patientPanel.append(box.wrap);
    if (focusNext && s in STEP_TITLES) setStatus(STEP_TITLES[s]);
    if (focusNext) box.heading.focus();
    focusNext = false;
  }

  function reasonStep() {
    const list = el('div', { class: 'choices' });
    for (const t of TREATMENTS) {
      list.append(choice(t.name, `${t.minutes} minutes`, () => {
        state.reason = t.id;
        const next = stepAfterReason(t.id, presetDentist);
        state.dentist = next.dentist;
        state.day = null;
        state.min = null;
        go(next.step);
      }));
    }
    const box = stepBox('reason', list);
    const mine = load().sort((a, b) => (a.day + a.min).localeCompare(b.day + b.min));
    if (mine.length) {
      const now = myNow();
      const ul = el('ul', { class: 'mine' });
      for (const b of mine) {
        ul.append(el('li', {},
          el('span', { text: `${treatmentOf(b.treatment).name}, ${dayLabel(b.day, now)} ${fmtTime(b.min)}, ${dentistOf(b.dentist).name}` }),
          el('button', { type: 'button', class: 'btn ghost small', text: 'Manage', 'aria-label': `Manage: ${treatmentOf(b.treatment).name}, ${dayLabel(b.day, now)} ${fmtTime(b.min)}`,
            onclick: () => { state.booking = b; state.confirmingCancel = false; go('done'); } })));
      }
      box.wrap.append(el('div', { class: 'mine-box' }, el('h3', { text: 'Your bookings in this browser' }), ul));
    }
    return box;
  }

  function dentistStep() {
    const t = treatment();
    const list = el('div', { class: 'choices' });
    const pick = (id) => () => { state.dentist = id; state.day = null; state.min = null; go('day'); };
    list.append(choice('First free dentist', 'The earliest time with anyone who does this', pick('any')));
    for (const id of t.dentists) {
      const d = dentistOf(id);
      list.append(choice(d.name, d.does, pick(id)));
    }
    return stepBox('dentist', el('p', { class: 'hint', text: t.name }), list, backButton());
  }

  function dayStep() {
    const now = myNow();
    const t = treatment();
    const days = bookDays(now, t.id, state.dentist, others(), 6);
    const body = [];
    if (state.reason === 'toothache') body.push(el('p', { class: 'callout', text: TOOTHACHE_NOTE }));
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
    const starts = freeStarts(day, now, t.id, state.dentist, others());
    const body = [el('p', { class: 'hint', text: `${dayLabelLong(day, now)} · ${t.name}, ${t.minutes} minutes` })];
    if (state.reason === 'toothache') body.push(el('p', { class: 'callout', text: TOOTHACHE_NOTE }));
    if (starts.length) {
      const list = el('div', { class: 'slots' });
      for (const s of starts) {
        list.append(el('button', { type: 'button', class: 'choice slot', text: fmtTime(s.min), onclick: () => {
          state.min = s.min;
          state.pickedDentist = s.dentist;
          if (state.editing) confirmBooking(); else go('details');
        } }));
      }
      body.push(list);
    } else {
      body.push(el('p', { text: 'No free times on this day any more. Please pick another day.' }));
    }
    body.push(backButton());
    return stepBox('time', ...body);
  }

  function summaryList(b, now) {
    const t = treatmentOf(b.treatment);
    const rows = [
      ['Visit', `${t.name} (${t.minutes} minutes)`],
      ['Dentist', dentistOf(b.dentist).name],
      ['When', `${dayLabelLong(b.day, now)}, ${fmtTime(b.min)}`],
    ];
    if (b.name) rows.push(['Name', b.name]);
    if (b.email) rows.push(['Email', b.email]);
    if (b.note) rows.push(['Note', b.note]);
    const dl = el('dl', { class: 'summary' });
    for (const [k, v] of rows) dl.append(el('dt', { text: k }), el('dd', { text: v }));
    return dl;
  }

  function detailsStep() {
    const now = myNow();
    const t = treatment();
    const who = state.dentist === 'any' ? `${dentistOf(state.pickedDentist).name} (first free)` : dentistOf(state.dentist).name;
    const form = el('form', { class: 'details', novalidate: true });
    const nameIn = el('input', { id: 'f-name', type: 'text', autocomplete: 'off', required: true, value: state.name });
    const mailIn = el('input', { id: 'f-email', type: 'email', autocomplete: 'off', required: true, value: state.email });
    const noteIn = el('textarea', { id: 'f-note', rows: '3', maxlength: '300' });
    noteIn.value = state.note;
    const err = el('p', { class: 'error', id: 'f-error', hidden: true });
    nameIn.value = state.name;
    mailIn.value = state.email;
    form.append(
      el('div', { class: 'field' }, el('label', { for: 'f-name', text: 'Your name' }), nameIn),
      el('div', { class: 'field' }, el('label', { for: 'f-email', text: 'Email' }), mailIn),
      el('div', { class: 'field' }, el('label', { for: 'f-note', text: 'Note for the dentist (optional)' }), noteIn,
        el('p', { class: 'hint', id: 'f-note-hint', text: 'Nervous about the visit? Say so here and the dentist will go slowly.' })),
      err,
      el('div', { class: 'actions' }, el('button', { type: 'submit', class: 'btn', text: 'Confirm booking' }), backButton()));
    noteIn.setAttribute('aria-describedby', 'f-note-hint');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      state.name = nameIn.value.trim();
      state.email = mailIn.value.trim();
      state.note = noteIn.value.trim();
      const bad = !state.name ? [nameIn, 'Please type your name.'] : !/^\S+@\S+\.\S+$/.test(state.email) ? [mailIn, 'Please type an email address like nurul@example.com.'] : null;
      if (bad) {
        err.textContent = bad[1];
        err.hidden = false;
        bad[0].setAttribute('aria-invalid', 'true');
        bad[0].focus();
        setStatus(bad[1]);
        return;
      }
      confirmBooking();
    });
    return stepBox('details',
      el('p', { class: 'hint', text: `${t.name} with ${who}, ${dayLabelLong(state.day, now)}, ${fmtTime(state.min)}` }), form);
  }

  /** Re-check the slot against what is stored right now (another tab may have taken it), then save. */
  function confirmBooking() {
    const now = myNow();
    const t = treatment();
    const fresh = load().filter((b) => b.id !== state.editing);
    const dentist = resolveSlot(parseIso(state.day), now, t.id, state.dentist, state.min, fresh, state.pickedDentist);
    if (!dentist) {
      state.history = state.history.filter((s) => s !== 'details');
      state.step = 'time';
      focusNext = true;
      renderPatient();
      const note = el('p', { class: 'callout', role: 'alert', text: 'Sorry, that time was just taken. Please pick another time.' });
      patientPanel.querySelector('fieldset').insertBefore(note, patientPanel.querySelector('.slots, .back'));
      setStatus('That time was just taken. Please pick another time.');
      return;
    }
    const old = state.editing ? load().find((b) => b.id === state.editing) : null;
    const b = makeBooking({ treatment: t.id, dentist, day: state.day, min: state.min, name: old?.name ?? state.name, email: old?.email ?? state.email, note: old?.note ?? state.note }, now);
    save(replaceBooking(load(), b, state.editing));
    state.booking = b;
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
          state.cancelled = b;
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
    const days = openDays(now, 6);
    if (!state.deskDay || !days.some((d) => isoDay(d) === state.deskDay)) state.deskDay = isoDay(days[0]);
    const bookings = load();
    const picker = el('div', { class: 'choices days', role: 'group', 'aria-label': 'Day' });
    for (const d of days) {
      const on = isoDay(d) === state.deskDay;
      picker.append(el('button', { type: 'button', class: 'choice slot', 'aria-pressed': String(on), text: dayLabel(d, now) === shortDay(d) ? shortDay(d) : `${dayLabel(d, now)} ${shortDay(d)}`,
        'data-key': `day-${isoDay(d)}`, onclick: () => { state.deskDay = isoDay(d); renderDesk(`day-${isoDay(d)}`); } }));
    }
    const day = parseIso(state.deskDay);
    const rows = deskRows(day, bookings);
    const list = el('ul', { class: 'desk' });
    for (const r of rows) {
      const li = el('li', { class: r.mine ? 'mine-row' : null });
      li.append(el('span', { class: 'time', text: fmtTime(r.min) }));
      const who = el('span', { class: 'who' }, el('b', { text: r.patient }), el('span', { text: `${r.treatment} · ${dentistOf(r.dentist).name}` }));
      if (r.mine) who.append(el('span', { class: 'badge', text: 'Booked online' }));
      li.append(who);
      if (r.mine) {
        li.append(el('button', { type: 'button', class: 'btn small arrive', 'aria-pressed': String(r.arrived), text: 'Mark arrived', 'aria-label': `Mark arrived: ${r.patient}, ${fmtTime(r.min)}`,
          'data-key': `arr-${r.id}`, onclick: () => { save(toggleArrived(load(), r.id)); renderDesk(`arr-${r.id}`); } }));
      }
      list.append(li);
    }
    deskPanel.append(
      el('h2', { class: 'desk-title', text: `${FRONT_DESK}'s view of the day` }),
      el('p', { class: 'hint', text: 'This is what the front desk sees. Your own bookings appear here too, marked "Booked online".' }),
      picker,
      el('h3', { class: 'desk-day', text: dayLabelLong(day, now) }),
      rows.length ? list : el('p', { text: 'No bookings on this day.' }));
    if (focusKey) deskPanel.querySelector(`[data-key="${focusKey}"]`)?.focus();
  }

  app.hidden = false;
  // Start: a reason in the link skips ahead (the dentist too, when that dentist does the treatment).
  presetDentist = params.dentist;
  if (params.reason) {
    const next = stepAfterReason(params.reason, params.dentist);
    state.reason = params.reason;
    state.dentist = next.dentist;
    state.history = next.step === 'day' && params.reason !== 'toothache' ? ['reason', 'dentist'] : ['reason'];
    state.step = next.step;
  }
  renderPatient();
}

if (typeof document !== 'undefined') init();
