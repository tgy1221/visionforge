// Screens for the Kopi Contoh shop demo: shop, product, cart, checkout, thank-you and the owner view.
// All state lives in this browser (localStorage when allowed); no network calls, no real payment.
import {
  PRODUCTS, ZONES, PAYMENTS, LOW_STOCK, FREE_SHIPPING_FROM, money, findVariant, fromPrice, addToCart, setQty,
  cartLines, cartCount, totals, placeOrder, lowStock, advance, salesSummary, loadState, saveState, clearState, initialState, KEY,
} from './shop.js';

const store = (() => { try { return window.localStorage; } catch { return null; } })();
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const app = document.getElementById('app');
const countEl = document.querySelector('[data-count]');
const cartLink = document.querySelector('[data-nav="cart"]');
const toastEl = document.querySelector('[data-toast]');
const sayEl = document.querySelector('[data-say]');

let state = loadState(store, Date.now());
let pick = { id: null, sku: null, qty: 1 };
const checkout = {
  zone: 'west', payment: 'fpx',
  customer: { name: 'Aisyah Contoh', email: 'aisyah@example.com', address: '12 Jalan Contoh 3, Taman Contoh', city: 'Bandar Contoh', postcode: '47300' },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const product = (id) => PRODUCTS.find((p) => p.id === id) ?? null;
const variantName = (sku) => { const { product: p, variant: v } = findVariant(sku); return p.variants.length > 1 ? `${p.name} (${v.label})` : p.name; };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function ago(at) {
  const min = Math.floor((Date.now() - at) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  if (min < 48 * 60) return 'yesterday';
  return `${Math.floor(min / 1440)} days ago`;
}

function save() {
  saveState(store, state);
  const n = cartCount(state.cart);
  countEl.textContent = n;
  cartLink.setAttribute('aria-label', `Cart, ${n} ${n === 1 ? 'item' : 'items'}`);
}

// Screen readers: re-rendered numbers are not announced by themselves, so say the new value.
function say(text) {
  sayEl.textContent = '';
  setTimeout(() => { sayEl.textContent = text; }, 50);
}

let toastTimer;
function toast(html) {
  toastEl.innerHTML = html;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.textContent = ''; }, 5000);
}

const qtyControl = (key, qty, max, what) => `
  <div class="qty" role="group" aria-label="Quantity${what ? ` of ${esc(what)}` : ''}">
    <button type="button" data-dec="${key}" data-key="dec-${key}" aria-label="One less" ${qty <= 1 ? 'disabled' : ''}>−</button>
    <output>${qty}</output>
    <button type="button" data-inc="${key}" data-key="inc-${key}" aria-label="One more" ${qty >= max ? 'disabled' : ''}>+</button>
  </div>`;

function stockBadge(p) {
  const left = p.variants.map((v) => ({ v, n: state.stock[v.sku] }));
  if (left.every((x) => x.n <= 0)) return '<span class="badge out">Sold out</span>';
  if (p.badge) return `<span class="badge">${esc(p.badge)}</span>`;
  const low = left.find((x) => x.n > 0 && x.n <= LOW_STOCK);
  if (!low) return '';
  return `<span class="badge low">Only ${low.n} left${p.variants.length > 1 ? `: ${esc(low.v.label)}` : ''}</span>`;
}

// ---------- screens ----------

function home() {
  const cards = PRODUCTS.map((p) => {
    const prices = new Set(p.variants.map((v) => v.price));
    const price = prices.size > 1 ? `from ${money(fromPrice(p))}` : money(fromPrice(p));
    return `<a class="card" href="#/p/${p.id}">
      <img src="${p.image}" alt="" width="640" height="640" loading="lazy" />
      <span class="body"><span class="name">${esc(p.name)}</span><span class="price">${price}</span>${stockBadge(p)}</span>
    </a>`;
  }).join('');
  return {
    title: 'Shop', nav: 'shop',
    html: `<h1 tabindex="-1">Kopi, kaya and kopitiam things, sent to your door.</h1>
      <p class="lead">From our café in Taman Contoh to anywhere in Malaysia. Free delivery from ${money(FREE_SHIPPING_FROM)}.</p>
      <a class="promo" href="#/p/cny-hamper"><b>CNY hampers</b><span>Pre-order now, ships from 12 Jan →</span></a>
      <h2 class="sr">All products</h2>
      <div class="grid">${cards}</div>`,
  };
}

function productView(p) {
  const inStock = p.variants.find((v) => state.stock[v.sku] > 0);
  if (pick.id !== p.id || (state.stock[pick.sku] <= 0 && inStock)) {
    pick = { id: p.id, sku: (inStock ?? p.variants[0]).sku, qty: 1 };
  }
  const v = findVariant(pick.sku).variant;
  const left = state.stock[pick.sku];
  pick.qty = Math.max(1, Math.min(pick.qty, left));
  const options = p.variants.length > 1
    ? `<fieldset><legend>${esc(p.option)}</legend><div class="pills">${p.variants.map((x) => `
        <label class="pill"><input type="radio" name="variant" value="${x.sku}" data-key="v-${x.sku}" ${x.sku === pick.sku ? 'checked' : ''}
          ${state.stock[x.sku] <= 0 ? 'disabled' : ''} /><span>${esc(x.label)}</span></label>`).join('')}</div></fieldset>`
    : `<p class="note">${esc(p.option)}: ${esc(v.label)}</p>`;
  const stockNote = left <= 0 ? '<p class="note low">Sold out</p>'
    : left <= LOW_STOCK ? `<p class="note low">Only ${left} left</p>` : '<p class="note">In stock</p>';
  return {
    title: p.name, nav: 'shop',
    html: `<a class="back" href="#/">← All products</a>
      <div class="product">
        <img src="${p.image}" alt="${esc(p.alt)}" width="640" height="640" />
        <div>
          <h1 tabindex="-1">${esc(p.name)}</h1>
          ${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}
          <p class="price-big">${money(v.price)}</p>
          <p class="blurb">${esc(p.blurb)}</p>
          ${options}
          ${stockNote}
          <div class="row">
            ${left > 0 ? qtyControl('pick', pick.qty, left) : ''}
            <button type="button" class="btn" data-add data-key="add" ${left <= 0 ? 'disabled' : ''}>Add to cart · ${money(v.price * pick.qty)}</button>
          </div>
          <ul class="details">${p.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
        </div>
      </div>`,
    bind() {
      app.querySelectorAll('input[name="variant"]').forEach((r) => r.addEventListener('change', () => {
        pick.sku = r.value;
        render({ focusKey: `v-${r.value}` });
        const n = state.stock[pick.sku];
        say(`${findVariant(pick.sku).variant.label}, ${money(findVariant(pick.sku).variant.price)}. ${n <= LOW_STOCK ? `Only ${n} left.` : 'In stock.'}`);
      }));
      const step = (d, key) => {
        pick.qty += d;
        render({ focusKey: key });
        say(`Quantity ${pick.qty}, ${money(findVariant(pick.sku).variant.price * pick.qty)}.`);
      };
      app.querySelector('[data-dec="pick"]')?.addEventListener('click', () => step(-1, 'dec-pick'));
      app.querySelector('[data-inc="pick"]')?.addEventListener('click', () => step(1, 'inc-pick'));
      app.querySelector('[data-add]').addEventListener('click', () => {
        const had = state.cart.find((l) => l.sku === pick.sku)?.qty ?? 0;
        state = { ...state, cart: addToCart(state.cart, pick.sku, pick.qty, state.stock) };
        const added = (state.cart.find((l) => l.sku === pick.sku)?.qty ?? 0) - had;
        save();
        toast(added > 0
          ? `Added ${added} × ${esc(variantName(pick.sku))}. <a href="#/cart">View cart</a>`
          : `All ${state.stock[pick.sku]} in stock are already in your cart. <a href="#/cart">View cart</a>`);
      });
    },
  };
}

function cartView() {
  if (!state.cart.length) {
    return {
      title: 'Cart', nav: 'cart',
      html: `<h1 tabindex="-1">Your cart</h1><p class="lead">Your cart is empty.</p>
        <div class="row"><a class="btn" href="#/">Browse the shop</a></div>`,
    };
  }
  const lines = cartLines(state.cart);
  const sub = lines.reduce((a, l) => a + l.total, 0);
  const gap = FREE_SHIPPING_FROM - sub;
  return {
    title: 'Cart', nav: 'cart',
    html: `<h1 tabindex="-1">Your cart</h1>
      <div class="lines">${lines.map((l) => `
        <div class="line">
          <img src="${l.image}" alt="" width="72" height="72" />
          <div class="what"><b>${esc(l.name)}</b><small>${esc(l.option)} · ${money(l.unit)} each</small></div>
          <div class="ctrl">
            ${qtyControl(`c-${l.sku}`, l.qty, state.stock[l.sku], variantName(l.sku))}
            <b>${money(l.total)}</b>
            <button type="button" class="link" data-remove="${l.sku}">Remove<span class="sr"> ${esc(variantName(l.sku))}</span></button>
          </div>
        </div>`).join('')}
      </div>
      <div class="summary">
        <div><span>Subtotal</span><b>${money(sub)}</b></div>
        <div><span>Delivery</span><span>${gap <= 0 ? 'Free' : 'Worked out at checkout'}</span></div>
        <p class="nudge">${gap > 0 ? `Add ${money(gap)} more for free delivery.` : 'Your order ships free.'}</p>
      </div>
      <div class="row"><a class="btn" href="#/checkout">Checkout</a><a href="#/">Keep shopping</a></div>`,
    bind() {
      for (const l of state.cart) {
        app.querySelector(`[data-dec="c-${l.sku}"]`).addEventListener('click', () => change(l.sku, l.qty - 1, `dec-c-${l.sku}`));
        app.querySelector(`[data-inc="c-${l.sku}"]`).addEventListener('click', () => change(l.sku, l.qty + 1, `inc-c-${l.sku}`));
      }
      app.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => {
        const name = variantName(b.dataset.remove);
        state = { ...state, cart: setQty(state.cart, b.dataset.remove, 0, state.stock) };
        save();
        render({ focusHeading: true });
        toast(`Removed ${esc(name)}.`);
      }));
    },
  };
}

function change(sku, qty, focusKey) {
  state = { ...state, cart: setQty(state.cart, sku, qty, state.stock) };
  save();
  render({ focusKey });
  const line = cartLines(state.cart).find((l) => l.sku === sku);
  if (line) say(`${variantName(sku)}: quantity ${line.qty}, ${money(line.total)}. Subtotal ${money(totals(state.cart, 'pickup').subtotal)}.`);
}

function checkoutView() {
  const t = totals(state.cart, checkout.zone);
  const c = checkout.customer;
  const pickup = checkout.zone === 'pickup';
  const field = (key, label, attrs = '') => `<label class="field"><span>${label}</span>
    <input name="${key}" value="${esc(c[key] ?? '')}" autocomplete="off" ${attrs} /></label>`;
  const zones = Object.entries(ZONES).map(([k, z]) => {
    const fee = t.subtotal >= FREE_SHIPPING_FROM || z.fee === 0 ? 'Free' : money(z.fee);
    return `<label><input type="radio" name="zone" value="${k}" data-key="z-${k}" ${k === checkout.zone ? 'checked' : ''} /><span>${esc(z.label)}</span><span>${fee}</span></label>`;
  }).join('');
  const pays = Object.entries(PAYMENTS).map(([k, label]) => `<label><input type="radio" name="payment" value="${k}" ${k === checkout.payment ? 'checked' : ''} /><span>${esc(label)}</span></label>`).join('');
  return {
    title: 'Checkout', nav: 'cart',
    html: `<a class="back" href="#/cart">← Back to cart</a>
      <h1 tabindex="-1">Checkout</h1>
      <form class="checkout" novalidate data-form>
        <div>
          <fieldset><legend>Delivery</legend><div class="choice">${zones}</div></fieldset>
          <fieldset><legend>Your details</legend>
            <p class="note">Filled in with example details. Change them if you like: nothing you type leaves your browser. It is kept only in this browser, and Reset the demo in the owner view clears it.</p>
            ${field('name', 'Name')}
            ${field('email', 'Email', 'type="email"')}
            <div ${pickup ? 'hidden' : ''}>
              ${field('address', 'Address')}
              <div class="two">${field('city', 'Town or city')}${field('postcode', 'Postcode', 'inputmode="numeric" maxlength="5"')}</div>
            </div>
          </fieldset>
          <fieldset><legend>Payment</legend><div class="choice">${pays}</div>
            <p class="note">In a real shop this step opens the payment page of Billplz, iPay88 or Stripe. This demo takes no money and never asks for card details.</p>
          </fieldset>
          <p class="error" role="alert" data-error></p>
        </div>
        <aside class="summary" aria-label="Order summary">
          ${cartLines(state.cart).map((l) => `<div><span>${l.qty} × ${esc(variantName(l.sku))}</span><span>${money(l.total)}</span></div>`).join('')}
          <div class="total"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
          <div><span>Delivery</span><span>${t.shipping ? money(t.shipping) : 'Free'}</span></div>
          <div class="total"><span>Total</span><span>${money(t.total)}</span></div>
          <button class="btn" type="submit" style="width: 100%; margin-top: 14px">Pay ${money(t.total)} (demo)</button>
        </aside>
      </form>`,
    bind() {
      const form = app.querySelector('[data-form]');
      form.querySelectorAll('input:not([type="radio"])').forEach((i) => i.addEventListener('input', () => { c[i.name] = i.value; }));
      form.querySelectorAll('input[name="zone"]').forEach((r) => r.addEventListener('change', () => {
        checkout.zone = r.value;
        render({ focusKey: `z-${r.value}` });
        say(`${ZONES[r.value].label}. Total ${money(totals(state.cart, r.value).total)}.`);
      }));
      form.querySelectorAll('input[name="payment"]').forEach((r) => r.addEventListener('change', () => { checkout.payment = r.value; }));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        refresh(); // another tab may have ordered or reset since this page last looked
        let placed;
        try {
          placed = placeOrder(state, { zone: checkout.zone, customer: pickup ? { name: c.name, email: c.email } : c, payment: checkout.payment, now: Date.now() });
        } catch (err) {
          form.querySelector('[data-error]').textContent = err.message;
          return;
        }
        state = placed.state;
        save();
        form.querySelector('[type="submit"]').disabled = true;
        const overlay = document.createElement('div');
        overlay.className = 'paying';
        overlay.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="pay-title" aria-describedby="pay-note" tabindex="-1">
          <div class="spinner" aria-hidden="true"></div><p id="pay-title"><b>Opening the payment page…</b></p>
          <p class="note" id="pay-note">Demo: no money is taken. A real shop shows the bank or card page here.</p></div>`;
        const behind = document.querySelectorAll('body > :not(.paying):not(script)');
        behind.forEach((el) => { el.inert = true; });
        document.body.append(overlay);
        overlay.firstElementChild.focus();
        setTimeout(() => {
          behind.forEach((el) => { el.inert = false; });
          overlay.remove();
          location.hash = `#/done/${placed.order.no}`;
        }, reduced ? 1200 : 1800);
      });
    },
  };
}

function doneView(no) {
  const o = state.orders.find((x) => x.no === no && x.mine);
  if (!o) return home();
  const first = o.customer.name.split(' ')[0];
  return {
    title: `Order #${o.no}`, nav: null,
    html: `<div class="done">
      <h1 tabindex="-1">Thank you, ${esc(first)}!</h1>
      <p class="lead">Order #${o.no} is paid (demo). ${o.zone === 'pickup'
        ? 'We will email you when it is ready to collect at the café.'
        : `We will email a tracking number when it ships to ${esc(o.customer.city)}.`}</p>
      <div class="summary">
        ${o.lines.map((l) => `<div><span>${l.qty} × ${esc(variantName(l.sku))}</span><span>${money(findVariant(l.sku).variant.price * l.qty)}</span></div>`).join('')}
        <div class="total"><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
        <div><span>Delivery: ${esc(ZONES[o.zone].label)}</span><span>${o.shipping ? money(o.shipping) : 'Free'}</span></div>
        <div class="total"><span>Total</span><span>${money(o.total)}</span></div>
        <div><span>Paid with</span><span>${esc(PAYMENTS[o.payment])}</span></div>
      </div>
      <div class="callout"><b>Now see the other side.</b> The shop owner gets this order straight away, with the stock already
        taken off. In a real shop they also get an email alert.</div>
      <div class="row"><a class="btn" href="#/owner">See it in the owner view</a><a class="btn ghost" href="#/">Keep shopping</a></div>
    </div>`,
  };
}

function ownerView() {
  const fresh = state.orders.filter((o) => o.mine && o.status === 'paid' && Date.now() - o.at < 86400000);
  const low = lowStock(state.stock);
  const sum = salesSummary(state.orders, Date.now());
  const rows = state.orders.map((o) => `
    <tr class="${o.mine ? 'mine' : ''}" data-key="row-${o.no}" tabindex="-1">
      <td data-label="Order"><span>#${o.no}${o.mine ? ' <span class="badge">Yours</span>' : ''}</span></td>
      <td data-label="Placed">${ago(o.at)}</td>
      <td data-label="Customer">${esc(o.customer.name)}</td>
      <td data-label="Items">${o.lines.map((l) => `${l.qty} × ${esc(variantName(l.sku))}`).join('<br />')}</td>
      <td data-label="Delivery">${esc(ZONES[o.zone].label)}</td>
      <td data-label="Total">${money(o.total)}</td>
      <td data-label="Status"><span class="status ${o.status}">${cap(o.status)}</span></td>
      <td data-label="Next step">${o.status === 'shipped' ? 'Done'
        : `<button type="button" class="btn small" data-advance="${o.no}" data-key="adv-${o.no}">Mark ${advance(o.status)}<span class="sr"> order ${o.no}</span></button>`}</td>
    </tr>`).join('');
  const stockRows = PRODUCTS.flatMap((p) => p.variants.map((v) => {
    const n = state.stock[v.sku];
    const flag = n <= 0 ? ' <span class="badge out">Sold out</span>' : n <= LOW_STOCK ? ' <span class="badge low">Low</span>' : '';
    return `<tr><td data-label="Product">${esc(p.name)}</td><td data-label="Option">${esc(v.label)}</td><td data-label="In stock"><span>${n}${flag}</span></td></tr>`;
  })).join('');
  return {
    title: 'Owner view', nav: 'owner',
    html: `<div class="owner-head">
        <div><h1 tabindex="-1">Owner view</h1>
          <p class="lead">What the café owner sees when orders come in. In a real shop this page sits behind a login.</p></div>
        <button type="button" class="btn ghost small" data-reset>Reset the demo</button>
      </div>
      <div class="alerts">
        ${fresh.map((o) => `<p class="alert new"><b>New order #${o.no}</b> from ${esc(o.customer.name)} · ${money(o.total)} · ${ago(o.at)}</p>`).join('')}
        ${low.length ? `<p class="alert low"><b>Low stock:</b> ${low.map((sku) => `${esc(variantName(sku))}: ${state.stock[sku] > 0 ? `${state.stock[sku]} left` : 'sold out'}`).join(' · ')}</p>` : ''}
      </div>
      <dl class="stats">
        <div class="stat"><dt>Orders, last 24 h</dt><dd>${sum.ordersToday}</dd></div>
        <div class="stat"><dt>Sales, last 24 h</dt><dd>${money(sum.today)}</dd></div>
        <div class="stat"><dt>Sales, 7 days</dt><dd>${money(sum.week)}</dd></div>
      </dl>
      <section class="panel"><h2>Orders</h2>
        <table><thead><tr><th>Order</th><th>Placed</th><th>Customer</th><th>Items</th><th>Delivery</th><th>Total</th><th>Status</th><th>Next step</th></tr></thead>
        <tbody>${rows}</tbody></table>
      </section>
      <section class="panel"><h2>Stock</h2>
        <table><thead><tr><th>Product</th><th>Option</th><th>In stock</th></tr></thead><tbody>${stockRows}</tbody></table>
      </section>`,
    bind() {
      app.querySelectorAll('[data-advance]').forEach((b) => b.addEventListener('click', () => {
        const no = Number(b.dataset.advance);
        let next;
        state = { ...state, orders: state.orders.map((o) => (o.no === no ? { ...o, status: (next = advance(o.status)) } : o)) };
        save();
        render({ focusKey: `adv-${no}`, fallbackKey: `row-${no}` });
        toast(`Order #${no} marked ${next}. In a real shop the customer gets an email.`);
      }));
      app.querySelector('[data-reset]').addEventListener('click', () => {
        clearState(store);
        state = initialState(Date.now());
        pick = { id: null, sku: null, qty: 1 };
        save();
        render({ focusKey: null, focusHeading: true });
        toast('Demo reset: example orders and stock are back.');
      });
    },
  };
}

// ---------- router ----------

function screen() {
  const [page, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (page === 'p' && product(arg)) return productView(product(arg));
  if (page === 'cart') return cartView();
  if (page === 'checkout') return state.cart.length ? checkoutView() : cartView();
  if (page === 'done') return doneView(Number(arg));
  if (page === 'owner') return ownerView();
  return home();
}

function render({ focusKey = null, fallbackKey = null, focusHeading = false } = {}) {
  let view;
  try {
    view = screen();
  } catch {
    // Saved data this page cannot read: start the demo fresh rather than show a blank page.
    clearState(store);
    state = initialState(Date.now());
    view = screen();
  }
  app.innerHTML = view.html;
  document.title = `${view.title} — Kopi Contoh Shop (demo)`;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === view.nav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  view.bind?.();
  // Keep focus where the visitor was: the same control, its enabled twin in a quantity stepper, a fallback, or the heading.
  const target = focusKey && app.querySelector(`[data-key="${focusKey}"]`);
  const twin = target?.closest('.qty')?.querySelector('button:not(:disabled)');
  const fallback = fallbackKey && app.querySelector(`[data-key="${fallbackKey}"]`);
  if (target && !target.disabled) target.focus();
  else if (twin) twin.focus();
  else if (fallback) fallback.focus();
  else if (focusKey || focusHeading) app.querySelector('h1')?.focus();
}

// Another tab saved (an order, a status change, a reset): load it, so tabs never overwrite each other.
function refresh() {
  state = loadState(store, Date.now());
}
window.addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== KEY) return;
  if (document.querySelector('.paying')) return;
  refresh();
  const n = cartCount(state.cart);
  countEl.textContent = n;
  cartLink.setAttribute('aria-label', `Cart, ${n} ${n === 1 ? 'item' : 'items'}`);
  // Don't pull a text field out from under someone typing at checkout; the next screen shows the new state.
  if (document.activeElement?.matches?.('#app input:not([type="radio"])')) return;
  render({ focusKey: document.activeElement?.dataset?.key ?? null });
});

window.addEventListener('hashchange', () => {
  render({ focusHeading: true });
  window.scrollTo(0, 0);
});
save();
render();
