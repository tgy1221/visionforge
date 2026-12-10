# Fuller café and clinic demos: design

Date: 2026-12-09 · Branch: `fuller-demos` · Status: approved by Yuan ("yes u can just run", approach C, package tags on)

## Why
The café demo (`demos/cafe/`, Kopi Contoh) and the dental clinic demo (`demos/clinic/`, Klinik Gigi Contoh) are the
first demos a small business opens, and today they are thin: one short page each. Yuan wants both to feel like the
best café and dental sites: more features, done in their style. Visitors should leave thinking "I want a site like
that", and know which package each part comes from.

## Goals
- Each demo shows the features top café and dental sites have, working on a 320 px phone, a 375 px phone and desktop.
- Every section carries a small **package tag** naming the Vision Forge package it comes with, so nobody expects the
  whole café site for the price of a one-page package.
- Each demo keeps the shape of the package its card sells: the café stays **one page** (Corporate Landing Page, with
  tagged add-ons); the clinic becomes a **5-page site** (Business Website) with the chat assistant on every page.
- Both chat assistants answer only from facts their pages state; tests prove it.

## Non-goals
- No real payment, booking system, email sending or data collection. Nothing leaves the browser.
- No BM / 中文 language switch (later), no new AI photos, no changes to the WhatsApp, shop, app or growth demos.
- No treatment prices on the clinic demo (see Constraints). No patient before/after photos, no testimonials or reviews.

## Anti-goals (a failure even if it works)
- Anything that reads as a real business, names a real brand, or names a site used for inspiration.
- A tag that shows a price, or a feature tagged with a package that doesn't include it.
- The 3D menu, the café ↔ WhatsApp / app / growth / shop links, or any guarantee an existing test gives. (A test that
  reads the text of code that moves, such as the chat widget's focus check, moves with it and keeps its guarantee.)
  (call)
- A clinic page that reads as price advertising or promises results ("painless", "best", "guaranteed").

## Constraints
- Rule 8 (demos): "Contoh" names, "made-up business" banner on every page, `noindex`, contact links go to
  `hello@example.com`, the bot answers only what its page says. Rule 3: no phone numbers, `tel:`, `sms:` or WhatsApp
  links. Demos keep their own `<style>`.
- Dental advertising: the clinic demo states no treatment prices. A price question gets: the dentist tells you the price
  before any treatment; book a check-up. (Same rule the clinic bots already follow; this branch starts from that
  commit.) "Special interest", never "specialist".
- Existing tests read the café page: the six `.item` rows of the 3D "Menu highlights" list, the `.hours` rows, and the
  links `../whatsapp/#cafe`, `../app/`, `../growth/`. Those stay exactly as they are; the full menu uses new markup.
- Clinic facts shared with the WhatsApp demo stay identical: dentists Dr. Aina (family dentistry), Dr. Wei Ling
  (children's dentistry), Dr. Ravi (fillings and whitening); Monday – Saturday 9am – 6pm; closed Sundays and public
  holidays; demo holidays 25 Dec, 1 Jan, 6–8 Feb.
- "Open now" uses Malaysia time (UTC+8), as the WhatsApp demo does.

## Approaches
- **A. One long page each.** Smallest change, but the clinic demo sells a multi-page package and wouldn't look like one.
- **B. Both multi-page.** Closest to the top sites, but about 10 pages to keep honest, and the café card sells one page.
- **C. Each demo takes its package's shape (picked).** Café = one page with add-on panels; clinic = 5 pages. The tags
  stay honest because each demo looks like the package it is sold as.

## Package tags
- A small black chip at the top of each section: `Package: <name>`. Black with light text and a mono font, so it reads
  as Vision Forge's note, not the business's design. Names only, never prices, never links.
- Allowed names: the Tier 1 names on `small-business.html` (Corporate Landing Page, Business Website, AI Chatbot Widget,
  E-commerce Site, Mobile App MVP), `3D menu` (from the price list on `interactive-3d.html`), and `Custom feature, priced before we start` for things
  no package covers (online booking with time slots, the table queue). A test checks every tag against this list.
- The demo banner gains one line, "Black tags show which Vision Forge package each part comes with", and a
  **Hide tags** button (remembered in this browser) so a visitor can see the clean site.

## Café: `demos/cafe/` (one page)
Sections in order, with their tag:
1. **Header:** brand; nav Menu · Order · Visit · Gift cards · Story; an "Order ahead" button. On phones a bottom bar
   holds the open-now status and "Order ahead".
2. **Hero** (kept) plus an **open-now line**: "Open now · closes 6pm", "Closed today · opens Wed 7.30am", from the hours
   in Malaysia time. *Corporate Landing Page.*
3. **Festive strip:** CNY Kopi Hamper RM 118, pre-order, ships from 12 Jan → `../shop/`. *E-commerce Site.*
4. **Menu highlights in 3D** (kept unchanged). *3D menu.*
5. **Full menu:** four tabs (Kopi & teh · Breakfast · Rice & noodles · Cakes & kuih), filter chips (Vegetarian, Not
   spicy, No egg) and a search box; each dish shows its labels. Without JavaScript all four lists show under headings.
   *Corporate Landing Page.* Dishes (the six highlights keep their prices):
   - Kopi & teh: Kopi O RM 3.50 · Kopi RM 3.80 · Kopi peng RM 4.50 · Iced teh tarik RM 5.00 · Teh O limau RM 4.00 ·
     Flat white RM 11.00
   - Breakfast: Kaya butter toast RM 6.00 (vegetarian, egg) · Half-boiled eggs RM 4.50 (vegetarian, egg) · Breakfast set
     (kaya toast, two half-boiled eggs, Kopi O) RM 12.50 (vegetarian, egg) · Nasi lemak telur RM 7.50 (spicy, egg)
   - Rice & noodles: Nasi lemak ayam goreng RM 12.90 (spicy, egg) · Mee goreng RM 9.50 (spicy, egg) · Curry laksa
     RM 13.50 (spicy, egg) · Vegetarian fried rice RM 9.00 (vegetarian, egg)
   - Cakes & kuih: Pandan chiffon RM 7.50 (vegetarian, egg) · Kuih lapis, 2 pieces RM 3.00 (vegetarian) · Onde-onde,
     4 pieces RM 3.50 (vegetarian) · Banana cake with gula Melaka RM 6.50 (vegetarian, egg)
   - Drinks are vegetarian, not spicy, no egg. Every price says "example prices for this demo" once, under the tabs.
6. **Order ahead** (panel over the page, opened from the header, bottom bar or an "Add" button on any dish): a tray
   with quantities and total → pick-up time (every 15 min, from 20 min after now until 30 min before closing; on a
   closed day or after hours, the next open day's times) → name prefilled "Aisyah Contoh" → "Place order (no real
   payment)" → ticket: order number, pick-up time, "pay at the counter", and three steps (Received → Making → Ready)
   that move on a short demo timer. *E-commerce Site.*
7. **Tables & queue:** "How busy it usually is" bars for today's opening hours (example numbers, labelled); "Join the
   weekend queue" (party size 1–8) → a ticket like "A17 · 3 groups ahead · about 15 min" that counts down on a demo timer
   to "Your table is ready". Weekday line: reserve by email (`hello@example.com`) or chat on WhatsApp (demo) — the
   existing `../whatsapp/#cafe` link. *Custom feature, priced before we start.*
8. **Visit:** the hours table (kept as is) beside a drawn map of a made-up street (Jalan Contoh 3, an LRT stop, parking),
   and "Getting here": parking, train, step-free entrance. *Corporate Landing Page.*
9. **Gift cards:** amount (RM 20 / 30 / 50 / 100), one of three drawn designs, to, from, a message (up to 120
   characters) → live preview → "Buy (no real payment)" → the finished card with a made-up code and "in a real build
   this is emailed; here nothing is sent". *E-commerce Site.*
10. **Kopi Kaki stamps:** a stamp card drawing, "1 stamp for every collected order", "10 stamps = a free Kopi O or
    Iced teh tarik" (the app demo's made-up rule), link "Get the Kopi Contoh app (demo)" → `../app/`. *Mobile App MVP.*
11. **Story:** a short timeline, 1968 stall → 1994 shop → 2019 first roast → today, labelled "a made-up story for this
    demo". *Corporate Landing Page.*
12. **Catering & events:** kind (office breakfast, open house, birthday, other), date, people (10–200), name, email
    (prefilled made-up) → opens the visitor's mail app with a `mailto:hello@example.com` message; nothing is sent by the
    page. *Corporate Landing Page.*
13. **FAQ** (details/summary): parking, children, Wi-Fi and laptops, pork-free kitchen (no pork, no lard), pets on the
    patio, payment (cash, cards, e-wallets), reservations, catering lead time. *Corporate Landing Page.*
14. **Chat assistant** (button above the bottom bar): hours, menu and prices, order ahead, where, parking and the other
    FAQ facts; anything else goes to email. Quick buttons: Hours, Menu, Order ahead, Parking. *AI Chatbot Widget.*
15. Footer (kept) plus links to the growth story, the 3D café and the shop.

## Clinic: `demos/clinic/` (five pages)
Every page: banner, header (brand; nav Treatments · Dentists · New patients · Book; "Book a visit" button; open-now
line), the chat widget, and a footer with hours and the made-up note. Tags: *Business Website* on page sections,
*AI Chatbot Widget* on the chat, *Custom feature, priced before we start* on booking.

1. **`index.html` Home:** hero (kept words) with Book; "How can we help?" tiles (Check-up, Toothache today, Child's
   first visit, Whitening) that open the booking page with that reason chosen; "Why patients like it here" list
   (Saturday hours, children's corner, dentists who speak BM, English, 中文 and Tamil, step-free entrance, "the dentist
   tells you the price before any treatment"); dentists preview; hours; "New here?" strip; contact (email, WhatsApp
   demo link).
2. **`treatments.html`:** one section per treatment, each with what it is, what happens (3–4 steps), how long, aftercare,
   who does it, the price line ("The dentist tells you the price before any treatment") and "Book this". Treatments:
   Check-up & cleaning (45 min; all three) · Fillings (60 min; Dr. Aina, Dr. Ravi) · Whitening consultation (30 min;
   Dr. Ravi) · Children's check-up (30 min; Dr. Wei Ling) · Toothache and urgent visits (30 min; first free dentist;
   "for a medical emergency, go to the nearest hospital"). These are the services the WhatsApp clinic already names
   (check-ups and cleaning, fillings, whitening, for adults and children), so the demos agree (call). Whitening includes a drawn **shade
   guide**: a slider over a drawn tooth that names shades, labelled "Illustration, not a patient. Results differ from
   person to person."
3. **`dentists.html`:** each dentist with initials avatar, what they do ("special interest: children"), languages
   (Dr. Aina: BM, English · Dr. Wei Ling: English, BM, 中文 · Dr. Ravi: English, BM, Tamil), "in clinic Monday to
   Saturday" (all three work every open day, as the WhatsApp clinic assumes; call), "Book with Dr. …"; plus Farah,
   front desk.
4. **`new-patients.html`:** your first visit (before, at the clinic, after); what to bring (IC or passport, panel or
   insurance card, list of medicines, old X-rays); children's first visit; nervous patients; a **pre-visit form**
   (prefilled made-up answers, kept only on the page, "nothing is sent"); **panels and insurance**: a made-up list
   (e.g. Panel Contoh Sdn Bhd, Insurans Contoh, Kad Kesihatan Contoh) with a "Check my panel" box; the clinic's
   policies, worded as the waiting office-assistant demo's clinic files word them (call): "Payment by cash, card or
   online transfer.", "More than 15 minutes late may mean a new appointment.", "Please give 24 hours' notice to
   cancel."; the full **FAQ**.
5. **`book.html`:** two tabs, *Patient* and *Front desk*.
   - Patient: reason → dentist (those who do that treatment, or "First free dentist") → day (next 6 open days on which
     that dentist has a free slot) → time (every 30 min from 9am to 6pm minus the visit length; same-day
     times at least 60 min ahead; example "taken" slots greyed) → details (prefilled "Nurul Contoh",
     `nurul@example.com`, new or returning, for me or my child, a note) → confirm → done: summary, "Add to calendar"
     (a `.ics` file made in the browser), "Change time", "Cancel". The reason can come from the URL
     (`book.html?reason=toothache`, `?dentist=weiling`).
   - Front desk: a day picker; one column per dentist; example bookings with made-up "… Contoh"
     names; the visitor's bookings marked "New · booked online"; "Mark arrived".
   - Bookings live in this browser only (localStorage when allowed).
6. **Chat assistant** on every page: pain and clinical questions first (as today), then hours, booking (points to the
   Book page), where, treatments, prices (no price, offer a check-up), dentists and languages ("a dentist who speaks
   中文?" → Dr. Wei Ling), panels (answers from the made-up list), what to bring, children, parking, payment; anything
   else goes to email.

## Shared code
- `demos/chat.js`: the keyword engine (a keyword must start a word; `=word` means a whole word; regex entries) and the
  widget wiring (one polite live region, focus moves only when the visitor opens it). `demos/clinic/chat.js` keeps
  exporting `reply` for the existing tests; the café gets `demos/cafe/chat.js`.
- `demos/open-now.js`: Malaysia time and "open now / opens …" from a 7-day hours table. Pure; `now` passed in.
- Each demo: `data.js` (the facts), pure logic modules tested with `node:test`, and `ui.js` for the DOM. Static HTML
  holds every fact (works without JavaScript); tests check the HTML against `data.js`.

## Site wiring
- `site.config.mjs`: the four new clinic pages in `unlisted` and `labelled`; labels: café `made-up business`,
  `no real payment`, `AI-generated`; every clinic page `made-up business`; `book.html` also `nothing is sent`.
  Overclaims: clinic pages `painless`, `pain-free`, `best dentist`, `guaranteed`, `specialist`, `promo`, `discount`;
  café `halal-certified`, `halal certified`.
- `small-business.html`: only the two card descriptions change (café: full menu, order ahead, gift cards, queue, chat,
  3D menu, every part tagged; "Matches: Corporate Landing Page, plus tagged add-ons"; clinic: five pages, online booking,
  dentists, new-patient guide, chat that passes anything medical to staff).

## Left to the builder
Exact copy, colours within each demo's palette, the map and gift-card drawings, the made-up busy numbers, demo timer
lengths, FAQ wording, and how the panels behave on desktop (sheet vs side panel).

## Merging with other waiting work
This branch starts from main plus the waiting clinic "no treatment prices" commit, so that commit drops out when this
branch is rebased after the front-door work goes live. On that rebase: keep the office assistant link on the clinic home
if it has landed, and bring the clinic card text on the clinics page in line with small-business.
