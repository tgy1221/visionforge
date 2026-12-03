// Shop logic for the made-up "Kopi Contoh" online shop demo: catalog, cart, shipping, stock and orders.
// Pure functions, no DOM and no network: nothing a visitor types leaves the browser. Prices are in sen
// (RM 1 = 100 sen) so totals never pick up floating-point cents.

export const LOW_STOCK = 5;
export const FREE_SHIPPING_FROM = 10000;
export const ZONES = {
  west: { label: 'West Malaysia', fee: 800, needsAddress: true },
  east: { label: 'Sabah & Sarawak', fee: 1500, needsAddress: true },
  pickup: { label: 'Pick up at the café', fee: 0, needsAddress: false },
};
export const PAYMENTS = {
  fpx: 'Online banking (FPX)',
  card: 'Credit or debit card',
  ewallet: 'E-wallet or DuitNow QR',
};
export const STATUSES = ['paid', 'packed', 'shipped'];

// Alt text describes the AI-generated product photo in media/<id>.webp.
const ALT = {
  'kopi-powder': 'A kraft paper pouch of kopi powder beside a small heap of roasted coffee beans and a heap of ground coffee',
  'drip-bags': 'A kraft box of single-cup coffee drip bags, with one bag hanging open on a white mug',
  kaya: 'Two glass jars of kaya, one pale green pandan and one golden-brown gula melaka, beside a slice of toast spread with kaya',
  'teh-tarik': 'A box of teh tarik sachets next to a glass of frothy pulled tea',
  'sock-set': 'A cloth kopi sock on a metal stand beside a white enamel pot with a dark blue rim',
  mug: 'Two enamel mugs, one cream and one green, each printed with a cartoon tapir',
  tote: 'A natural cotton tote bag printed with a cartoon tapir holding a cup, with a jar and a coffee pouch inside',
  'cny-hamper': 'A red gift box holding kopi powder, two kaya jars, drip bags and a mug, with mandarin oranges beside it',
};

export const PRODUCTS = [
  {
    id: 'kopi-powder', name: 'Kopitiam Kopi Powder', option: 'Size',
    blurb: 'Robusta roasted with butter and a little sugar, the way our kopi is pulled every morning.',
    details: ['For a kopi sock, a plunger or a drip filter', 'Roasted in small batches every week', 'Resealable pouch'],
    variants: [
      { sku: 'kopi-250', label: '250 g', price: 1600 },
      { sku: 'kopi-500', label: '500 g', price: 2900 },
      { sku: 'kopi-1kg', label: '1 kg', price: 5400 },
    ],
  },
  {
    id: 'drip-bags', name: 'Kopi-O Drip Bags', option: 'Pack',
    blurb: 'Ten single-cup drip bags. Hang one on a mug, pour hot water, wait two minutes.',
    details: ['Kopi-O: black, no sugar added', 'Each bag sealed for freshness'],
    variants: [{ sku: 'drip-10', label: 'Box of 10', price: 2200 }],
  },
  {
    id: 'kaya', name: 'Kaya Jar, 300 g', option: 'Flavour',
    blurb: 'Made in our kitchen with eggs, coconut milk and pandan. The same kaya as on our toast.',
    details: ['Keep in the fridge after opening', 'Best within 3 weeks'],
    variants: [
      { sku: 'kaya-pandan', label: 'Pandan', price: 1400 },
      { sku: 'kaya-gula', label: 'Gula Melaka', price: 1500 },
    ],
  },
  {
    id: 'teh-tarik', name: 'Teh Tarik 3-in-1', option: 'Pack',
    blurb: 'Strong black tea with milk and sugar already in. Add hot water and pull it if you can.',
    details: ['15 sachets', 'Halal ingredients'],
    variants: [{ sku: 'teh-15', label: '15 sachets', price: 1800 }],
  },
  {
    id: 'sock-set', name: 'Kopi Sock Brewing Set', option: 'Set',
    blurb: 'A cloth kopi sock, a metal stand and a 1 L enamel pot: everything to brew kopi the old way.',
    details: ['Sock is reusable: rinse, never use soap', 'Pot works on gas and induction'],
    variants: [{ sku: 'sock-set', label: 'Full set', price: 4500 }],
  },
  {
    id: 'mug', name: 'Abang Tapi Enamel Mug', option: 'Colour',
    blurb: 'Our tapir barista on a classic enamel mug. Holds a large kopi.',
    details: ['350 ml', 'Hand wash'],
    variants: [
      { sku: 'mug-cream', label: 'Cream', price: 2900 },
      { sku: 'mug-green', label: 'Pandan green', price: 2900 },
    ],
  },
  {
    id: 'tote', name: 'Abang Tapi Tote Bag', option: 'Size',
    blurb: 'Heavy cotton tote with Abang Tapi on the front. Fits a laptop and two jars of kaya.',
    details: ['38 × 42 cm', 'Machine wash cold'],
    variants: [{ sku: 'tote', label: 'One size', price: 2500 }],
  },
  {
    id: 'cny-hamper', name: 'CNY Kopi Hamper', option: 'Box', badge: 'Pre-order · ships from 12 Jan',
    blurb: '500 g kopi powder, two kaya jars, ten drip bags and an Abang Tapi mug in a red gift box.',
    details: ['Gift card with your message included', 'Ships from 12 January, in time for the reunion dinner'],
    variants: [{ sku: 'hamper', label: 'Gift box', price: 11800 }],
  },
].map((p) => ({ ...p, image: `media/${p.id}.webp`, alt: ALT[p.id] }));

export const MEDIA = PRODUCTS.map((p) => p.image);

const START_STOCK = {
  'kopi-250': 24, 'kopi-500': 18, 'kopi-1kg': 9, 'drip-10': 30, 'kaya-pandan': 14, 'kaya-gula': 4,
  'teh-15': 20, 'sock-set': 7, 'mug-cream': 12, 'mug-green': 6, tote: 15, hamper: 40,
};

const VARIANTS = new Map(PRODUCTS.flatMap((p) => p.variants.map((v) => [v.sku, { product: p, variant: v }])));

export const money = (sen) => `RM ${(sen / 100).toFixed(2)}`;
export const findVariant = (sku) => VARIANTS.get(sku) ?? null;
export const fromPrice = (product) => Math.min(...product.variants.map((v) => v.price));

const clamp = (qty, max) => Math.max(0, Math.min(Math.floor(qty), max));

export function addToCart(cart, sku, qty, stock) {
  if (!findVariant(sku) || !(qty > 0)) return cart;
  const have = cart.find((l) => l.sku === sku)?.qty ?? 0;
  return setQty(cart, sku, have + qty, stock);
}

export function setQty(cart, sku, qty, stock) {
  if (!findVariant(sku)) return cart;
  const n = clamp(qty, stock[sku] ?? 0);
  const rest = cart.filter((l) => l.sku !== sku);
  if (n === 0) return rest;
  const at = cart.findIndex((l) => l.sku === sku);
  const line = { sku, qty: n };
  if (at === -1) return [...rest, line];
  return [...cart.slice(0, at), line, ...cart.slice(at + 1)];
}

export function cartLines(cart) {
  return cart.map(({ sku, qty }) => {
    const { product, variant } = findVariant(sku);
    return { sku, qty, name: product.name, option: variant.label, image: product.image, unit: variant.price, total: variant.price * qty };
  });
}

export const cartCount = (cart) => cart.reduce((n, l) => n + l.qty, 0);

export function shippingFee(subtotal, zone) {
  const z = Object.hasOwn(ZONES, zone) ? ZONES[zone] : null;
  if (!z) throw new Error('Unknown delivery zone');
  return subtotal >= FREE_SHIPPING_FROM ? 0 : z.fee;
}

export function totals(cart, zone) {
  const subtotal = cartLines(cart).reduce((a, l) => a + l.total, 0);
  const shipping = shippingFee(subtotal, zone);
  return { subtotal, shipping, total: subtotal + shipping };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const blank = (s) => !String(s ?? '').trim();

export function placeOrder(state, { zone, customer, payment, now }) {
  if (!state.cart.length) throw new Error('Your cart is empty');
  for (const { sku, qty } of state.cart) {
    if ((state.stock[sku] ?? 0) < qty) throw new Error(`Not enough stock for ${findVariant(sku).product.name}`);
  }
  if (!Object.hasOwn(ZONES, zone)) throw new Error('Unknown delivery zone');
  if (!Object.hasOwn(PAYMENTS, payment)) throw new Error('Choose a payment method');
  if (blank(customer?.name)) throw new Error('Enter your name');
  if (!EMAIL.test(String(customer?.email ?? '').trim())) throw new Error('Enter a valid email');
  if (ZONES[zone].needsAddress && (blank(customer.address) || blank(customer.city) || blank(customer.postcode))) {
    throw new Error('Enter a delivery address');
  }
  const { subtotal, shipping, total } = totals(state.cart, zone);
  const stock = { ...state.stock };
  for (const { sku, qty } of state.cart) stock[sku] -= qty;
  const no = Math.max(0, ...state.orders.map((o) => o.no)) + 1;
  const order = {
    no, at: now, customer: trimAll(customer), lines: state.cart.map((l) => ({ ...l })), zone, payment,
    subtotal, shipping, total, status: 'paid', mine: true,
  };
  return { state: { ...state, stock, cart: [], orders: [order, ...state.orders] }, order };
}

const trimAll = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v ?? '').trim()]));

export const lowStock = (stock) => Object.keys(stock).filter((sku) => findVariant(sku) && stock[sku] <= LOW_STOCK);

export function advance(status) {
  const i = STATUSES.indexOf(status);
  return STATUSES[Math.min(i + 1, STATUSES.length - 1)];
}

const DAY = 86400000;
export function salesSummary(orders, now) {
  const since = (ms) => orders.filter((o) => now - o.at < ms && o.at <= now);
  const today = since(DAY);
  return {
    today: today.reduce((a, o) => a + o.total, 0),
    week: since(7 * DAY).reduce((a, o) => a + o.total, 0),
    ordersToday: today.length,
  };
}

// Example orders, always placed relative to "now" so the owner view looks alive on any day.
const SEED = [
  { no: 1038, ago: 3 * DAY + 5 * 3600000, name: 'Priya Contoh', lines: [['kopi-1kg', 1], ['drip-10', 2]], zone: 'west', payment: 'fpx', status: 'shipped' },
  { no: 1039, ago: 2 * DAY + 2 * 3600000, name: 'Ah Hock Contoh', lines: [['hamper', 2]], zone: 'east', payment: 'card', status: 'shipped' },
  { no: 1040, ago: DAY + 3 * 3600000, name: 'Siti Contoh', lines: [['kaya-pandan', 3], ['mug-green', 1]], zone: 'west', payment: 'ewallet', status: 'packed' },
  { no: 1041, ago: 2 * 3600000, name: 'Wei Jie Contoh', lines: [['kopi-500', 1], ['teh-15', 1]], zone: 'pickup', payment: 'fpx', status: 'paid' },
  { no: 1042, ago: 35 * 60000, name: 'Nurul Contoh', lines: [['hamper', 1], ['tote', 1]], zone: 'west', payment: 'ewallet', status: 'paid' },
];

function seedOrders(now) {
  return SEED.map((s) => {
    const cart = s.lines.map(([sku, qty]) => ({ sku, qty }));
    const t = totals(cart, s.zone);
    const email = `${s.name.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '')}@example.com`;
    return {
      no: s.no, at: now - s.ago, customer: { name: s.name, email }, lines: cart, zone: s.zone, payment: s.payment,
      ...t, status: s.status, mine: false,
    };
  }).reverse();
}

export const initialState = (now) => ({ stock: { ...START_STOCK }, orders: seedOrders(now), cart: [] });

// Saved: the visitor's cart, their own orders and any status changes. Example orders are rebuilt each visit.
export const KEY = 'kopi-contoh-shop-v1';

export function loadState(storage, now) {
  let saved = null;
  try { saved = JSON.parse(storage?.getItem(KEY) ?? 'null'); } catch { saved = null; }
  if (!saved || typeof saved !== 'object') return initialState(now);
  const mine = (Array.isArray(saved.mine) ? saved.mine.filter(validOrder) : []).map(cleanOrder);
  // Example orders are dated before the visitor's own first order, so numbers and times run the same way.
  const state = initialState(Math.min(now, ...mine.map((o) => o.at)));
  for (const o of mine) for (const { sku, qty } of o.lines) state.stock[sku] = Math.max(0, state.stock[sku] - qty);
  state.orders = [...mine, ...state.orders].sort((a, b) => b.no - a.no);
  const status = saved.status && typeof saved.status === 'object' ? saved.status : {};
  for (const o of state.orders) if (STATUSES.includes(status[o.no])) o.status = status[o.no];
  const cart = Array.isArray(saved.cart) ? saved.cart : [];
  for (const l of cart) {
    if (l && typeof l.sku === 'string' && Number.isInteger(l.qty) && l.qty > 0) state.cart = setQty(state.cart, l.sku, l.qty, state.stock);
  }
  return state;
}

const LAST_SEED = Math.max(...SEED.map((s) => s.no));
const isText = (v) => typeof v === 'string';

function validOrder(o) {
  return Boolean(o) && Number.isInteger(o.no) && o.no > LAST_SEED && Number.isFinite(o.at) && Array.isArray(o.lines) && o.lines.length > 0
    && o.lines.every((l) => findVariant(l?.sku) && Number.isInteger(l.qty) && l.qty > 0)
    && Object.hasOwn(ZONES, o.zone) && Object.hasOwn(PAYMENTS, o.payment)
    && [o.subtotal, o.shipping, o.total].every(Number.isFinite)
    && Boolean(o.customer) && isText(o.customer.name) && isText(o.customer.email);
}

// Keep only the fields the page uses, in the shapes it expects.
function cleanOrder(o) {
  const c = o.customer;
  return {
    no: o.no, at: o.at, lines: o.lines.map((l) => ({ sku: l.sku, qty: l.qty })), zone: o.zone, payment: o.payment,
    subtotal: o.subtotal, shipping: o.shipping, total: o.total, status: STATUSES.includes(o.status) ? o.status : 'paid', mine: true,
    customer: Object.fromEntries(['name', 'email', 'address', 'city', 'postcode'].filter((k) => isText(c[k])).map((k) => [k, c[k]])),
  };
}

export function saveState(storage, state) {
  const data = {
    cart: state.cart,
    mine: state.orders.filter((o) => o.mine),
    status: Object.fromEntries(state.orders.map((o) => [o.no, o.status])),
  };
  try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* private mode or blocked storage: the demo still works */ }
}

export function clearState(storage) {
  try { storage?.removeItem(KEY); } catch { /* ignore */ }
}
