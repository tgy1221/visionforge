// Logic of the Kopi Contoh app demo (apps/kopi-app/lib): pure modules, tested without React.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { CAFE, MENU, HOURS, START_STAMPS, REWARD, PROMOS, CODE, money } from '../../apps/kopi-app/lib/cafe.js';
import { fmtTime, fmtDay, isoDay, pickupOptions, malaysiaNow, laterDayNote } from '../../apps/kopi-app/lib/time.js';
import {
  initialState, reduce, cartTotal, myOrder, myNotes, canRedeem, myOpenOrders, findMyOrder, stampCount, stampsToGo, stampProgress,
} from '../../apps/kopi-app/lib/state.js';
import { createStore, channelTransport, localTransport, pickMode, flattenHistory } from '../../apps/kopi-app/lib/sync.js';
import { createGuard } from '../../apps/kopi-app/lib/guard.js';
import { findPhoneNumbers } from './contact-rules.mjs';
import * as wa from '../../demos/whatsapp/calendar.js';
import { BUSINESSES } from '../../demos/whatsapp/businesses.js';

const cafePage = readFileSync('demos/cafe/index.html', 'utf8');

// ---- Café facts ----
test('every menu item and price is the one on the café page', () => {
  const items = parse(cafePage).querySelectorAll('.item').map((el) => [el.querySelector('b').text, el.querySelector('.price').text]);
  assert.deepEqual(MENU.map((x) => [x.name, money(x.price)]), items);
  assert.deepEqual(MENU.map((x) => x.id), ['kopi-o', 'kaya-toast', 'flat-white', 'eggs', 'chiffon', 'teh-tarik']);
});
test('opening hours are the ones on the café page', () => {
  const toMin = (t) => {
    const [, h, m, ap] = t.match(/(\d+)(?:\.(\d+))?(am|pm)/);
    return ((Number(h) % 12) + (ap === 'pm' ? 12 : 0)) * 60 + Number(m ?? 0);
  };
  const DAY = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
  const expected = Array(7).fill(undefined);
  for (const row of cafePage.matchAll(/<span>([A-Za-z– ]+)<\/span><span>([^<]+)<\/span>/g)) {
    const [from, to = from] = row[1].split(' – ');
    if (!(from in DAY)) continue;
    const times = row[2] === 'Closed' ? null : row[2].split(' – ').map(toMin);
    for (let d = DAY[from]; ; d = (d + 1) % 7) {
      expected[d] = times;
      if (d === DAY[to]) break;
    }
  }
  assert.deepEqual(HOURS, expected);
});
test('café facts: name, place, staff, loyalty, promos and the sign-in code', () => {
  assert.deepEqual(CAFE, { name: 'Kopi Contoh', place: 'Taman Contoh, Selangor', staff: 'Mei, Kopi Contoh team' });
  assert.ok(cafePage.includes(CAFE.place));
  assert.equal(START_STAMPS, 4);
  assert.deepEqual(REWARD, { stamps: 10, items: ['kopi-o', 'teh-tarik'] });
  assert.equal(PROMOS.length, 2);
  assert.equal(PROMOS[0], 'Pandan chiffon 20% off this weekend');
  assert.equal(CODE, '2468');
  assert.equal(money(350), 'RM 3.50');
  assert.equal(money(0), 'RM 0.00');
});

// ---- Time ----
test('date and time words match the WhatsApp demo', () => {
  for (const m of [450, 600, 720, 765, 1080]) assert.equal(fmtTime(m), wa.fmtTime(m));
  const d = new Date(2026, 11, 9);
  assert.equal(fmtDay(d), 'Wed 9 Dec');
  assert.equal(isoDay(d), '2026-12-09');
});
test('pickup on a Tuesday (closed) starts on Wednesday and says so', () => {
  const opts = pickupOptions(new Date(2026, 11, 8, 10, 0));
  assert.equal(opts[0].label, 'Wed 9 Dec, 7:30am');
  assert.equal(opts[0].id, '2026-12-09T07:30');
  assert.equal(opts.length, 8);
});
test('pickup today is at least 30 minutes ahead, every 15 minutes', () => {
  const opts = pickupOptions(new Date(2026, 11, 7, 10, 10));
  assert.deepEqual(opts.slice(0, 3).map((o) => o.label), ['10:45am', '11am', '11:15am']);
});
test('pickup after the last slot moves to the next open day, never past 15 minutes before closing', () => {
  assert.equal(pickupOptions(new Date(2026, 11, 7, 17, 40))[0].label, 'Wed 9 Dec, 7:30am');
  const late = pickupOptions(new Date(2026, 11, 7, 16, 50));
  assert.equal(late.at(-1).label, '5:45pm');
  assert.ok(late.length < 8);
});
test('the later-day pickup note says why: too late at 5:40pm, closed after 6pm or all Tuesday, none when today has times', () => {
  const tail = ', so these times are for the next day we open.';
  assert.equal(laterDayNote(new Date(2026, 11, 7, 17, 40)), `Too late to order ahead today (we close at 6pm)${tail}`);
  assert.equal(laterDayNote(new Date(2026, 11, 6, 19, 40)), `Too late to order ahead today (we close at 8pm)${tail}`);
  assert.equal(laterDayNote(new Date(2026, 11, 7, 18, 30)), `We are closed for the rest of today${tail}`);
  assert.equal(laterDayNote(new Date(2026, 11, 8, 10, 0)), `We are closed today${tail}`);
  assert.equal(laterDayNote(new Date(2026, 11, 7, 10, 10)), null);
  assert.equal(laterDayNote(new Date(2026, 11, 7, 6, 0)), null);
});
test('pickup times are the ones the WhatsApp demo offers for the café', () => {
  const step = BUSINESSES.cafe.flows.order.steps.find((s) => s.key === 'time');
  for (let i = 0; i < 20; i++) {
    const now = new Date(2026, 11, 6 + Math.floor(i / 3), 6 + ((i * 5) % 15), (i * 17) % 60);
    assert.deepEqual(pickupOptions(now), step.options({}, now), String(now));
  }
});
test('malaysiaNow reads Malaysia wall-clock time with local getters', () => {
  const ms = Date.UTC(2026, 11, 7, 2, 0);
  const now = malaysiaNow(ms, new Date(ms).getTimezoneOffset());
  assert.equal(now.getHours(), 10);
  assert.equal(now.getDate(), 7);
});

// ---- Shared state ----
const T0 = new Date(2026, 11, 7, 10, 0).getTime(); // Mon 7 Dec 2026, 10am
const PICK = { id: '2026-12-07T10:45', label: '10:45am' };
const run = (state, actions) => actions.reduce(reduce, state);
const signedIn = () => run(initialState(T0), [{ type: 'sendCode', email: 'you@example.com' }, { type: 'signIn', code: '2468' }]);
const ordered = () => run(signedIn(), [
  { type: 'addItem', id: 'kopi-o' }, { type: 'addItem', id: 'kopi-o' }, { type: 'addItem', id: 'kaya-toast' },
  { type: 'placeOrder', pickup: PICK, at: T0 },
]);
const allStrings = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(allStrings) : []);

test('the visitor starts with 4 stamps, an empty cart and two orders from other customers', () => {
  const s = initialState(T0);
  assert.equal(s.v, 0);
  assert.equal(s.stamps, 4);
  assert.deepEqual(s.cart, []);
  assert.deepEqual(s.orders.map((o) => [o.no, o.who, o.status]), [['K-1041', 'Siti Contoh', 'received'], ['K-1042', 'Wei Jie Contoh', 'preparing']]);
  assert.equal(s.nextNo, 1043);
  assert.equal(s.signIn.done, false);
});
test('sign in: an email needs an @, the code must be 2468', () => {
  const s0 = initialState(T0);
  assert.equal(reduce(s0, { type: 'sendCode', email: 'not-an-email' }), s0);
  assert.equal(reduce(s0, { type: 'signIn', code: '2468' }), s0, 'no code sent yet');
  const sent = reduce(s0, { type: 'sendCode', email: '  you@example.com ' });
  assert.deepEqual(sent.signIn, { email: 'you@example.com', codeSent: true, error: false, done: false });
  assert.equal(sent.v, 1);
  const wrong = reduce(sent, { type: 'signIn', code: '1111' });
  assert.equal(wrong.signIn.error, true);
  assert.equal(reduce(wrong, { type: 'signIn', code: ' 2468 ' }).signIn.done, true);
});
test('cart: quantities stay between 0 and 9 and empty lines go', () => {
  let s = signedIn();
  for (let i = 0; i < 12; i++) s = reduce(s, { type: 'addItem', id: 'eggs' });
  assert.deepEqual(s.cart, [{ id: 'eggs', qty: 9 }]);
  assert.equal(reduce(s, { type: 'addItem', id: 'durian' }), s);
  for (let i = 0; i < 9; i++) s = reduce(s, { type: 'removeItem', id: 'eggs' });
  assert.deepEqual(s.cart, []);
  assert.equal(reduce(s, { type: 'removeItem', id: 'eggs' }), s);
});
test('placing an order: K-1043, the right total, an empty cart; an empty cart or no sign-in places nothing', () => {
  const s = ordered();
  const o = s.orders.at(-1);
  assert.deepEqual([o.no, o.who, o.status, o.total, o.reward], ['K-1043', 'You', 'received', 1300, false]);
  assert.deepEqual(o.items, [{ id: 'kopi-o', qty: 2 }, { id: 'kaya-toast', qty: 1 }]);
  assert.deepEqual(o.pickup, PICK);
  assert.deepEqual(s.cart, []);
  assert.equal(myOrder(s).no, 'K-1043');
  assert.equal(reduce(s, { type: 'placeOrder', pickup: PICK, at: T0 }), s, 'double tap: the cart is already empty');
  const notIn = run(initialState(T0), [{ type: 'addItem', id: 'kopi-o' }]);
  assert.equal(reduce(notIn, { type: 'placeOrder', pickup: PICK, at: T0 }), notIn);
  assert.equal(cartTotal([{ id: 'flat-white', qty: 2 }, { id: 'teh-tarik', qty: 1 }]), 2700);
});
test('an order only moves to its next step; Ready twice makes one notification', () => {
  let s = ordered();
  assert.equal(reduce(s, { type: 'advance', no: 'K-1043', to: 'ready', at: T0 }), s, 'cannot skip preparing');
  s = run(s, [{ type: 'advance', no: 'K-1043', to: 'preparing', at: T0 }, { type: 'advance', no: 'K-1043', to: 'ready', at: T0 + 60000 }]);
  assert.equal(reduce(s, { type: 'advance', no: 'K-1043', to: 'ready', at: T0 }), s);
  assert.equal(reduce(s, { type: 'advance', no: 'K-9999', to: 'collected', at: T0 }), s);
  const notes = myNotes(s);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].kind, 'ready');
  assert.equal(notes[0].text, 'Order K-1043 is ready. Show this screen at the counter.');
  assert.equal(notes[0].seen, false);
  const seen = reduce(s, { type: 'seen', id: notes[0].id });
  assert.equal(myNotes(seen)[0].seen, true);
  assert.equal(reduce(seen, { type: 'seen', id: notes[0].id }), seen);
});
test("other customers' ready orders never notify the visitor", () => {
  const s = run(initialState(T0), [{ type: 'advance', no: 'K-1042', to: 'ready', at: T0 }]);
  assert.equal(s.orders[1].status, 'ready');
  assert.deepEqual(myNotes(s), []);
  assert.equal(s.notes.at(-1).to, 'Wei Jie Contoh');
});
test('stamps: a collected order adds one, a walk-in visit adds one, 10 unlock a free drink', () => {
  let s = run(ordered(), ['preparing', 'ready', 'collected'].map((to) => ({ type: 'advance', no: 'K-1043', to, at: T0 })));
  assert.equal(s.stamps, 5);
  assert.equal(myOrder(s), null);
  s = reduce(s, { type: 'stampVisit', at: T0 });
  assert.equal(s.stamps, 6);
  assert.equal(myNotes(s)[0].kind, 'stamp');
  assert.equal(canRedeem(s), false);
  for (let i = 0; i < 4; i++) s = reduce(s, { type: 'stampVisit', at: T0 });
  assert.equal(canRedeem(s), true);
});
test('stamp words: "1 stamp", "1 more stamp", and never "11 of 10"', () => {
  assert.equal(stampCount(1), '1 stamp');
  assert.equal(stampCount(4), '4 stamps');
  assert.equal(stampsToGo(9), '1 more stamp');
  assert.equal(stampsToGo(4), '6 more stamps');
  assert.equal(stampProgress(1), '1 of 10 stamps');
  assert.equal(stampProgress(9), '9 of 10 stamps');
  assert.equal(stampProgress(10), '10 stamps, enough for a free drink');
  assert.equal(stampProgress(11), '11 stamps, enough for a free drink');
});
test('a walk-in stamp past 10 is told in words, not "11 of 10"', () => {
  let s = signedIn();
  for (let i = 0; i < 7; i++) s = reduce(s, { type: 'stampVisit', at: T0 });
  assert.equal(s.stamps, 11);
  assert.equal(myNotes(s)[0].text, 'Mei gave you a stamp for your visit. You now have 11 stamps, enough for a free drink.');
  assert.ok(allStrings(s).every((x) => !/\b(\d+) of 10\b/.test(x) || Number(x.match(/\b(\d+) of 10\b/)[1]) < 10));
});
test('the screens build stamp counts and the later-day note from the shared words', () => {
  const src = (f) => readFileSync(`apps/kopi-app/${f}`, 'utf8');
  for (const f of ['app/(customer)/rewards.js', 'app/staff/stamps.js', 'components/ui.js']) {
    assert.doesNotMatch(src(f), /of \{REWARD\.stamps\}|of \$\{REWARD\.stamps\}|more stamps to go/, f);
  }
  assert.match(src('app/(customer)/rewards.js'), /stampCount\(state\.stamps\)/);
  assert.match(src('app/(customer)/rewards.js'), /stampsToGo\(state\.stamps\)/);
  assert.match(src('app/staff/stamps.js'), /stampProgress\(state\.stamps\)/);
  assert.match(src('components/ui.js'), /stampProgress\(stamps\)/);
  assert.doesNotMatch(src('app/cart.js'), /rest of today/);
  assert.match(src('app/cart.js'), /laterDayNote\(now\)/);
});
test('redeeming takes 10 stamps once, makes a free order, and earns no stamp when collected', () => {
  let s = signedIn();
  for (let i = 0; i < 6; i++) s = reduce(s, { type: 'stampVisit', at: T0 });
  assert.equal(reduce(s, { type: 'redeem', id: 'flat-white', at: T0 }), s, 'only Kopi O or Iced teh tarik');
  s = reduce(s, { type: 'redeem', id: 'teh-tarik', at: T0 });
  assert.equal(s.stamps, 0);
  const o = s.orders.at(-1);
  assert.deepEqual([o.no, o.reward, o.total, o.items], ['K-1043', true, 0, [{ id: 'teh-tarik', qty: 1 }]]);
  assert.equal(reduce(s, { type: 'redeem', id: 'teh-tarik', at: T0 }), s, 'double tap');
  s = run(s, ['preparing', 'ready', 'collected'].map((to) => ({ type: 'advance', no: 'K-1043', to, at: T0 })));
  assert.equal(s.stamps, 0);
});
test('promos: trimmed, never empty, at most 120 characters, sent to the visitor', () => {
  const s0 = initialState(T0);
  assert.equal(reduce(s0, { type: 'promo', text: '   ', at: T0 }), s0);
  const s = reduce(s0, { type: 'promo', text: `  ${'x'.repeat(200)} `, at: T0 });
  assert.equal(myNotes(s)[0].text.length, 120);
  assert.equal(myNotes(s)[0].kind, 'promo');
});
test('reset brings back the start, one version higher; unknown actions change nothing', () => {
  const s = ordered();
  const r = reduce(s, { type: 'reset', at: T0 });
  assert.equal(r.v, s.v + 1);
  assert.deepEqual({ ...r, v: 0 }, initialState(T0));
  assert.equal(reduce(s, { type: 'nope' }), s);
  assert.equal(reduce(s, null), s);
});
test('no phone numbers, and every other customer is a Contoh', () => {
  let s = run(ordered(), [
    { type: 'advance', no: 'K-1043', to: 'preparing', at: T0 }, { type: 'advance', no: 'K-1043', to: 'ready', at: T0 },
    { type: 'stampVisit', at: T0 }, { type: 'advance', no: 'K-1041', to: 'preparing', at: T0 },
    { type: 'advance', no: 'K-1041', to: 'ready', at: T0 }, ...PROMOS.map((text) => ({ type: 'promo', text, at: T0 })),
  ]);
  const strings = [...allStrings(s), ...allStrings(MENU), ...allStrings(CAFE)];
  for (const str of strings) assert.deepEqual(findPhoneNumbers(str), [], str);
  for (const o of s.orders) assert.ok(o.who === 'You' || o.who.endsWith(' Contoh'), o.who);
});

// ---- Sharing state between the two phones ----
const tick = () => new Promise((r) => setTimeout(r, 30));
let roomNo = 0;
const room = () => `kopi-test${++roomNo}`;

test('two phones on one channel see each other\'s changes', async () => {
  const name = room();
  const a = createStore(initialState(T0), channelTransport(name), 'a');
  const b = createStore(initialState(T0), channelTransport(name), 'b');
  try {
    await tick();
    let heard = 0;
    b.subscribe(() => { heard += 1; });
    a.dispatch({ type: 'stampVisit', at: T0 });
    await tick();
    assert.equal(b.getState().stamps, 5);
    assert.ok(heard >= 1);
    assert.deepEqual(b.getState(), a.getState());
  } finally { a.close(); b.close(); }
});
test('a phone that opens later catches up', async () => {
  const name = room();
  const a = createStore(initialState(T0), channelTransport(name), 'a');
  try {
    a.dispatch({ type: 'promo', text: 'Hello from the counter', at: T0 });
    a.dispatch({ type: 'stampVisit', at: T0 });
    const b = createStore(initialState(T0 + 5000), channelTransport(name), 'b');
    try {
      await tick();
      assert.deepEqual(b.getState(), a.getState());
      assert.equal(b.getState().v, 2);
    } finally { b.close(); }
  } finally { a.close(); }
});
test('an older state is ignored, and two phones changing at once end the same', async () => {
  const name = room();
  const a = createStore(initialState(T0), channelTransport(name), 'a');
  const b = createStore(initialState(T0), channelTransport(name), 'b');
  const raw = new BroadcastChannel(name);
  try {
    await tick();
    a.dispatch({ type: 'stampVisit', at: T0 });
    b.dispatch({ type: 'promo', text: 'Same moment', at: T0 });
    await tick();
    assert.deepEqual(a.getState(), b.getState());
    const v = a.getState().v;
    raw.postMessage({ type: 'state', state: { ...initialState(T0), v: v - 1 }, by: 'zzz' });
    await tick();
    assert.equal(a.getState().v, v);
    assert.deepEqual(a.getState(), b.getState());
  } finally { a.close(); b.close(); raw.close(); }
});
test('on a phone one local store holds both sides and needs no channel', () => {
  const sent = [];
  const t = localTransport();
  const store = createStore(initialState(T0), { ...t, send: (m) => { sent.push(m); t.send(m); } }, 'solo');
  let seen = null;
  const off = store.subscribe((s) => { seen = s; });
  for (const action of [
    { type: 'sendCode', email: 'you@example.com' }, { type: 'signIn', code: '2468' }, { type: 'addItem', id: 'kopi-o' },
    { type: 'placeOrder', pickup: PICK, at: T0 }, { type: 'advance', no: 'K-1043', to: 'preparing', at: T0 },
    { type: 'advance', no: 'K-1043', to: 'ready', at: T0 },
  ]) store.dispatch(action);
  assert.equal(myNotes(seen)[0].text, 'Order K-1043 is ready. Show this screen at the counter.');
  off();
  store.dispatch({ type: 'stampVisit', at: T0 });
  assert.equal(seen.stamps, 4, 'unsubscribed');
  assert.equal(store.getState().stamps, 5);
  store.close();
});
test('pickMode: the demo page fixes a side; anywhere else the switch shows', () => {
  assert.deepEqual(pickMode({ platform: 'web', search: '?side=staff&room=abc123' }), { side: 'staff', room: 'abc123', showSwitch: false });
  assert.deepEqual(pickMode({ platform: 'web', search: '?side=customer&room=k2x9p4qa' }), { side: 'customer', room: 'k2x9p4qa', showSwitch: false });
  const free = { side: 'customer', room: null, showSwitch: true };
  assert.deepEqual(pickMode({ platform: 'web', search: '?side=staff' }), free);
  assert.deepEqual(pickMode({ platform: 'web', search: '' }), free);
  assert.deepEqual(pickMode({ platform: 'web', search: '?side=admin&room=abc123' }), free);
  assert.deepEqual(pickMode({ platform: 'web', search: '?side=staff&room=AB' }), free);
  assert.deepEqual(pickMode({ platform: 'ios', search: '' }), free);
  assert.deepEqual(pickMode({ platform: 'android' }), free);
});

// ---- The app's own source ----
const APP = 'apps/kopi-app';
const SCREENS = ['app/sign-in.js', 'app/(customer)/home.js', 'app/(customer)/menu.js', 'app/cart.js', 'app/order.js',
  'app/(customer)/rewards.js', 'app/staff/orders.js', 'app/staff/stamps.js'];
const sourceFiles = () => ['app', 'components', 'lib'].flatMap((d) => (existsSync(`${APP}/${d}`)
  ? readdirSync(`${APP}/${d}`, { recursive: true }).map((f) => `${d}/${String(f)}`).filter((f) => f.endsWith('.js'))
  : []));

test('the app has exactly the 8 screens of the package, plus layouts and the start redirect', () => {
  for (const f of SCREENS) assert.ok(existsSync(`${APP}/${f}`), f);
  const routes = sourceFiles().filter((f) => f.startsWith('app/') && !/_layout\.js$/.test(f));
  assert.deepEqual(routes.sort(), [...SCREENS, 'app/index.js'].sort());
});
test('the app makes no network calls, stores nothing and links to no phone', () => {
  const banned = ['fetch(', 'XMLHttpRequest', 'localStorage', 'sessionStorage', 'AsyncStorage', '@expo/vector-icons', 'tel:', 'sms:', 'wa.me', 'whatsapp.com'];
  for (const f of sourceFiles()) {
    const src = readFileSync(`${APP}/${f}`, 'utf8');
    for (const word of banned) assert.ok(!src.includes(word), `${f}: ${word}`);
    assert.deepEqual(findPhoneNumbers(src), [], f);
  }
});

// ---- Fixes from the whole-branch review ----
test('a phone inside the demo page adds no browser history and keeps its starting address', () => {
  const calls = [];
  const h = {
    pushState: (...a) => calls.push(['push', ...a]),
    replaceState: (...a) => calls.push(['replace', ...a]),
    go: (n) => calls.push(['go', n]),
  };
  flattenHistory(h);
  h.pushState({ id: 'a' }, '', '/x');
  h.go(-1);
  h.replaceState({ id: 'b' }, '', '/y');
  // No URL: the iframe keeps ?side=…&room=…, so a browser that restores the frame on Back reloads a page that exists.
  assert.deepEqual(calls, [['replace', { id: 'a' }, ''], ['replace', { id: 'b' }, '']]);
});
test('the store flattens history only for a phone in a room (the two iframes share the page\'s history)', () => {
  const src = readFileSync(`${APP}/components/store.js`, 'utf8');
  assert.match(src, /if \(mode\.room[^\n]*\) flattenHistory\(window\.history\);/);
});

test('with two open orders, the ready note opens its own order', () => {
  let s = run(ordered(), [{ type: 'addItem', id: 'eggs' }, { type: 'placeOrder', pickup: PICK, at: T0 }]);
  s = run(s, [{ type: 'advance', no: 'K-1043', to: 'preparing', at: T0 }, { type: 'advance', no: 'K-1043', to: 'ready', at: T0 }]);
  assert.deepEqual(myOpenOrders(s).map((o) => o.no), ['K-1043', 'K-1044']);
  const note = myNotes(s)[0];
  assert.equal(note.no, 'K-1043');
  assert.equal(findMyOrder(s, note.no).no, 'K-1043');
  assert.equal(findMyOrder(s, undefined).no, 'K-1044', 'no number: the newest open order');
  assert.equal(findMyOrder(s, 'K-1041').no, 'K-1044', 'another customer\'s number is never shown');
  const done = run(s, ['K-1043', 'K-1044'].flatMap((no) => ['preparing', 'ready', 'collected'].map((to) => ({ type: 'advance', no, to, at: T0 }))));
  assert.equal(findMyOrder(done, undefined).no, 'K-1044', 'all collected: the last one');
  assert.equal(findMyOrder(initialState(T0), undefined), null);
});
test('the banner and Home pass the order number to Order status', () => {
  const banner = readFileSync(`${APP}/components/Banner.js`, 'utf8');
  assert.match(banner, /params: \{ no: note\.no \}/);
  const order = readFileSync(`${APP}/app/order.js`, 'utf8');
  assert.match(order, /useLocalSearchParams\(\)/);
  assert.match(order, /findMyOrder\(state, no\)/);
  assert.match(readFileSync(`${APP}/app/(customer)/home.js`, 'utf8'), /myOpenOrders\(state\)/);
});

test('one tap guard for the whole app: a second guarded tap within 0.8 s is ignored wherever it lands', () => {
  let t = 1000;
  const allow = createGuard(800, () => t);
  assert.equal(allow(), true);
  t += 500;
  assert.equal(allow(), false);
  t += 400;
  assert.equal(allow(), true, 'only allowed taps restart the window');
  const ui = readFileSync(`${APP}/components/ui.js`, 'utf8');
  assert.match(ui, /^const tapGuard = createGuard\(800\);$/m);
  assert.doesNotMatch(ui, /useRef/, 'no per-button guard: a card that moves under the pointer must not get a fresh one');
});

test('the banner is announced on iPhone too, where VoiceOver ignores aria-live', () => {
  assert.match(readFileSync(`${APP}/components/Banner.js`, 'utf8'), /AccessibilityInfo\.announceForAccessibility\(/);
});
