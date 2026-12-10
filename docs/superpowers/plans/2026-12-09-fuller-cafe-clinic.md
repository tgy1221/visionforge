# Fuller café and clinic demos: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `demos/cafe/` into a full one-page café site and `demos/clinic/` into a 5-page dental clinic site, each
section tagged with the Vision Forge package it comes with.

**Architecture:** Static HTML holds every fact (works without JavaScript). Each demo has a `data.js` (facts), pure logic
modules (no DOM, `now` passed in) tested with `node:test`, and a `ui.js`/`site.js`/`book.js` that wires the DOM. Shared
pieces live in `demos/chat.js` (keyword bot + widget), `demos/open-now.js` (Malaysia time, open/closed text) and
`demos/tags.js` (Hide tags button). Tests compare the HTML with `data.js`.

**Tech Stack:** plain HTML + CSS in each page's own `<style>`, ES modules, `node:test`, `node-html-parser` (already a
dev dependency). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-09-fuller-cafe-clinic-design.md` (read it first; it fixes all copy and facts
quoted below).

## Global Constraints
- Work in `/Users/yuan/visionforge-worktrees/fuller-demos` on branch `fuller-demos`. Never push, never touch `main`.
- The Mac is short on memory: run single test files with `nice -n 15 node --test <file>`; run the full `npm test` only in
  Task 8. No headless Chrome.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage files by name. Never
  `--no-verify`. Never print or commit `.forbidden-terms`.
- Demo rules: "made-up business" banner on every page, `<meta name="robots" content="noindex">`, contact only
  `hello@example.com` (`mailto:`), no phone numbers, no `tel:`/`sms:`/`wa.me`/`api.whatsapp.com`, made-up people are
  "<first name> Contoh", emails `@example.com`. Never name a real brand or any inspiration site.
- Motion only under `@media (prefers-reduced-motion: no-preference)`. Works at 320 px, 375 px and desktop.
- Clinic: no "RM" anywhere on clinic pages or in clinic chat answers; never "specialist", "painless", "pain-free",
  "best dentist", "guaranteed", "promo", "discount". Price line, verbatim: `The dentist tells you the price before any treatment.`
- Package tag markup: `<p class="pkg">Package: <name></p>` as the first child of each tagged section. Allowed names:
  the `<dt>` names in `small-business.html`'s `[data-price-list]`, `3D menu`, and `Custom feature, priced before we start`.
- Keep unchanged on the café page: the six `.item` rows inside `.menu3d` and their markup, the `.hours` rows, the import
  map, `menu3d/entry.js`, and the links `../whatsapp/#cafe`, `../app/`, `../growth/`, `../cafe-3d/`, `../shop/`.
- Times on pages use the café's existing style: `7.30am`, `6pm`, `12pm`.

## Review Focus
1. **Clock edges:** the café on a Tuesday (closed), 5.45pm on a weekday (no pick-up time left today), before 7.30am; the
   clinic on a Sunday, on 25 Dec, after 5pm. Expect: never a time in the past or after closing, and the next open day
   offered. Pinned by tests in Tasks 2 and 5.
2. **Storage that fails:** localStorage blocked (throws) or holding bad JSON. Expect: booking still works for the visit,
   no error. Pinned in Task 5.
3. **Double booking:** the visitor books the same dentist and time twice, or a 60-minute filling over a taken half hour.
   Expect: the slot shows taken. Pinned in Task 5.
4. **Mixed or Malay questions to the bots:** "pukul berapa buka", "is there parking near the LRT", "how much is kopi
   peng", "do you have halal food", "dentist yang cakap 中文", clinic "harga scaling berapa". Expect: the right answer,
   never a fact the page doesn't state, never an RM figure from the clinic. Pinned in Tasks 2 and 5.
5. **320 px with everything open:** café bottom bar + chat button + order panel; menu tabs wider than the screen; the
   clinic header nav. Expect: nothing overlaps or scrolls sideways. Checked in the browser in Task 8 (no unit test can).

---

### Task 1: Shared chat engine, open-now and package tags

**Files:**
- Create: `demos/chat.js`, `demos/open-now.js`, `demos/tags.js`, `scripts/lib/package-tags.mjs`
- Modify: `demos/clinic/chat.js` (keep its `SCRIPT`, `PROMPT`, `FALLBACK`; build `reply` with `makeReply`; wire with `mountChat`)
- Modify: `scripts/lib/demo-a11y.test.mjs` (the focus test reads `demos/chat.js` instead, same assertions)
- Test: `scripts/lib/demo-shared.test.mjs`, `scripts/lib/package-tags.test.mjs`

**Interfaces (Produces):**
- `makeReply(script, { prompt, fallback }) → (question: string) => string`. Script entry:
  `{ keys?: string[], re?: RegExp, when?: (raw: string) => boolean, answer: string | ((raw: string) => string) }`.
  Matching exactly as `demos/clinic/chat.js` does today (lower-case, non `[a-z0-9\s]` → space, a key must start a word,
  `=word` = whole word; `re` and `when` get the raw lower-cased question). First matching entry wins. Empty → `prompt`.
- `mountChat({ reply, greeting })`: wires `#chat-toggle`, `#chat-panel`, `#chat-log`, `#chat-form`, `#chat-input`,
  `[data-ask]` exactly as `demos/clinic/chat.js` does now (append nodes only; one `.focus()`, only on open).
- `myNow(nowMs = Date.now()) → Date` (Malaysia wall clock, as `demos/whatsapp/ui.js` line 16).
- `fmtTime(min) → string`: `450 → '7.30am'`, `1080 → '6pm'`, `720 → '12pm'`.
- `openStatus(hours, now, holidays = []) → { open: boolean, text: string }`; `hours[getDay()]` is `null` or
  `[openMin, closeMin]`; holidays are `'YYYY-MM-DD'` and count as closed days.
- `initTags()`: the banner's `.tags-toggle` button toggles `no-tags` on `<html>`, sets `aria-pressed`, label
  "Hide tags"/"Show tags", remembers `'off'` under localStorage key `vf-demo-tags` (storage errors ignored).
- `CUSTOM_TAG = 'Custom feature, priced before we start'`; `allowedTags(readFile) → Set<string>` (price-list `<dt>`s of
  `small-business.html` + `'3D menu'` + `CUSTOM_TAG`); `tagProblems(html, allowed) → string[]` (every `.pkg` must read
  `Package: <allowed name>`, contain no `RM`, and contain no link).

- [ ] **Step 1: Write the failing tests** in `scripts/lib/demo-shared.test.mjs`:
  - `makeReply: first match wins, keys start words, =word is whole, when/answer functions work, empty gives prompt`
    (`'sometimes'` does not hit key `'time'`; `'closest'` does not hit `'=close'`; an entry
    `{ when: (q) => q.includes('kopi peng'), answer: () => 'x' }` returns `'x'`).
  - `fmtTime`: the three values above.
  - `openStatus`, café hours `[[480,1200],[450,1080],null,[450,1080],[450,1080],[450,1080],[480,1200]]`:
    Mon 7 Dec 2026 10:00 → `{ open: true, text: 'Open now · closes 6pm' }`; Mon 7 Dec 06:00 →
    `'Closed now · opens today 7.30am'`; Mon 7 Dec 18:30 → `'Closed now · opens Wed 7.30am'`; Tue 8 Dec 10:00 →
    `'Closed today · opens tomorrow 7.30am'`; Sat 12 Dec 19:59 → open, `'Open now · closes 8pm'`.
  - `openStatus`, clinic hours `[null, ...6 × [540,1080]]`, holidays `['2026-12-25']`: Thu 24 Dec 18:00 →
    `'Closed now · opens Sat 9am'`; Fri 25 Dec 10:00 → `'Closed today · opens tomorrow 9am'`; Sun 13 Dec 12:00 →
    `'Closed today · opens tomorrow 9am'`.
  - `myNow(Date.UTC(2026, 11, 9, 2, 0))` reads 10:00 on 9 Dec in local getters.
  In `scripts/lib/package-tags.test.mjs`: `allowedTags` contains `'Corporate Landing Page'`, `'Business Website'`,
  `'AI Chatbot Widget'`, `'E-commerce Site'`, `'Mobile App MVP'`, `'3D menu'`, `CUSTOM_TAG`; `tagProblems` flags
  `Package: Gold Plan`, `Package: Business Website RM 3,000`, and a `.pkg` holding an `<a>`; passes a good one.
- [ ] **Step 2: Run** `nice -n 15 node --test scripts/lib/demo-shared.test.mjs scripts/lib/package-tags.test.mjs` → FAIL (modules missing).
- [ ] **Step 3: Implement** the four modules. Rule for `openStatus` text: open now → `Open now · closes <t>`; today open
  but not yet → `Closed now · opens today <t>`; today a closed day or holiday → `Closed today · opens <when> <t>`; else
  `Closed now · opens <when> <t>`; `<when>` is `tomorrow` for the next day, else the 3-letter day name (`Wed`).
- [ ] **Step 4: Move `demos/clinic/chat.js` onto the shared engine** (keep its exports `reply`, its answers and order) and
  point the focus test in `demo-a11y.test.mjs` at `demos/chat.js` (still exactly one `.focus()`, still only in the
  toggle's click handler).
- [ ] **Step 5: Run** `nice -n 15 node --test scripts/lib/demo-shared.test.mjs scripts/lib/package-tags.test.mjs scripts/lib/demo-chat.test.mjs scripts/lib/demo-a11y.test.mjs` → all PASS.
- [ ] **Step 6: Commit** `demos/chat.js demos/open-now.js demos/tags.js demos/clinic/chat.js scripts/lib/package-tags.mjs scripts/lib/*.test.mjs` (by name): "Shared demo chat engine, open-now status and package-tag rules".

### Task 2: Café data, logic and chat script

**Files:**
- Create: `demos/cafe/data.js`, `demos/cafe/logic.js`, `demos/cafe/chat.js`
- Test: `scripts/lib/cafe-demo.test.mjs`

**Interfaces:**
- Consumes: `makeReply`, `mountChat` (Task 1), `fmtTime`.
- Produces (`data.js`): `HOURS` (as above), `PLACE = 'Taman Contoh, Selangor'`, `CATEGORIES`
  `[{id:'drinks',name:'Kopi & teh'},{id:'breakfast',name:'Breakfast'},{id:'rice',name:'Rice & noodles'},{id:'cakes',name:'Cakes & kuih'}]`,
  `MENU: { id, name, price /* sen */, cat, veg, spicy, egg, note? }[]` with the 18 dishes and labels of spec §Café 5
  (ids of the six highlights: `kopi-o`, `kaya-toast`, `flat-white`, `half-boiled-eggs`, `pandan-chiffon`,
  `iced-teh-tarik`), `FAQ: { id, q, a }[]` (the 8 topics of spec §Café 13; payment "cash, cards and e-wallets"; kitchen
  "pork-free: no pork, no lard"; never the word "halal"), `GIFT_AMOUNTS = [2000, 3000, 5000, 10000]`,
  `GIFT_DESIGNS = ['kopi', 'pandan', 'festive']`, `STAMPS = { per: '1 stamp for every collected order', reward: '10 stamps = a free Kopi O or Iced teh tarik' }`,
  `STORY: { year, text }[]` (1968, 1994, 2019, today), `BUSY: number[]` (example level 0–100 per opening hour).
- Produces (`logic.js`): `rm(sen) → 'RM 3.50'`; `filterMenu(menu, { cat, veg, notSpicy, noEgg, q }) → item[]` (a non-empty
  `q` searches every category and ignores `cat`; matches word starts in the name, case-insensitive);
  `cartAdd(cart, id, delta) → cart` (new object; qty 0 removes; max 20); `cartTotal(cart, menu) → sen`;
  `pickupTimes(hours, now) → { day: Date, times: number[] }` (every 15 min from `ceil15(now + 20 min)` to
  `close − 30`; if none today, the next open day from its opening); `orderNumber(now) → 'K-' + 4 digits`;
  `queueTicket(now, party) → { code: 'A' + 2 digits, ahead: 1..4, minutes: ahead × 5 }` (deterministic);
  `giftProblems({ amount, design, to, from, message }) → string[]` (amount in `GIFT_AMOUNTS`, design in
  `GIFT_DESIGNS`, to/from 1–40 chars after trim, message ≤ 120); `giftCode(now) → 'KC-' + 4 [A-Z2-9] chars`;
  `cateringMailto({ kind, date, people, name, email }) → string` (`mailto:hello@example.com?subject=Catering%20enquiry&body=…`,
  lines joined by `%0D%0A`, people clamped 10–200).
- Produces (`chat.js`): `reply(question) → string`, `PROMPT`, quick asks for Hours, Menu, Order ahead, Parking. Order of
  entries: greeting, a dish name in the question (answer `<name>: RM x.xx (example price).`), hours (keys include
  `hour`, `open`, `=close`, `buka`, `tutup`, `pukul`, `what time`, `tuesday`), where/near/close to, parking, order
  ahead/pick-up/takeaway, menu/price/`berapa`/`harga`, vegetarian, pork/halal/lard (answer from the FAQ: pork-free, no
  pork, no lard; says nothing about certificates), children, wifi/laptop, pets, payment, reserve/queue/table, catering,
  gift card, stamps/loyalty/app, delivery ("order ahead for pick-up; coffee beans and the hamper ship from the online
  shop"). Fallback: email `hello@example.com`. Mount with `mountChat` when `document` exists.

- [ ] **Step 1: Write the failing tests** in `scripts/lib/cafe-demo.test.mjs`:
  - `the six highlights keep their names and prices` (Kopi O 350, Kaya butter toast 600, Flat white 1100,
    Half-boiled eggs 450, Pandan chiffon 750, Iced teh tarik 500) and `ids match menu3d/items.js`.
  - `filterMenu`: veg + notSpicy + noEgg on `drinks` gives all 6 drinks; `q: 'nasi'` gives both nasi lemak dishes from
    any tab; `noEgg` in `cakes` gives Kuih lapis and Onde-onde only.
  - `pickupTimes`: Mon 7 Dec 2026 08:00 → today, first `8.30am` (510), last `5.30pm` (1050); Mon 17:45 → Wed 9 Dec,
    first 450; Tue 8 Dec 10:00 → Wed 9 Dec; Sat 12 Dec 06:00 → today, first 480; never a time `< now + 20`.
  - `cartAdd`/`cartTotal`: two Kopi O + one Kaya butter toast = 1300; delta to 0 removes; max 20.
  - `giftProblems`: good input → `[]`; amount 2500, empty `to`, 121-char message each give one problem.
  - `cateringMailto`: starts with `mailto:hello@example.com?subject=Catering%20enquiry&body=`, uses `%0D%0A`, people 5 → 10.
  - `queueTicket` and `orderNumber` and `giftCode` are deterministic for the same `now` and match their patterns.
  - Chat (Review Focus 4): `pukul berapa buka` → hours (contains `Tuesday`); `is there parking near the LRT` → parking;
    `how much is kopi peng` → `RM 4.50`; `do you have halal food` → contains `pork-free` and not `certified`;
    `can I order ahead` → pick-up; `do you deliver` → mentions the online shop; `do you sell cars` → `hello@example.com`;
    every `RM x.xx` in any answer to 30 sample questions is a price in `MENU` or `RM 118` (hamper).
- [ ] **Step 2: Run** `nice -n 15 node --test scripts/lib/cafe-demo.test.mjs` → FAIL.
- [ ] **Step 3: Implement** `data.js`, `logic.js`, `chat.js` to the interfaces above.
- [ ] **Step 4: Run** the same command → PASS.
- [ ] **Step 5: Commit** (by name): "Café demo: menu, order, queue, gift card logic and chat script".

### Task 3: Café page markup and style

**Files:**
- Modify: `demos/cafe/index.html`
- Test: `scripts/lib/cafe-demo.test.mjs` (page section), existing tests that read this page

**Interfaces:**
- Consumes: data from Task 2 (copied into static HTML), tag rules from Task 1.
- Produces: element ids the UI uses: `#status-line`, `#bottom-bar`, `#full-menu` with `[role=tablist]`,
  `.mi[data-id]` rows (`.mi b` name, `.mi .price`, `.mi .labels`), `#menu-filters`, `#menu-search`, `#order-panel`
  (a `<dialog>` with `#order-tray`, `#order-total`, `#pickup-time` select, `#order-name`, `#order-place`, `#order-ticket`
  `role="status"`), `#queue` (`#busy-bars`, `#queue-party`, `#queue-join`, `#queue-ticket` `role="status"`), `#gift`
  (`#gift-form`, `#gift-preview`, `#gift-done`), `#catering-form`, `#faq`, chat widget markup as on the clinic page
  (ids from Task 1), banner with `.tags-toggle`.

- [ ] **Step 1: Write the failing page tests** (append to `cafe-demo.test.mjs`):
  - every `section` inside `main` has exactly one `.pkg` as its first element child, and `tagProblems(html, allowedTags)` is empty;
  - the hero (`.hero`) also carries `Package: Corporate Landing Page`; `#order` is a short section ("Order ahead, skip
    the queue": pick dishes, choose a pick-up time, pay at the counter, plus a button that opens the dialog);
  - section tags match spec §Café (e.g. `#festive` → `E-commerce Site`, `#menu` → `3D menu`, `#full-menu` →
    `Corporate Landing Page`, `#order` → `E-commerce Site`, `#queue` → `CUSTOM_TAG`,
    `#gift` → `E-commerce Site`, `#stamps` → `Mobile App MVP`, `#visit`, `#story`, `#catering`, `#faq` → `Corporate Landing Page`,
    chat panel holds a `.pkg` → `AI Chatbot Widget`);
  - `.mi` rows equal `MENU` (name, `rm(price)`, labels) in category order, under four `h3`s named as `CATEGORIES`;
  - FAQ `<details>` summaries/answers equal `FAQ`; story years equal `STORY`; the stamps text contains both `STAMPS` strings;
  - text contains `made-up business`, `no real payment`, `AI-generated`, `example prices for this demo`, `a made-up story`;
  - the banner holds `Black tags show which Vision Forge package each part comes with` and a `button.tags-toggle`;
  - links `../whatsapp/#cafe`, `../app/`, `../growth/`, `../cafe-3d/`, `../shop/` still present; one `main`; every
    `section` inside it; header and footer outside (existing test).
- [ ] **Step 2: Run** `nice -n 15 node --test scripts/lib/cafe-demo.test.mjs` → page tests FAIL.
- [ ] **Step 3: Write the markup and CSS** in the page's own `<style>` (existing palette `--cream --bean --kaya --pandan --ink`,
  Fraunces + DM Sans). Sections in spec order; `.pkg` = black pill, `#f2f0eb` text, 11–12 px mono, never ember text on
  cream; `.no-tags .pkg { display: none }`. Order panel, gift and queue work as plain sections without JS (order panel
  content sits in a `<dialog>` that the UI opens; without JS, the "Order ahead" links go to `#full-menu`). Map: inline
  SVG of a made-up street (Jalan Contoh 3, LRT Taman Contoh, parking). Bottom bar only under 760 px; the chat button sits
  above it. Load `../tags.js`, `chat.js`, `ui.js` as modules after the import map.
- [ ] **Step 4: Run** `nice -n 15 node --test scripts/lib/cafe-demo.test.mjs scripts/lib/growth-demo.test.mjs scripts/lib/app-demo.test.mjs scripts/lib/app-demo-page.test.mjs scripts/lib/whatsapp-demo.test.mjs scripts/lib/whatsapp-demo-page.test.mjs scripts/lib/small-business.test.mjs scripts/lib/demo-a11y.test.mjs scripts/cafe-menu3d.test.mjs` → PASS.
- [ ] **Step 5: Commit** (by name): "Café demo page: full menu, order, queue, visit map, gift cards, stamps, story, catering, FAQ, package tags".

### Task 4: Café interactions

**Files:**
- Create: `demos/cafe/ui.js`
- Test: `scripts/lib/cafe-demo.test.mjs` (source guards only)

**Interfaces:**
- Consumes: Task 2 `logic.js`/`data.js`, Task 1 `openStatus`, `myNow`, `initTags`; Task 3 ids.
- Produces: nothing for later tasks.

- [ ] **Step 1: Write failing source guards**: `ui.js` imports `../open-now.js` and `./logic.js`; it never calls
  `fetch`, `XMLHttpRequest` or `navigator.sendBeacon`; timers it starts are cleared on a new order/ticket (`clearTimeout`
  or `clearInterval` present); the order and queue tickets are updated by text only inside the `role="status"` nodes.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** `ui.js`: status line + bottom bar from `openStatus(HOURS, myNow())`
  (refresh each minute); tabs (arrow keys move between tabs, `aria-selected`), filters, search (shows "No dishes match"
  when empty); "Add" buttons on `.mi` rows and the order dialog (tray with +/−, total, pick-up `<select>` from
  `pickupTimes`, place → ticket; steps Received → Making → Ready, 4 s apart, instant with reduced motion); busy bars and
  the queue ticket counting down every 3 s to "Your table is ready"; gift form with live preview and `giftProblems`
  messages next to fields; catering form → `location.href = cateringMailto(...)`; `initTags()`.
- [ ] **Step 4: Run** the café tests → PASS. **Step 5: Commit**: "Café demo: tabs, filters, order ahead, queue, gift card and catering form work".

### Task 5: Clinic data, booking logic and chat script

**Files:**
- Create: `demos/clinic/data.js`, `demos/clinic/booking.js`
- Modify: `demos/clinic/chat.js` (script reads `data.js`)
- Test: `scripts/lib/clinic-demo.test.mjs`, `scripts/lib/demo-chat.test.mjs` (keep every existing test)

**Interfaces:**
- Produces (`data.js`): `HOURS` (`[null, 6 × [540, 1080]]`), `HOLIDAYS` (`2026-12-25`, `2027-01-01`, `2027-02-06..08`),
  `DENTISTS` (`{ id: 'aina'|'weiling'|'ravi', name, does, languages }` per spec §Clinic 3), `TREATMENTS`
  (`{ id: 'checkup'|'fillings'|'whitening'|'child'|'toothache', name, minutes, dentists, steps: string[], aftercare }`
  with spec §Clinic 2 values), `PANELS` (5 made-up "… Contoh" names), `POLICIES` (the three sentences, verbatim),
  `PRICE_LINE`, `BRING` (spec §Clinic 4 list), `FAQ: { id, q, a }[]`, `FRONT_DESK = 'Farah'`.
- Produces (`booking.js`): `exampleTaken(day, min, dentistId) → boolean` (deterministic, about 1 in 4 half-hours);
  `exampleBookings(day) → { dentist, min, minutes: 30, name: '<first> Contoh', treatment }[]` (exactly the taken cells);
  `freeStarts(day, now, treatmentId, dentistId | 'any', bookings) → { min, dentist | null }[]` (every 30 min from 540
  to `1080 − minutes`; same day ≥ now + 60; a start is free only if every half-hour it covers is free for that dentist;
  for `'any'`, the first free dentist in `DENTISTS` order); `bookDays(now, treatmentId, dentistId, bookings, n = 6) → Date[]`
  (open, not holiday, at least one free start); `makeBooking(fields, now) → booking` (`id`, `treatment`, `dentist`,
  `day` ISO, `min`, `name`, `email`, `who: 'me'|'child'`, `returning`, `note`, `arrived: false`); `icsFor(booking) → string`
  (`BEGIN:VCALENDAR` … `DTSTART;TZID=Asia/Kuala_Lumpur:YYYYMMDDTHHMM00`, `SUMMARY:<treatment> · Klinik Gigi Contoh (demo)`,
  `LOCATION:Taman Contoh\, Selangor (made-up)`, CRLF lines); `loadBookings(storage) → booking[]` and
  `saveBookings(storage, bookings)` (key `kgc-demo-bookings`; any throw or bad JSON → `[]`, save errors ignored);
  `dayBoard(day, bookings) → { dentist, rows: { min, minutes, label, mine, arrived, id? }[] }[]`.
- Produces (`chat.js`): order = clinical → pain → near/close to → hours (add `buka`, `tutup`, `pukul`, `what time`)
  → booking (points to the Book page) → languages (`chinese`, `mandarin`, `cantonese`, `tamil`, `malay`, `language`,
  `speak`, and `when` raw contains `中文` or `华语`) → panels/insurance (`when` a `PANELS` name is in the question →
  "Yes, <name> is on our panel list…"; else the list) → bring/first visit → children → parking → payment (POLICIES[0]) →
  late/cancel → price (existing no-price answer) → where → services (now names all five treatments) → greeting.

- [ ] **Step 1: Write the failing tests** in `scripts/lib/clinic-demo.test.mjs`:
  - `facts agree with the WhatsApp clinic`: dentist names and `does`, hours, holidays equal those in
    `demos/whatsapp/businesses.js` (read the file as text; names `Dr. Aina`, `Dr. Wei Ling`, `Dr. Ravi`).
  - `freeStarts`: Wed 9 Dec 2026 08:00, fillings, `ravi` → no start after 1020, none overlapping an `exampleTaken` cell;
    Wed 9 Dec 17:30, checkup → `[]`; `bookDays` from Thu 24 Dec 2026 17:30 skips 25 Dec, Sun 27 Dec, starts Sat 26 Dec.
  - `double booking` (Review Focus 3): after `makeBooking` for ravi Wed 9 Dec 10:00 fillings (60 min), `freeStarts` for
    ravi has no 600 and no 630; for `'any'` at 600 it gives another dentist.
  - `storage` (Review Focus 2): `loadBookings` with a storage whose `getItem` throws → `[]`; with `'{bad'` → `[]`;
    `saveBookings` with a throwing `setItem` does not throw; round trip works with a Map-backed fake.
  - `icsFor`: contains `DTSTART;TZID=Asia/Kuala_Lumpur:20261209T100000`, CRLF line ends, `(demo)`, no `@` other than `UID`.
  - `dayBoard`: three columns; visitor booking marked `mine`; example names end in ` Contoh`.
  - Chat (Review Focus 4): `dentist yang cakap 中文` → `Dr. Wei Ling`; `do you take Insurans Contoh` → yes-answer;
    `pukul berapa buka` → hours; `harga scaling berapa` → no-price answer; `can I pay by transfer` → POLICIES[0];
    `what should I bring` → mentions `IC`; no answer to 40 sample questions contains `RM`, `specialist`, `painless`;
    every dentist or panel name in any answer appears in `DENTISTS`/`PANELS`.
- [ ] **Step 2: Run** `nice -n 15 node --test scripts/lib/clinic-demo.test.mjs scripts/lib/demo-chat.test.mjs` → FAIL.
- [ ] **Step 3: Implement** to the interfaces. **Step 4: Run** → PASS (all old `demo-chat` tests still pass).
- [ ] **Step 5: Commit** (by name): "Clinic demo: facts, booking slots, calendar file and a fuller chat script".

### Task 6: Clinic pages

**Files:**
- Modify: `demos/clinic/index.html`
- Create: `demos/clinic/treatments.html`, `demos/clinic/dentists.html`, `demos/clinic/new-patients.html`,
  `demos/clinic/book.html` (static shell; Task 7 adds the flow), `demos/clinic/site.js`
- Modify: `site.config.mjs` (4 new pages in `unlisted`; `labelled`: every clinic page `made-up business`, `book.html`
  also `nothing is sent`; `overclaims` for all 5: `painless`, `pain-free`, `best dentist`, `guaranteed`, `specialist`,
  `promo`, `discount`; café `overclaims`: `halal-certified`, `halal certified`; café `labelled` adds `no real payment`,
  `AI-generated`)
- Test: `scripts/lib/clinic-demo.test.mjs` (pages section), `scripts/lib/demo-a11y.test.mjs` (clinic chat tests run on all 5 pages)

**Interfaces:**
- Consumes: Task 5 data, Task 1 tags/open-now/chat.
- Produces: identical header (`nav` links `treatments.html`, `dentists.html`, `new-patients.html`, `book.html`, current
  page `aria-current="page"`), `#status-line`, chat widget, footer on all 5 pages; `site.js` runs on all pages:
  open-now line, `initTags()`, panel check (`#panel-search` → `#panel-result` `role="status"`), shade guide
  (`#shade` range input → `#shade-name`), pre-visit form (`#previsit` → summary on the page, nothing stored).

- [ ] **Step 1: Write the failing page tests**: all 5 pages have the banner text, `noindex`, the same `nav` hrefs, one
  `main`, the chat markup and `chat.js`, exactly one `[aria-live]` (the chat log) plus `role="status"` nodes only where
  listed; every `section` in `main` has one `.pkg` first and `tagProblems` is empty; no `RM` in any clinic page;
  treatments page has one `section` per `TREATMENTS` id with its minutes, steps, aftercare, dentist names and
  `PRICE_LINE`, and the shade guide carries `Illustration, not a patient. Results differ from person to person.`;
  dentists page lists every dentist with `does`, languages, `in clinic Monday to Saturday`, initials avatar, and Farah;
  new-patients page lists `BRING`, `PANELS`, `POLICIES`, every `FAQ` entry; home tiles link
  `book.html?reason=checkup|toothache|child|whitening`; home keeps `../whatsapp/#clinic`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Write the pages** with the existing clinic look (`--teal --teal-2 --mint --ink
  --mute`, Plus Jakarta Sans) in each page's own `<style>`; header nav collapses to a menu button under 560 px.
- [ ] **Step 4: Run** `nice -n 15 node --test scripts/lib/clinic-demo.test.mjs scripts/lib/demo-a11y.test.mjs scripts/lib/demo-chat.test.mjs scripts/lib/whatsapp-demo.test.mjs scripts/lib/whatsapp-demo-page.test.mjs scripts/lib/package-tags.test.mjs` → PASS.
- [ ] **Step 5: Commit** (by name): "Clinic demo: five pages with treatments, dentists, new-patient guide, panels and package tags".

### Task 7: Clinic booking flow and front desk

**Files:**
- Create: `demos/clinic/book.js`
- Modify: `demos/clinic/book.html`
- Test: `scripts/lib/clinic-demo.test.mjs` (book page + source guards)

**Interfaces:**
- Consumes: Task 5 `booking.js`, `data.js`; Task 1 `myNow`.

- [ ] **Step 1: Write failing tests**: `book.html` has a `role="tablist"` with *Patient* and *Front desk* tabs, a
  `<noscript>` line pointing to `mailto:hello@example.com`, the text `nothing is sent` and the three `POLICIES`;
  `book.js` reads `reason` and `dentist` from `location.search` only through `URLSearchParams`, never calls `fetch`,
  creates the `.ics` with `new Blob` and a download link only on click.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the patient steps (reason → dentist → day → time → details → done,
  each a fieldset; "Back" on each; focus moves to each new step's heading), prefilled "Nurul Contoh" /
  `nurul@example.com`, done screen with "Add to calendar", "Change time", "Cancel"; front desk: day picker over
  `bookDays`, columns from `dayBoard`, "Mark arrived" toggles and saves.
- [ ] **Step 4: Run** the clinic tests → PASS. **Step 5: Commit**: "Clinic demo: book online with time slots, calendar file and the front-desk view".

### Task 8: Site wiring, full suite and browser check

**Files:**
- Modify: `small-business.html` (two card descriptions only, spec §Site wiring), `scripts/lib/small-business.test.mjs`
  if a test pins the old text
- Modify (untracked, main checkout): `/Users/yuan/visionforge/.claude/launch.json` add `fuller-demos-preview`
  (`node /Users/yuan/visionforge-worktrees/fuller-demos/scripts/serve.mjs /Users/yuan/visionforge-worktrees/fuller-demos/_site 4013`)

- [ ] **Step 1:** Update the two card texts. Café: "One page built for phones: full menu with filters, order ahead,
  gift cards, a weekend queue, a chat assistant and a 3D menu. Each part is tagged with the package it comes from."
  `Matches: Corporate Landing Page, plus tagged add-ons`. Clinic: "Five pages: treatments, dentists, a new-patient guide
  and online booking, plus a chat assistant that passes anything medical to staff (scripted in this demo)."
- [ ] **Step 2: Run** `sysctl -n vm.loadavg; top -l 1 | grep PhysMem`, then `nice -n 15 npm test` → all tests pass,
  build ok, check 0 errors.
- [ ] **Step 3: Browser check** with `preview_start {name: "fuller-demos-preview"}`: café and all 5 clinic pages at
  desktop, 375 and 320 px (Review Focus 5); order, queue, gift, catering, chat, Hide tags; book a visit end to end and
  see it on the front desk; console has no errors.
- [ ] **Step 4: Commit** (by name): "Small-business cards describe the fuller café and clinic demos".
