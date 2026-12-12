// Kopi Contoh (made-up café): makes the static page interactive. No network, no storage of its own.
import { HOURS, MENU, GIFT_AMOUNTS } from './data.js';
import {
  rm, filterMenu, cartAdd, cartTotal, trayFocusAfter, pickupTimes, pickupLabel, pickupOk, orderNumber, queueTicket, queueSaid,
  giftProblems, giftCode, cateringMailto, isoDayMY, dateOk,
} from './logic.js';
import { myNow, openStatus } from '../open-now.js';
import { initTags } from '../tags.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

initTags();

// ---- Status line and bottom bar, busy bars -------------------------------------------------------------
const BUSY_FIRST_HOUR = 7;

function refreshStatus() {
  const now = myNow();
  const s = openStatus(HOURS, myNow());
  for (const el of $$('[data-status]')) {
    el.textContent = s.text;
    el.dataset.open = String(s.open);
  }
  const today = HOURS[now.getDay()];
  $$('#busy-bars li').forEach((li, i) => {
    const h = BUSY_FIRST_HOUR + i;
    const shut = !today || (h + 1) * 60 <= today[0] || h * 60 >= today[1];
    li.classList.toggle('shut', shut);
    li.classList.toggle('now', !shut && now.getHours() === h);
  });
}
refreshStatus();
setInterval(refreshStatus, 60000);

// ---- Menu: tabs, filters, search -----------------------------------------------------------------------
const menuSection = $('#full-menu');
const tabs = $$('[role="tab"]', menuSection);
const panels = $$('.cat', menuSection);
const catOf = (tab) => tab.id.replace('tab-', '');
const menuState = { cat: catOf(tabs[0]), veg: false, notSpicy: false, noEgg: false, q: '' };

function renderMenu() {
  const shown = new Set(filterMenu(MENU, menuState).map((m) => m.id));
  const searching = menuState.q.trim() !== '';
  menuSection.classList.toggle('tabbed', !searching);
  for (const li of $$('.mi', menuSection)) li.hidden = !shown.has(li.dataset.id);
  for (const p of panels) {
    const any = $$('.mi', p).some((li) => !li.hidden);
    p.hidden = searching ? !any : p.id !== `cat-${menuState.cat}`;
  }
  tabs.forEach((t) => {
    const on = catOf(t) === menuState.cat;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
  });
  $('#menu-empty').textContent = shown.size ? '' : 'No dishes match. Try fewer filters or another word.';
}

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => {
    menuState.cat = catOf(tab);
    renderMenu();
  });
  tab.addEventListener('keydown', (e) => {
    const to = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    menuState.cat = catOf(tabs[to]);
    renderMenu();
    tabs[to].focus();
  });
});
for (const b of $$('#menu-filters button')) {
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    menuState[b.dataset.filter] = on;
    renderMenu();
  });
}
$('#menu-search').addEventListener('input', (e) => {
  menuState.q = e.target.value;
  renderMenu();
});

for (const li of $$('.mi', menuSection)) {
  const dish = MENU.find((m) => m.id === li.dataset.id);
  if (!dish) continue;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'add';
  b.textContent = 'Add';
  b.setAttribute('aria-label', `Add ${dish.name} to your order`);
  li.append(b);
}
renderMenu();

// ---- Order ahead ---------------------------------------------------------------------------------------
const dialog = $('#order-panel');
const tray = $('#order-tray');
const pickup = $('#pickup-time');
const placeBtn = $('#order-place');
const ticketBox = $('#order-ticket');
const ticket = $('.ticket', ticketBox);
let cart = {};
let opener = null;
let stepTimer = null;
let placed = false;
let pickupDay = null; // the day the listed pick-up times belong to

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// A line in the status region, above the ticket: says when a chosen pick-up time has passed.
const orderMsg = document.createElement('p');
orderMsg.className = 'err order-msg';
orderMsg.hidden = true;
ticketBox.prepend(orderMsg);
const tellOrder = (text) => {
  orderMsg.textContent = text;
  orderMsg.hidden = !text;
};

/** List the pick-up times for now. A chosen time is kept only if it is still offered on the same day. */
function renderPickup() {
  const now = myNow();
  const { day, times } = pickupTimes(HOURS, now);
  const keep = pickup.value;
  const sameList = pickupDay && sameDay(pickupDay, day);
  pickupDay = day;
  pickup.textContent = '';
  if (!times.length) {
    pickup.append(new Option('No pick-up times left', ''));
    return;
  }
  for (const t of times) pickup.append(new Option(pickupLabel(day, t, now), String(t)));
  if (keep && sameList && times.includes(Number(keep))) pickup.value = keep;
}

function renderTray() {
  tray.textContent = '';
  const ids = Object.keys(cart);
  if (!ids.length) {
    const li = document.createElement('li');
    li.className = 'tray-empty';
    li.textContent = 'Nothing here yet. Tap Add on any dish in the menu.';
    tray.append(li);
  }
  for (const id of ids) {
    const dish = MENU.find((m) => m.id === id);
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 't-name';
    name.textContent = dish.name;
    const qty = document.createElement('span');
    qty.className = 'qty';
    const mk = (label, text, delta) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.setAttribute('aria-label', `${label} ${dish.name}`);
      b.addEventListener('click', () => {
        const before = Object.keys(cart);
        cart = cartAdd(cart, id, delta);
        renderTray();
        // A removed line hands focus to the line now in its place (or above); an empty tray hands it to Close.
        const to = trayFocusAfter(before, Object.keys(cart), id);
        const line = to && $$('li', tray).find((l) => l.dataset.id === to);
        (line ? $$('button', line)[delta > 0 ? 1 : 0] : $('.close', dialog)).focus();
      });
      return b;
    };
    const n = document.createElement('b');
    n.textContent = String(cart[id]);
    qty.append(mk('Fewer', '−', -1), n, mk('More', '+', 1));
    const price = document.createElement('span');
    price.className = 't-price';
    price.textContent = rm(dish.price * cart[id]);
    li.dataset.id = id;
    li.append(name, qty, price);
    tray.append(li);
  }
  $('#order-total').textContent = rm(cartTotal(cart, MENU));
  placeBtn.disabled = !ids.length || !pickup.value;
}
pickup.addEventListener('change', () => {
  tellOrder('');
  renderTray();
});

function sheetParts() {
  return [...$('.sheet', dialog).children].filter((el) => !el.classList.contains('sheet-head') && el !== ticketBox);
}

function setStep(i) {
  const lis = $$('.steps li', ticket);
  lis.forEach((li, k) => {
    li.classList.toggle('done', k < i);
    li.classList.toggle('now', k === i);
    if (k === i) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
  let live = $('.order-stage', ticket);
  if (!live) {
    live = document.createElement('p');
    live.className = 'order-stage sr-only';
    ticket.append(live);
  }
  live.textContent = `Order status: ${lis[i].textContent}`;
}

function startOrder() {
  clearTimeout(stepTimer);
  placed = false;
  cart = {};
  ticket.hidden = true;
  $('.new-order', ticket)?.remove();
  for (const el of sheetParts()) el.hidden = false;
  tellOrder('');
  renderPickup();
  renderTray();
}

function placeOrder() {
  if (placeBtn.disabled) return;
  const now = myNow();
  const min = Number(pickup.value);
  // The list may be stale (the sheet stayed open past the cut-off): never move the order to another day silently.
  if (!pickupDay || !pickupOk(HOURS, pickupDay, min, now)) {
    renderPickup();
    renderTray();
    tellOrder('That pick-up time has passed, so the list of times is updated. Please choose a time and place the order again.');
    pickup.focus();
    return;
  }
  tellOrder('');
  clearTimeout(stepTimer);
  placed = true;
  const number = $('[data-slot="number"]', ticket);
  number.textContent = orderNumber(new Date());
  $('[data-slot="time"]', ticket).textContent = pickupLabel(pickupDay, min, now);
  for (const el of sheetParts()) el.hidden = true;
  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'btn new-order';
  again.textContent = 'Start a new order';
  again.addEventListener('click', () => {
    startOrder();
    pickup.focus();
  });
  ticket.append(again);
  ticket.hidden = false;
  const steps = $$('.steps li', ticket).length;
  const advance = (i) => {
    setStep(i);
    if (i < steps - 1) stepTimer = setTimeout(() => advance(i + 1), 4000);
  };
  if (reduced()) setStep(steps - 1);
  else advance(0);
  number.focus(); // the Place button is hidden now: focus moves to the order number
}
placeBtn.addEventListener('click', placeOrder);

function openOrder(from, dishId) {
  opener = from;
  if (placed && dishId) startOrder();
  if (dishId) cart = cartAdd(cart, dishId, 1);
  if (!placed) {
    renderPickup();
    renderTray();
  }
  if (!dialog.open) dialog.showModal();
}

document.addEventListener('click', (e) => {
  const link = e.target.closest?.('[data-order]');
  if (link) {
    e.preventDefault();
    openOrder(link, null);
    return;
  }
  const add = e.target.closest?.('button.add');
  if (add) openOrder(add, add.closest('.mi').dataset.id);
});
for (const a of $$('[data-order]')) a.setAttribute('aria-haspopup', 'dialog');
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
  opener?.focus();
});
renderPickup();
renderTray();

// ---- Queue ---------------------------------------------------------------------------------------------
let queueTimer = null;
const qBox = $('#queue-ticket');
const qTicket = $('.ticket', qBox);

function queueLine(ahead) {
  if (ahead <= 0) return 'Your table is ready';
  return `${ahead} ${ahead === 1 ? 'group' : 'groups'} ahead · about ${ahead * 5} min`;
}

$('#queue-join').addEventListener('click', () => {
  clearInterval(queueTimer);
  const t = queueTicket(new Date(), Number($('#queue-party').value));
  let ahead = t.ahead;
  $('[data-slot="code"]', qTicket).textContent = t.code;
  $('[data-slot="line"]', qTicket).textContent = queueLine(ahead);
  $('[data-slot="said"]', qTicket).textContent = queueSaid(ahead, true);
  qTicket.hidden = false;
  // The visible line counts down (aria-hidden); the spoken line changes only when the table is ready.
  const tick = () => {
    ahead -= 1;
    $('[data-slot="line"]', qTicket).textContent = queueLine(ahead);
    const said = queueSaid(ahead, false);
    if (said) $('[data-slot="said"]', qTicket).textContent = said;
    if (ahead <= 0) clearInterval(queueTimer);
  };
  queueTimer = setInterval(tick, 3000);
});

// ---- Gift cards ----------------------------------------------------------------------------------------
const giftForm = $('#gift-form');
const preview = $('#gift-preview');
const giftDone = $('#gift-done .ticket');
const giftEls = { to: $('#gift-to'), from: $('#gift-from'), message: $('#gift-message') };
const giftErrs = {};
const giftTargets = {
  amount: $$('fieldset', giftForm)[0],
  design: $$('fieldset', giftForm)[1],
  to: giftEls.to,
  from: giftEls.from,
  message: giftEls.message,
};
for (const [key, el] of Object.entries(giftTargets)) {
  const p = document.createElement('p');
  p.className = 'err';
  p.id = `gift-err-${key}`;
  p.hidden = true;
  (key === 'amount' || key === 'design' ? el : el.parentElement).append(p);
  giftErrs[key] = p;
}

const giftValues = () => ({
  amount: Number(giftForm.elements.amount.value) || 0,
  design: giftForm.elements.design.value,
  to: giftEls.to.value,
  from: giftEls.from.value,
  message: giftEls.message.value,
});

function problemKey(text) {
  if (/amount/i.test(text)) return 'amount';
  if (/design/i.test(text)) return 'design';
  if (/for\b/.test(text)) return 'to';
  if (/from/.test(text)) return 'from';
  return 'message';
}

function renderGift() {
  const v = giftValues();
  preview.dataset.design = GIFT_AMOUNTS.includes(v.amount) || v.design ? v.design : preview.dataset.design;
  $('[data-slot="message"]', preview).textContent = v.message.trim();
  $('[data-slot="to"]', preview).textContent = `For ${v.to.trim()}`;
  $('[data-slot="from"]', preview).textContent = `From ${v.from.trim()}`;
  $('[data-slot="amount"]', preview).textContent = `RM ${v.amount / 100}`;
  const problems = giftProblems(v);
  const by = {};
  for (const text of problems) by[problemKey(text)] = text;
  for (const [key, p] of Object.entries(giftErrs)) {
    p.textContent = by[key] ?? '';
    p.hidden = !by[key];
    const field = giftTargets[key];
    if (by[key]) {
      field.setAttribute('aria-describedby', p.id);
      field.setAttribute('aria-invalid', 'true');
    } else {
      field.removeAttribute('aria-describedby');
      field.removeAttribute('aria-invalid');
    }
  }
  return problems;
}

giftForm.addEventListener('input', () => {
  giftDone.hidden = true;
  renderGift();
});
giftForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const problems = renderGift();
  if (problems.length) {
    const first = giftTargets[problemKey(problems[0])];
    (first.matches('fieldset') ? $('input', first) : first).focus();
    return;
  }
  $('[data-slot="code"]', giftDone).textContent = giftCode(new Date());
  giftDone.hidden = false;
});
renderGift();

// ---- Catering ------------------------------------------------------------------------------------------
const cater = $('#catering-form');
cater.elements.date.min = isoDayMY(myNow());
const caterErr = document.createElement('p');
caterErr.className = 'err';
caterErr.id = 'cater-err';
caterErr.hidden = true;
cater.append(caterErr);

// A problem is written under the form and tied to its field, which takes focus (as in the gift form).
cater.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = Object.fromEntries(['kind', 'date', 'people', 'name', 'email'].map((k) => [k, cater.elements[k].value.trim()]));
  const people = Number(f.people);
  let problem = '';
  let field = null;
  if (!f.date) [problem, field] = ['Choose a date.', 'date'];
  else if (!dateOk(f.date, myNow())) [problem, field] = ['Choose today or a later date.', 'date'];
  else if (!(people >= 10 && people <= 200)) [problem, field] = ['Tell us how many people: 10 to 200.', 'people'];
  else if (!f.name) [problem, field] = ['Write your name.', 'name'];
  else if (!/^\S+@\S+\.\S+$/.test(f.email)) [problem, field] = ['Write an email address we can reply to.', 'email'];
  caterErr.textContent = problem;
  caterErr.hidden = !problem;
  for (const el of $$('input, select', cater)) {
    const bad = el.name === field;
    if (bad) {
      el.setAttribute('aria-invalid', 'true');
      el.setAttribute('aria-describedby', caterErr.id);
    } else {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    }
  }
  if (problem) {
    cater.elements[field].focus();
    return;
  }
  location.href = cateringMailto(f);
});
