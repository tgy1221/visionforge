import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import {
  PRODUCTS, LOW_STOCK, money, findVariant, fromPrice, addToCart, setQty, cartLines, cartCount, totals,
  shippingFee, placeOrder, lowStock, advance, salesSummary, initialState, loadState, saveState, MEDIA,
} from '../../demos/shop/shop.js';
import { overBudget } from './media-rules.mjs';

const NOW = Date.parse('2026-12-03T10:00:00+08:00');
const fresh = () => initialState(NOW);
const CUSTOMER = { name: 'Aisyah Contoh', email: 'aisyah@example.com', address: '12 Jalan Contoh 3', city: 'Bandar Contoh', postcode: '47300' };

test('8 products, every variant has a unique sku, a price in sen and starting stock', () => {
  assert.equal(PRODUCTS.length, 8);
  const skus = PRODUCTS.flatMap((p) => p.variants.map((v) => v.sku));
  assert.equal(new Set(skus).size, skus.length);
  for (const p of PRODUCTS) for (const v of p.variants) {
    assert.ok(Number.isInteger(v.price) && v.price > 0, v.sku);
    assert.ok(Number.isInteger(fresh().stock[v.sku]), v.sku);
  }
});
test('money formats sen as ringgit', () => {
  assert.equal(money(1600), 'RM 16.00');
  assert.equal(money(12850), 'RM 128.50');
  assert.equal(money(0), 'RM 0.00');
});
test('findVariant and fromPrice', () => {
  assert.equal(findVariant('kopi-250').product.id, 'kopi-powder');
  assert.equal(findVariant('nope'), null);
  assert.equal(findVariant('__proto__'), null);
  assert.equal(fromPrice(PRODUCTS.find((p) => p.id === 'kopi-powder')), 1600);
});
test('addToCart merges lines and never goes past stock', () => {
  const s = fresh();
  let cart = addToCart([], 'kaya-gula', 2, s.stock);
  cart = addToCart(cart, 'kaya-gula', 10, s.stock);
  assert.deepEqual(cart, [{ sku: 'kaya-gula', qty: s.stock['kaya-gula'] }]);
  assert.deepEqual(addToCart([], 'nope', 1, s.stock), []);
  assert.deepEqual(addToCart([], 'tote', 0, s.stock), []);
});
test('setQty to 0 removes the line; qty is clamped to stock', () => {
  const s = fresh();
  const cart = addToCart([], 'tote', 1, s.stock);
  assert.deepEqual(setQty(cart, 'tote', 0, s.stock), []);
  assert.equal(setQty(cart, 'tote', 999, s.stock)[0].qty, s.stock.tote);
});
test('cartLines, cartCount and totals', () => {
  const s = fresh();
  const cart = [{ sku: 'kopi-500', qty: 2 }, { sku: 'tote', qty: 1 }];
  const lines = cartLines(cart);
  assert.equal(lines[0].total, 2 * findVariant('kopi-500').variant.price);
  assert.equal(cartCount(cart), 3);
  const t = totals(cart, 'west');
  assert.equal(t.subtotal, lines.reduce((a, l) => a + l.total, 0));
  assert.equal(t.total, t.subtotal + t.shipping);
  assert.ok(s);
});
test('shipping: West RM 8, East RM 15, pickup free, free from RM 100', () => {
  assert.equal(shippingFee(5000, 'west'), 800);
  assert.equal(shippingFee(5000, 'east'), 1500);
  assert.equal(shippingFee(5000, 'pickup'), 0);
  assert.equal(shippingFee(10000, 'east'), 0);
  assert.equal(shippingFee(9999, 'west'), 800);
  assert.throws(() => shippingFee(5000, 'mars'));
});
test('placeOrder takes stock, adds a paid order with the next number and empties the cart', () => {
  const s = fresh();
  s.cart = [{ sku: 'kaya-gula', qty: 2 }];
  const before = s.stock['kaya-gula'];
  const { state, order } = placeOrder(s, { zone: 'west', customer: CUSTOMER, payment: 'fpx', now: NOW });
  assert.equal(state.stock['kaya-gula'], before - 2);
  assert.equal(order.status, 'paid');
  assert.equal(order.no, Math.max(...s.orders.map((o) => o.no)) + 1);
  assert.equal(order.mine, true);
  assert.deepEqual(state.cart, []);
  assert.equal(state.orders[0], order);
  assert.equal(s.stock['kaya-gula'], before, 'input state is not changed');
});
test('placeOrder refuses an empty cart, too little stock, a bad zone, payment or email', () => {
  const s = fresh();
  assert.throws(() => placeOrder(s, { zone: 'west', customer: CUSTOMER, payment: 'fpx', now: NOW }), /empty/);
  s.cart = [{ sku: 'tote', qty: s.stock.tote + 1 }];
  assert.throws(() => placeOrder(s, { zone: 'west', customer: CUSTOMER, payment: 'fpx', now: NOW }), /stock/);
  s.cart = [{ sku: 'tote', qty: 1 }];
  assert.throws(() => placeOrder(s, { zone: 'moon', customer: CUSTOMER, payment: 'fpx', now: NOW }), /zone/);
  assert.throws(() => placeOrder(s, { zone: 'west', customer: CUSTOMER, payment: 'cash', now: NOW }), /payment/);
  assert.throws(() => placeOrder(s, { zone: 'west', customer: { ...CUSTOMER, email: 'nope' }, payment: 'fpx', now: NOW }), /email/);
  assert.throws(() => placeOrder(s, { zone: 'west', customer: { ...CUSTOMER, name: ' ' }, payment: 'fpx', now: NOW }), /name/);
});
test('pickup orders need no address', () => {
  const s = fresh();
  s.cart = [{ sku: 'tote', qty: 1 }];
  const { order } = placeOrder(s, { zone: 'pickup', customer: { name: 'A', email: 'a@example.com' }, payment: 'card', now: NOW });
  assert.equal(order.shipping, 0);
  const s2 = fresh();
  s2.cart = [{ sku: 'tote', qty: 1 }];
  assert.throws(() => placeOrder(s2, { zone: 'west', customer: { name: 'A', email: 'a@example.com' }, payment: 'card', now: NOW }), /address/);
});
test('lowStock lists skus at or below the threshold; a starting item is already low', () => {
  const s = fresh();
  const low = lowStock(s.stock);
  assert.ok(low.length >= 1);
  for (const sku of low) assert.ok(s.stock[sku] <= LOW_STOCK);
  s.stock.tote = LOW_STOCK;
  assert.ok(lowStock(s.stock).includes('tote'));
});
test('advance: paid → packed → shipped, then stays', () => {
  assert.equal(advance('paid'), 'packed');
  assert.equal(advance('packed'), 'shipped');
  assert.equal(advance('shipped'), 'shipped');
});
test('salesSummary counts today and the last 7 days', () => {
  const s = fresh();
  const sum = salesSummary(s.orders, NOW);
  assert.ok(sum.week >= sum.today);
  assert.ok(sum.ordersToday >= 1, 'seeded data has an order today');
  const old = [{ total: 5000, at: NOW - 10 * 86400000 }];
  assert.deepEqual(salesSummary(old, NOW), { today: 0, week: 0, ordersToday: 0 });
});
test('seeded orders use made-up names and example emails only', () => {
  for (const o of fresh().orders) {
    assert.match(o.customer.name, /Contoh/);
    assert.match(o.customer.email, /@example\.com$/);
    assert.equal(o.mine, false);
  }
});
test('loadState falls back to a fresh state on missing, broken or throwing storage; saveState never throws', () => {
  const mem = new Map();
  const ok = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(loadState(ok, NOW).orders.length, fresh().orders.length);
  mem.set('kopi-contoh-shop-v1', '{bad json');
  assert.deepEqual(loadState(ok, NOW).cart, []);
  const s = fresh();
  s.cart = [{ sku: 'tote', qty: 1 }];
  saveState(ok, s);
  assert.deepEqual(loadState(ok, NOW).cart, [{ sku: 'tote', qty: 1 }]);
  const boom = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.doesNotThrow(() => saveState(boom, s));
  assert.equal(loadState(boom, NOW).orders.length, fresh().orders.length);
  assert.equal(loadState(null, NOW).orders.length, fresh().orders.length);
});
test('loadState drops unknown skus and bad quantities from a saved cart', () => {
  const mem = new Map();
  const ok = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = fresh();
  saveState(ok, { ...s, cart: [{ sku: 'tote', qty: 1 }, { sku: 'ghost', qty: 2 }, { sku: 'mug-cream', qty: -3 }] });
  assert.deepEqual(loadState(ok, NOW).cart, [{ sku: 'tote', qty: 1 }]);
});
test('every product photo exists and is within budget', () => {
  assert.equal(MEDIA.length, PRODUCTS.length);
  const files = MEDIA.map((p) => {
    const path = `demos/shop/${p}`;
    assert.ok(existsSync(path), `${path} missing`);
    return { path, size: statSync(path).size };
  });
  assert.deepEqual(overBudget(files), []);
});

// ---- review fixes ----
import { KEY } from '../../demos/shop/shop.js';
const memStore = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const mineOrder = (over = {}) => ({
  no: 1043, at: NOW - 3 * 86400000, customer: { name: 'Aisyah Contoh', email: 'a@example.com' }, lines: [{ sku: 'tote', qty: 1 }],
  zone: 'pickup', payment: 'fpx', subtotal: 2500, shipping: 0, total: 2500, status: 'paid', mine: true, ...over,
});

test('KEY is the storage key the page listens to', () => assert.equal(KEY, 'kopi-contoh-shop-v1'));
test('a saved own order without a customer, or with bad money fields, is dropped', () => {
  const s = memStore();
  const { customer, ...noCustomer } = mineOrder();
  assert.ok(customer);
  s.m.set(KEY, JSON.stringify({ mine: [noCustomer, mineOrder({ no: 1044, subtotal: 'x' }), mineOrder({ no: 1045, customer: { name: 5, email: 'a@example.com' } })] }));
  assert.equal(loadState(s, NOW).orders.filter((o) => o.mine).length, 0);
});
test('a saved status that is not a known step becomes "paid" (never raw HTML)', () => {
  const s = memStore();
  s.m.set(KEY, JSON.stringify({ mine: [mineOrder({ status: '<img src=x onerror=alert(1)>' })], status: { 1043: '<b>x</b>' } }));
  const o = loadState(s, NOW).orders.find((x) => x.mine);
  assert.equal(o.status, 'paid');
});
test('example orders are placed before a returning visitor’s own order, so numbers and times agree', () => {
  const s = memStore();
  s.m.set(KEY, JSON.stringify({ mine: [mineOrder()] }));
  const st = loadState(s, NOW);
  const mine = st.orders.find((o) => o.mine);
  for (const o of st.orders.filter((x) => !x.mine)) assert.ok(o.at < mine.at, `#${o.no}`);
  assert.deepEqual(st.orders.map((o) => o.no), [1043, 1042, 1041, 1040, 1039, 1038]);
});
