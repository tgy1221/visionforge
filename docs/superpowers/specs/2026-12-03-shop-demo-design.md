# Shop demo — short design (2026-12-03)

Size: a small project. Builder calls are marked "(call)".

## Why
Every small-business package should have a demo a prospect can click. The E-commerce Site package (RM 5,500:
catalog + variants, payment gateway, order dashboard, stock + low-stock alerts) has none. A prospect should feel
both sides of what they'd buy: a shop their customers can order from on a phone, and the owner's screen where the
order lands and stock goes down.

## Goals
- Storefront with 8 products, some with variants (size, flavour, colour); product page; cart.
- Checkout: delivery choice, customer details, a payment-method step that takes no money, order confirmation.
- Owner view: the visitor's order appears next to example orders, status buttons (paid → packed → shipped),
  stock table that dropped with the order, a low-stock alert, simple sales totals.
- Works on a 320 px phone; honest labels everywhere.

## Non-goals
Real payments, accounts, a server, emails, a Malay version (later), search, more than 8 products.

## Anti-goals
- Anything that looks like a real shop or brand.
- Card-number fields or anything else that collects real payment or personal data.
- Photos passed off as real products (they are AI-generated and labelled so).

## Approaches
- **A. Kopi Contoh's own online shop (picked, call).** The same made-up café as the landing page and the ads demo:
  kopi powder, kaya, drip bags, a mascot mug, a CNY hamper pre-order. One made-up business across three packages
  shows how they stack, and the hamper is timely for CNY 2027.
- B. A different business (e.g. a batik boutique with sizes): shows range, but needs a new brand and more photos.
- C. A generic template shop: the weakest sell.

## How (calls)
- `demos/shop/index.html` + `shop.js` (pure logic: catalog, prices, cart, shipping, stock, orders; tested with
  node:test in `scripts/lib/shop-demo.test.mjs`) + `ui.js` (DOM, hash routes `#/`, `#/p/<id>`, `#/cart`,
  `#/checkout`, `#/done/<n>`, `#/owner`).
- State in localStorage, wrapped in try/catch; the page works without it. Example orders are seeded.
- Shipping: West Malaysia RM 8, East Malaysia RM 15, free from RM 100; self-pickup at the café free. No tax line.
- Payment step: Online banking (FPX) / Card / e-wallet (DuitNow QR), then "Pay (demo)". No input fields. Note: a
  real shop opens Billplz, iPay88 or Stripe here; this demo takes no money.
- Customer details are prefilled with example data (example.com email, made-up address); no phone field; a note
  says nothing leaves the browser.
- Product photos: AI-generated, labelled, webp within the site's 150 KB budget.
- Site: a third card in the small-business Demos section ("Matches: E-commerce Site"), a "Shop online" link on the
  café demo, `site.config.mjs` labels ("made-up business", "no real payment") and unlisted entry.

## Left to the builder
Styling (reuse the café palette), exact copy, product names and prices.
