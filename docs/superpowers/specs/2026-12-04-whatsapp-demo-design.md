# WhatsApp assistant demo — design (2026-12-04)

Size: a project (three businesses on one shared chat engine). Builder calls are marked "(call)".

## Why
Every small-business package should have a demo a prospect can click. The WhatsApp AI Assistant package (RM 4,000:
24/7 answers on common questions, handoff to a person, order taking and booking flows, customer history and intent
tracking) has none. Most Malaysian small businesses already run on WhatsApp, so the demo has to make one thing obvious
in under a minute: "my customers ask, it answers and takes the order or booking, and I only step in when needed."

Yuan picked "three of them": show the assistant for three kinds of business, so a café owner, a clinic and a
workshop each see their own case.

## Goals
- One demo page, `demos/whatsapp/`, with three made-up businesses to switch between:
  1. **Kopi Contoh** (café, same as `demos/cafe/`): menu and prices, order for pickup, book a table, CNY hamper
     pre-order.
  2. **Klinik Gigi Contoh** (dental clinic, same as `demos/clinic/`): book a visit, a reminder preview, "I'm in pain"
     goes straight to a person.
  3. **Bengkel Contoh** (new made-up car workshop): book a service, get a price range, "is my car ready?" by job
     number.
- Two sides on one screen: **the customer's chat** (a phone-shaped chat) and **the owner's inbox**. The visitor's
  chat shows up in the inbox as they type, tagged by what it is about, next to example chats.
- Every business shows a **"What the assistant knows"** panel listing the facts the bot answers from (hours, where,
  services, prices). The bot never says anything that panel (or the matching café/clinic page) does not state.
- Works on a 320 px phone, keyboard and screen reader friendly, honest labels everywhere.

## Non-goals
A real WhatsApp connection, a real AI model, network calls, saved state between visits, voice notes, photos,
payments, replies in Malay or Chinese (the bot understands common Malay words but replies in English), orders
flowing into the shop demo's owner view (later, maybe).

## Anti-goals
- Looking like the real WhatsApp app: no WhatsApp logo, no green-and-beige chat look, no copied layout. The page
  names WhatsApp only as the channel a real build runs on.
- Any phone number, `wa.me`, `api.whatsapp.com`, `tel:` or `sms:` link (the site check fails on them). The chat
  header shows the business name and "business account", never a number.
- A bot that invents facts: hours, prices, services, dentists or anything else not on the page.
- Collecting real personal data. Names in flows are prefilled made-up "Contoh" names; typed text never leaves the
  browser.
- Overclaiming: the page says plainly it is a scripted demo; a real build uses an AI model that answers from the
  business's own menu, prices and FAQs.

## Constraints
- Site rules (repo CLAUDE.md): demos use "Contoh" names, carry the "made-up business" banner, are `noindex`, unlisted
  in `site.config.mjs`, contact links go to `hello@example.com`, and the demo chatbot answers only what its page says.
- Demos have their own `<style>` and are exempt from the design-system checks, but must still pass the contact,
  forbidden-word and label checks.
- Static site on GitHub Pages: no server, no API keys in the page.
- Motion only under `prefers-reduced-motion: no-preference`.

## Approaches
- **A. One page, three businesses, one shared engine (picked, call).** A switcher at the top (Café · Clinic ·
  Workshop), deep links `#cafe`, `#clinic`, `#workshop`. One chat engine; each business is a data file of facts,
  keywords and flows. One demo card on the small-business page. Cheapest to build and test, and a prospect can
  compare the three in seconds.
- B. Three separate pages. Each prospect lands on exactly their case, but three times the page code and three cards
  that look alike.
- C. One business only (the café). Fastest, but Yuan asked for all three.

## How (calls)

### Files
- `demos/whatsapp/index.html`: the page, own `<style>`, banner, switcher, chat, inbox, "What the assistant knows".
- `demos/whatsapp/engine.js`: pure logic, no DOM. `start(biz, now)` returns the opening state and messages;
  `step(biz, state, input, now)` takes a button choice or typed text and returns the new state, the bot's messages,
  the chat's tag and any order or booking it made. Tested with `node:test` in
  `scripts/lib/whatsapp-demo.test.mjs`.
- `demos/whatsapp/businesses.js`: the three businesses as data (name, colours, facts, keyword intents, flows,
  seeded example chats).
- `demos/whatsapp/ui.js`: DOM wiring only.

### The chat (customer side)
- Opens with a greeting and quick-reply buttons. Typed questions go through a keyword matcher like the clinic bot's
  (a keyword must start a word; order matters, urgent intents first), with common Malay and Manglish words included
  (e.g. "nak order", "berapa", "buka pukul berapa", "tapau", "sakit gigi", "bila siap").
- Unknown questions: "I'm a demo with a short script, so I don't know that one. I've passed your message to the
  team." The chat is tagged "needs a person". The bot never guesses.
- Bot replies arrive after a short "typing…" pause (about 0.6 s; instant under reduced motion).
- The chat log is a `role="log"` live region; quick replies are real buttons; the text field has a label.
- A "Start over" button resets that business's chat.

### Facts the bots use (copied once into `businesses.js`; a test checks the café and clinic values against their pages)
- **Café** (`demos/cafe/`): Kopi O RM 3.50 · Kaya butter toast RM 6.00 · Flat white RM 11.00 · Half-boiled eggs
  RM 4.50 · Pandan chiffon RM 7.50 · Iced teh tarik RM 5.00. Hours: Monday 7.30am–6pm, Tuesday closed, Wednesday to
  Friday 7.30am–6pm, Saturday and Sunday 8am–8pm. Taman Contoh, Selangor (made up). The CNY Kopi Hamper RM 118
  (pre-order, ships from 12 Jan) is its own line in the facts panel and is offered only in the CNY flow, not in the
  pickup order.
- **Clinic** (`demos/clinic/`): check-up & cleaning from RM 120 · fillings from RM 150 · whitening from RM 600.
  Dr. Aina (family dentistry), Dr. Wei Ling (children's dentistry), Dr. Ravi (fillings and whitening). Monday to
  Saturday 9am–6pm; Sunday and public holidays closed.
- **Workshop**: listed under its flow below, plus a small price table (service × car size) in its facts panel.
- Staff who answer after a take-over (call): café "Mei, Kopi Contoh team", clinic "Farah, front desk", workshop
  "Kumar, service advisor". No overlap with the dentists' names.

### Dates and time (call)
- The engine never reads the clock: `start` and `step` take `now`. The page passes the real date; tests pass fixed
  dates.
- Day choices are the next five open days from `now`, shown as weekday + date. Closed weekdays are skipped
  (café Tuesday, clinic and workshop Sunday). The clinic also skips a short fixed list of public holidays in
  `businesses.js`: 25 Dec 2026, 1 Jan 2027, 6–8 Feb 2027 (CNY and the Monday replacement day).
- Time slots sit inside that day's hours (café table bookings on the hour; pickup every 15 minutes from 30 minutes
  after `now`, or the next open day's first slots when the café is closed or no slot is left today; clinic and workshop every hour, last slot an hour before closing).
  Some clinic and workshop slots show as taken: fixed by a simple rule from the date, so tests can predict them.
- Seeded customer history uses relative wording ("3 past orders, last one 3 weeks ago"), computed from `now`.

### Flows (all prices are example prices and say so once in the facts panel)
- **Café.** Menu & prices (the six items on `demos/cafe/`). Order for pickup: pick items and quantities from those
  six, pickup time (next slots within opening hours, Tuesday closed), confirm, total, "Pay at the counter" (no
  payment in the demo). Book a table: party size, day (Tuesday closed), time, confirm. CNY hamper: the RM 118 hamper
  from the shop demo, quantity, "ships from 12 Jan", link to the shop demo to order it there. Hours, where.
- **Clinic.** Services and prices (the three on `demos/clinic/`). Book a visit: service, dentist or "any", day
  (Sunday and public holidays closed), slot (some example slots shown as taken), confirm; then show the reminder the
  clinic would send the day before, labelled as a preview. Pain, bleeding, swelling or "sakit": a short caring reply,
  "for a medical emergency, go to the nearest hospital", tagged "needs a person". Hours, where.
- **Workshop (new facts, all stated in its facts panel).** Open Monday to Saturday 9am to 6pm, closed Sunday,
  Taman Contoh, Selangor (made up). Services with example prices: minor service from RM 150, major service from
  RM 450, tyre change from RM 180 a tyre, brake pads from RM 160, aircond check RM 60. Book a service: service, car
  size (small car, sedan, SUV, MPV; no real car brands or models), day, slot, confirm. Get a price: service × car
  size gives a range and "final price after we inspect the car". The ranges are made up (call) and every number
  appears in the workshop's price table; tyres add a quantity step (1, 2 or 4 tyres). Is my car ready: the visitor picks or types a job
  number from three seeded ones (e.g. J-2041 ready to collect with an amount to pay, J-2043 waiting for parts,
  J-2045 being washed); any other number goes to a person. Talk to the mechanic: handoff.

### The inbox (owner side)
- A list of chats: the visitor's live chat on top ("You, just now"), then three or four seeded example chats per
  business with made-up Contoh names. Each has a tag: order, booking, question or needs a person, and a short
  preview.
- Selecting a chat shows its messages, the customer's history (e.g. "3 past orders, last on 12 Nov"; the visitor:
  "new customer"), and any order or booking it made.
- "Needs a person" chats sit at the top, the visitor's included (call). **Take over** turns the bot off for that chat; the owner's reply box then
  sends a message that appears in the customer's chat as from staff (e.g. "Aina, Kopi Contoh team"). "Hand back"
  turns the bot on again.
- A small "Today" list of orders or bookings, including the visitor's.

### Layout
- Wide screens: switcher on top; customer chat (phone frame) on the left, inbox on the right, facts panel below or
  beside (call).
- Phones: one column with a two-tab toggle "Customer" / "Owner"; a dot on "Owner" when something new arrives.
- Each business has its own accent colour drawn from its own demo page (café browns and cream, clinic colours from
  `demos/clinic/`, workshop charcoal and amber). Not WhatsApp's green.

### Site changes
- Small-business Demos section: a fourth card, "WhatsApp assistant" with "Matches: WhatsApp AI Assistant", iframe
  preview like the other cards; the four cards sit 2 × 2 on wide screens (call: change that grid's utility classes
  to `md:grid-cols-2` and drop the shop card's column span; no shared component changes).
- Café demo: a "Chat with us (demo)" link to `demos/whatsapp/#cafe`. Clinic demo: a line pointing to
  `demos/whatsapp/#clinic` (call).
- `site.config.mjs`: `demos/whatsapp/index.html` unlisted, labelled `['made-up business', 'scripted demo']` (both
  phrases must appear in the page text; the banner carries the first).
- The engine and data are ES modules with named exports, like `demos/clinic/chat.js` and `demos/shop/shop.js`, so
  `node:test` imports them directly. `scripts/build.mjs` already publishes `demos/` as a whole.

### Tests (node:test)
- Each flow reaches its confirmation from the buttons alone, and typed keywords (English and Malay) start the right
  intent.
- Unknown questions fall back to a person and invent nothing; urgent intents beat hours ("toothache, are you open?").
- Closed days are never offered (café Tuesday, clinic and workshop Sunday).
- No business data or bot message contains a phone number or a call link (run `findPhoneNumbers` over every string).
- Every price the bot quotes is in that business's facts, and the café and clinic prices appear on their own pages.
- The take-over/hand-back switch stops and restarts bot replies.

## Left to the builder
Exact copy and greeting wording, seeded chat contents, colours within the rules above, slot times, animation details,
how the facts panel is laid out, and the CSS.
