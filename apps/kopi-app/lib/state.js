// The app's shared state and every change to it. Pure: no React, no clock (times come in actions, as
// Malaysia wall-clock milliseconds), no mutation. Both phones apply the same actions and agree.
import { CAFE, MENU, START_STAMPS, REWARD, CODE } from './cafe.js';
import { pickupOptions } from './time.js';

const NEXT = { received: 'preparing', preparing: 'ready', ready: 'collected' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Looks like an email address (the sign-in screen checks before sending a code). */
export const isEmail = (text) => EMAIL.test(String(text ?? '').trim());
const MAX_QTY = 9;
const PROMO_MAX = 120;
const staffFirstName = CAFE.staff.split(',')[0];

const priceOf = (id) => MENU.find((x) => x.id === id).price;

/** Total in sen. */
export const cartTotal = (cart) => cart.reduce((sum, l) => sum + l.qty * priceOf(l.id), 0);

/** The start: the visitor (signed out, 4 stamps) and two orders from other customers. */
export function initialState(nowMs) {
  const [first, second] = pickupOptions(new Date(nowMs));
  const seed = (no, who, items, status, pickup, minutesAgo) => ({
    no, who, items, total: cartTotal(items), pickup: pickup ?? { id: '', label: 'Soon' }, status, reward: false,
    at: nowMs - minutesAgo * 60000,
  });
  return {
    v: 0,
    signIn: { email: '', codeSent: false, error: false, done: false },
    stamps: START_STAMPS,
    cart: [],
    orders: [
      seed('K-1041', 'Siti Contoh', [{ id: 'kopi-o', qty: 2 }, { id: 'kaya-toast', qty: 1 }], 'received', first, 6),
      seed('K-1042', 'Wei Jie Contoh', [{ id: 'flat-white', qty: 1 }], 'preparing', second, 3),
    ],
    nextNo: 1043,
    notes: [],
    nextNote: 1,
  };
}

/** Apply one action. Returns the same object when nothing changes, else a new state with v + 1. */
export function reduce(state, action) {
  if (!action || typeof action !== 'object') return state;
  if (action.type === 'reset') return { ...initialState(action.at), v: state.v + 1 };
  const c = JSON.parse(JSON.stringify(state)); // plain data; structuredClone is missing on some phone engines
  if (!apply(c, action)) return state;
  c.v = state.v + 1;
  return c;
}

function note(c, to, kind, text, at, no) {
  c.notes.push({ id: `n${c.nextNote}`, to, kind, text, ...(no ? { no } : {}), at, seen: false });
  c.nextNote += 1;
}

function newOrder(c, items, pickup, at, reward) {
  c.orders.push({ no: `K-${c.nextNo}`, who: 'You', items, total: reward ? 0 : cartTotal(items), pickup, status: 'received', reward, at });
  c.nextNo += 1;
}

/** Change `c` in place for one action; false when the action does nothing. */
function apply(c, a) {
  switch (a.type) {
    case 'sendCode': {
      const email = String(a.email ?? '').trim();
      if (!isEmail(email)) return false;
      c.signIn = { email, codeSent: true, error: false, done: false };
      return true;
    }
    case 'signIn': {
      if (!c.signIn.codeSent || c.signIn.done) return false;
      if (String(a.code ?? '').trim() === CODE) c.signIn = { ...c.signIn, error: false, done: true };
      else if (c.signIn.error) return false;
      else c.signIn.error = true;
      return true;
    }
    case 'addItem': {
      if (!MENU.some((x) => x.id === a.id)) return false;
      const line = c.cart.find((l) => l.id === a.id);
      if (line && line.qty >= MAX_QTY) return false;
      if (line) line.qty += 1;
      else c.cart.push({ id: a.id, qty: 1 });
      return true;
    }
    case 'removeItem': {
      const line = c.cart.find((l) => l.id === a.id);
      if (!line) return false;
      line.qty -= 1;
      if (!line.qty) c.cart = c.cart.filter((l) => l !== line);
      return true;
    }
    case 'placeOrder': {
      const ok = c.signIn.done && c.cart.length && typeof a.pickup?.id === 'string' && typeof a.pickup?.label === 'string';
      if (!ok) return false;
      newOrder(c, c.cart, { id: a.pickup.id, label: a.pickup.label }, a.at, false);
      c.cart = [];
      return true;
    }
    case 'advance': {
      const o = c.orders.find((x) => x.no === a.no);
      if (!o || NEXT[o.status] !== a.to) return false;
      o.status = a.to;
      if (a.to === 'ready') note(c, o.who, 'ready', `Order ${o.no} is ready. Show this screen at the counter.`, a.at, o.no);
      if (a.to === 'collected' && o.who === 'You' && !o.reward) c.stamps += 1;
      return true;
    }
    case 'stampVisit': {
      c.stamps += 1;
      note(c, 'You', 'stamp', `${staffFirstName} gave you a stamp for your visit. You now have ${stampProgress(c.stamps)}.`, a.at);
      return true;
    }
    case 'redeem': {
      if (!c.signIn.done || c.stamps < REWARD.stamps || !REWARD.items.includes(a.id)) return false;
      c.stamps -= REWARD.stamps;
      newOrder(c, [{ id: a.id, qty: 1 }], { id: 'counter', label: 'At the counter' }, a.at, true);
      return true;
    }
    case 'promo': {
      const text = String(a.text ?? '').trim().slice(0, PROMO_MAX);
      if (!text) return false;
      note(c, 'You', 'promo', text, a.at);
      return true;
    }
    case 'seen': {
      const n = c.notes.find((x) => x.id === a.id);
      if (!n || n.seen) return false;
      n.seen = true;
      return true;
    }
    default:
      return false;
  }
}

/** The visitor's newest order that is not collected yet, or null. */
export const myOrder = (state) => state.orders.findLast((o) => o.who === 'You' && o.status !== 'collected') ?? null;

/** Notes for the visitor, newest first. */
export const myNotes = (state) => state.notes.filter((n) => n.to === 'You').reverse();

export const canRedeem = (state) => state.stamps >= REWARD.stamps;

/** "1 stamp", "4 stamps". */
export const stampCount = (n) => `${n} ${n === 1 ? 'stamp' : 'stamps'}`;

/** What is left before a free drink: "1 more stamp", "6 more stamps". */
export const stampsToGo = (n) => {
  const k = REWARD.stamps - n;
  return `${k} more ${k === 1 ? 'stamp' : 'stamps'}`;
};

/** "4 of 10 stamps" below the reward; from 10 on "11 stamps, enough for a free drink" (never "11 of 10"). */
export const stampProgress = (n) =>
  (n < REWARD.stamps ? `${n} of ${REWARD.stamps} stamps` : `${stampCount(n)}, enough for a free drink`);

/** The visitor's orders that are not collected yet, oldest first. */
export const myOpenOrders = (state) => state.orders.filter((o) => o.who === 'You' && o.status !== 'collected');

/** The visitor's order with this number; else the newest open one; else the last one; else null. */
export function findMyOrder(state, no) {
  const mine = state.orders.filter((o) => o.who === 'You');
  return mine.find((o) => o.no === no) ?? myOrder(state) ?? mine.at(-1) ?? null;
}
