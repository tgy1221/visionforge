# WhatsApp assistant demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A demo page `demos/whatsapp/` where a prospect chats as a customer with a scripted assistant for three made-up businesses (café, clinic, car workshop) and sees the owner's inbox update beside it.

**Architecture:** Pure ES modules with no DOM: `calendar.js` (days, slots, formatting), `businesses.js` (three businesses as data plus their flows), `engine.js` (chat state machine, inbox helpers). `ui.js` wires them to `index.html`. All logic is tested with `node:test`; the page and site wiring are tested by reading HTML.

**Tech Stack:** Plain HTML/CSS/JS (ES modules), `node:test`, `node-html-parser` (already a dev dependency), the site's `npm test` (unit tests → build → check).

**Spec:** `docs/superpowers/specs/2026-12-04-whatsapp-demo-design.md`

## Global Constraints
- Made-up businesses only: Kopi Contoh, Klinik Gigi Contoh, Bengkel Contoh; customers "<first name> Contoh".
- Page carries the phrases "made-up business" and "scripted demo"; `<meta name="robots" content="noindex">`.
- No phone numbers and no `tel:`, `sms:`, `wa.me`, `api.whatsapp.com` links anywhere, including bot text.
- No WhatsApp logo, no green-and-beige chat look. Accent colours come from each business's own demo page.
- The bot states only facts listed in that business's facts panel; unknown → "passed to the team", tag "person".
- Prices are integers: café in sen (`money(350)` → `RM 3.50`), clinic and workshop in whole ringgit
  (`rm(1120)` → `RM 1,120`).
- The engine never reads the clock. The page passes Malaysia wall-clock time:
  `new Date(Date.now() + (480 + new Date().getTimezoneOffset()) * 60000)`, read with local getters.
- Motion only under `prefers-reduced-motion: no-preference`; works at 320 px; chat log is `role="log"`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`.

## Review Focus
1. A visitor on a closed day or after hours (e.g. café on a Tuesday evening) still sees every flow work: pickup
   falls to the next open day; table and visit days skip closed days. Test: café pickup at Tue 20:00 offers Wed slots.
2. Typed text inside a flow that is neither an option nor a known question re-asks with the same options, and never
   leaves the visitor stuck. Test: `step` with `{ text: 'blah' }` mid-flow keeps the flow and the choices.
3. A stale or disabled button (taken slot, a choice from an earlier message) does nothing. Test: `step` with a
   disabled or unknown choice id returns the same state and no messages.
4. Malay questions that contain two keywords pick the right one: "buka pukul berapa" → hours (not prices);
   "nak order" → order; "bila siap" → ready; "sakit gigi, buka tak hari ini?" → pain.
5. After a take-over, customer messages get no bot reply until hand-back; hand-back clears "needs a person".

---

### Task 1: Calendar helpers

**Files:**
- Create: `demos/whatsapp/calendar.js`
- Test: `scripts/lib/whatsapp-demo.test.mjs` (new file; later tasks append to it)

**Interfaces:**
- Produces:
  - `fmtTime(min: number): string` — minutes since midnight → `7:30am`, `10am`, `12pm`, `6pm`.
  - `fmtDay(d: Date): string` — `Wed 9 Dec`.
  - `isoDay(d: Date): string` — `2026-12-09` (local getters).
  - `openDays(hours, holidays: string[], now: Date, opts, n = 5): Date[]` — the next `n` days starting today
    (midnight Dates) that are open, not in `holidays`, and have at least one slot from `slots(...)`.
  - `slots(hours, day: Date, now: Date, { every, lead, lastGap }): number[]` — minutes from opening to
    `close - lastGap` inclusive, every `every` minutes; on `now`'s own day only slots `>= nowMin + lead`.
  - `taken(day: Date, min: number): boolean` — `(day.getDate() + Math.floor(min / 60)) % 3 === 0`.
  - `hours` is an array of 7 entries indexed by `getDay()` (0 = Sunday): `null` (closed) or `[openMin, closeMin]`.

- [ ] **Step 1: Write the failing tests**

```js
import { fmtTime, fmtDay, isoDay, openDays, slots, taken } from '../../demos/whatsapp/calendar.js';
const CAFE_HOURS = [[480, 1200], [450, 1080], null, [450, 1080], [450, 1080], [450, 1080], [480, 1200]];
const H60 = { every: 60, lead: 60, lastGap: 60 };
```
- `fmtTime(450)` `7:30am`, `fmtTime(600)` `10am`, `fmtTime(720)` `12pm`, `fmtTime(1080)` `6pm`;
  `fmtDay(new Date(2026, 11, 9))` `Wed 9 Dec`; `isoDay(...)` `2026-12-09`.
- `slots(CAFE_HOURS, Mon 7 Dec, now = Sun 6 Dec 09:00, H60)` → `[450, 510, …, 990]` (7:30am to 4:30pm, 10 slots).
- `slots(CAFE_HOURS, Sat 5 Dec, now = Sat 5 Dec 10:10, H60)` → first `720` (first hourly slot from 480 that is
  `>= 610 + 60`), last `1140`.
- `slots(CAFE_HOURS, Tue 8 Dec, any now, H60)` → `[]`.
- `openDays(CAFE_HOURS, [], now = Mon 7 Dec 17:30, H60)` → `['Wed 9 Dec','Thu 10 Dec','Fri 11 Dec','Sat 12 Dec','Sun 13 Dec']`
  as `fmtDay` (Monday has no slot left, Tuesday closed).
- Clinic hours `[null, [540,1080] ×6]` with holidays `['2026-12-25']`, now = Thu 24 Dec 2026 08:00 →
  `['Thu 24 Dec','Sat 26 Dec','Mon 28 Dec','Tue 29 Dec','Wed 30 Dec']`.
- `taken(new Date(2026, 11, 9), 600)` is `(9 + 10) % 3 === 1` → `false`; `taken(new Date(2026, 11, 9), 720)` → `true`.

- [ ] **Step 2: Run** `node --test scripts/lib/whatsapp-demo.test.mjs` — expect FAIL (module not found).
- [ ] **Step 3: Implement** `demos/whatsapp/calendar.js` with the signatures above. Header comment: pure, no clock.
- [ ] **Step 4: Run** the same command — expect PASS.
- [ ] **Step 5: Commit** `git add demos/whatsapp/calendar.js scripts/lib/whatsapp-demo.test.mjs && git commit -m "WhatsApp demo: calendar helpers (open days, slots, taken slots)"`

### Task 2: Chat engine and the café

**Files:**
- Create: `demos/whatsapp/engine.js`, `demos/whatsapp/businesses.js` (café only in this task)
- Test: append to `scripts/lib/whatsapp-demo.test.mjs`

**Interfaces:**
- Consumes: Task 1 helpers.
- Produces (`engine.js`):
  - `money(sen): string`, `rm(ringgit): string`, `norm(text): string` (lowercase, non `[a-z0-9]` → space, single
    spaces, padded with one space each side).
  - `matchIntent(biz, text): string | null` — first intent in `biz.intents` with a key `k` where
    `norm(text).includes(' ' + k)`, or whose optional `re` tests `text.toLowerCase()`.
  - `start(biz, now): Chat` and `step(biz, chat, input, now): { chat: Chat, said: Msg[] }`, where
    `input = { choice: string } | { text: string }`.
  - `chatTag(chat): 'person' | 'order' | 'booking' | 'question' | null` — person if `chat.person`; else the last
    record's kind; else `question` if the customer said anything; else `null`.
  - `takeOver(chat): Chat`, `staffReply(biz, chat, text, now): Chat`, `handBack(biz, chat, now): Chat`.
  - Types: `Chat = { biz, log: Msg[], choices: Choice[], flow: null | { id, i, ctx }, botOn, person, records: Rec[] }`;
    `Msg = { from: 'bot' | 'customer' | 'staff', text, at: Date, kind?: 'preview' | 'link', href?, who? }`;
    `Choice = { id, label, disabled? }`; `Rec = { kind: 'order' | 'booking', summary, at }`.
  - Global choice ids: every id in `biz.menu`, plus `person` and `back` ("Back to start", appended to every flow
    step's choices).
- Produces (`businesses.js`): `BUSINESSES = { cafe }` (clinic and workshop in Task 3), `BIZ_IDS`.
  A business: `{ id, name, kind, staff, greeting, hours, holidays, facts: [{ label, lines: string[] }],
  menu: Choice[], intents: [{ id, keys: string[], re? }], answers: { [id]: string | { text, person: true } },
  flows: { [id]: Flow }, examples: [] }`.
  A `Flow = { steps: Step[], done(ctx, now): { say: (string | Msg-like)[], record?, person? } }`.
  A `Step` is `{ key, kind: 'pick', ask: string | (ctx) => string, options(ctx, now): Choice[],
  when?(ctx): boolean, freeText?(text, ctx): string | null }`, or `{ key: 'cart', kind: 'cart', ask, items:
  [{ id, label, price }] }` (loops: pick an item → "How many?" 1–4 → back to the item list, which then also offers
  `done`/"That's all"), or `{ key: 'ok', kind: 'confirm', ask(ctx, now): string }` (choices "Yes, confirm" /
  "Change"; Change restarts the flow with an empty ctx).

Engine rules (the decisions; write the code to them):
- `start` logs `biz.greeting` and sets `choices = biz.menu` plus `{ id: 'person', label: 'Talk to a person' }`.
- `step` with a choice that is not in `chat.choices` or is disabled → `{ chat (unchanged), said: [] }`.
- Every accepted input first logs the customer's message (the choice's label, or the typed text).
- If `botOn` is false: log only; `said = []`.
- Typed text inside a flow: match a current choice by `norm` label equality or by its 1-based number, else the
  step's `freeText`; else if `matchIntent` finds an intent, leave the flow and handle it; else re-ask
  "Please pick one of the options below." with the same choices.
- Typed text outside a flow: `matchIntent`; unmatched → "I'm a demo with a short script, so I don't know that one.
  I've passed your message to the team." and `person = true`.
- Intent handling: an `answers` entry → say it (set `person` if it says so), choices back to the menu; a `flows`
  entry → start that flow (if started from typed text, offer the text to the first step's `freeText`);
  `person` → "I've let the team know. Someone will reply here soon." and `person = true`.
- Café intents in this order (keys from the spec plus these): person, hamper, table, order, hours, where, menu, greet.
  Hours keys include `buka`, `tutup`, `pukul`; menu keys include `berapa`, `harga`; order keys include `order`,
  `tapau`, `bungkus`, `takeaway`, `pickup`, `pick up`.
- Café flows: `order` (cart of the six menu items in sen, then pickup time: today's 15-minute slots from now + 30,
  last slot 15 minutes before closing, else the next open day's slots; at most 8 shown, id `YYYY-MM-DDTHH:MM`,
  label `10:45am` today or `Wed 9 Dec, 7:30am` otherwise; confirm; done text "Done! Order K-<1043 + n>: …. Total RM
  x.xx. Pickup <when>. Pay at the counter when you collect."), `table` (party 2–6 or "7 or more" → done with
  `person: true`; day from `openDays` with H60; time from `slots` H60; confirm; "Booked: a table for 4 on Wed 9 Dec
  at 7pm. See you then!"), `hamper` (quantity 1–3; confirm; done says the total, "pre-order, ships from 12 Jan",
  then a `{ kind: 'link', text: 'Finish the pre-order in our online shop (demo)', href: '../shop/#/p/cny-hamper' }`
  message; record kind `order`).
- Café facts panel: Menu (six items with prices), CNY hamper line, Hours (four lines as on the café page), Where
  ("Taman Contoh, Selangor (a made-up place)"), and "Example prices for this demo."

- [ ] **Step 1: Write the failing tests** (names and assertions):
  - `start greets and offers the menu` — last bot text includes "Kopi Contoh"; choice ids include `order`, `table`,
    `hamper`, `menu`, `person`.
  - `typed questions in English and Malay find the right intent` — `matchIntent(cafe, x)` for `'what time do you
    open'`→`hours`, `'buka pukul berapa'`→`hours`, `'berapa harga kopi o'`→`menu`, `'nak order'`→`order`,
    `'tapau 2 kopi'`→`order`, `'book a table for 4'`→`table`, `'cny hamper'`→`hamper`, `'sometimes'`→`null`.
  - `unknown questions go to a person and invent nothing` — `step(..., { text: 'do you sell durian' })`: one bot
    message containing "passed your message", no `RM`, `chatTag` is `person`.
  - `pickup order: cart, time, confirm, done` — at Sat 5 Dec 2026 10:00: choose `order`, item Kopi O, qty 2, item
    Kaya butter toast, qty 1, done, first time slot is `10:30am`, confirm → text includes `RM 13.00` and `K-1043`;
    one record kind `order`; `chatTag` `order`.
  - `pickup on a closed day offers the next open day` — at Tue 8 Dec 2026 20:00, after the cart, the first time
    label is `Wed 9 Dec, 7:30am`.
  - `table booking never offers Tuesday` — at Mon 7 Dec 2026 17:30 the day labels are exactly
    `['Wed 9 Dec','Thu 10 Dec','Fri 11 Dec','Sat 12 Dec','Sun 13 Dec']`; finishing gives a `booking` record.
  - `seven or more people go to a person` — `chatTag` `person` after choosing "7 or more".
  - `hamper pre-order links to the shop` — after quantity 2 and confirm: text includes `RM 236.00` and `12 Jan`; a
    `link` message with href `../shop/#/p/cny-hamper`.
  - `mid-flow nonsense re-asks with the same options` (Review Focus 2).
  - `stale or disabled choices do nothing` (Review Focus 3).
  - `Change restarts the flow`; `Back to start returns to the menu`.
  - `take over silences the bot; hand back clears needs-a-person` (Review Focus 5) — after `takeOver`, a typed
    question adds one customer message and `said` is empty; `staffReply` logs `{ from: 'staff', who: cafe.staff }`;
    `handBack` sets `botOn` true, `person` false and offers the menu.
- [ ] **Step 2: Run** `node --test scripts/lib/whatsapp-demo.test.mjs` — expect the new tests to FAIL.
- [ ] **Step 3: Implement** `engine.js` and the café in `businesses.js` to the rules above.
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `git commit -m "WhatsApp demo: chat engine and the café's flows"` (both files and the test).

### Task 3: The clinic and the workshop

**Files:**
- Modify: `demos/whatsapp/businesses.js` (add `clinic`, `workshop`), `demos/whatsapp/engine.js` only if a rule
  above is missing.
- Test: append to `scripts/lib/whatsapp-demo.test.mjs`

**Interfaces:**
- Consumes: Task 2's engine and business shape.
- Produces: `BUSINESSES.clinic`, `BUSINESSES.workshop`, `BIZ_IDS = ['cafe', 'clinic', 'workshop']`;
  `WORKSHOP_PRICES = { [service]: { small: [lo, hi], sedan: [...], suv: [...], mpv: [...] } }` in whole ringgit;
  `JOBS = { 'J-2041': …, 'J-2043': …, 'J-2045': … }`.

Values (decided here):
- Clinic: hours `[null, [540,1080] ×6]`; holidays `['2026-12-25','2027-01-01','2027-02-06','2027-02-07',
  '2027-02-08']`; services check-up & cleaning 120, fillings 150, whitening 600 ("from"); dentists Dr. Aina,
  Dr. Wei Ling, Dr. Ravi, or "Any dentist"; staff "Farah, front desk". Intents: pain (keys `pain`, `toothache`,
  `sakit`, `emergency`, `urgent`, `bleed`, `berdarah`, `swollen`, `bengkak`, `hurt`), person, book, hours, where,
  services, greet. Pain answer: "Sorry you're in pain. I've told the team and someone will reply here soon. For a
  medical emergency, go to the nearest hospital." with `person: true`. Book flow: service → dentist → day (H60 with
  holidays) → slot (H60; `taken` slots shown disabled, label `11am · taken`) → confirm → "Booked: <service> with
  <dentist> on <day> at <time>. We'll remind you the day before." then a `preview` message: "Reminder: you have a
  visit at Klinik Gigi Contoh tomorrow, <day>, at <time>. Reply here if you need to change it."
- Workshop: hours `[null, [540,1080] ×6]`; staff "Kumar, service advisor". Prices:
  minor `small [150,180] sedan [170,210] suv [190,240] mpv [190,240]`;
  major `small [450,550] sedan [500,620] suv [580,720] mpv [580,720]`;
  tyres (a tyre) `small [180,220] sedan [220,280] suv [280,380] mpv [260,340]`;
  brakes (front pads) `small [160,200] sedan [180,240] suv [220,300] mpv [220,300]`;
  aircond check `60` for every size (`[60,60]`, shown as `RM 60`).
  Intents: person (adds `mechanic`, `mekanik`), ready (keys `ready`, `siap`, `collect`, `ambil`, `status`, `my car`;
  `re: /\bj\s*-?\s*\d{4}\b/`), book (`book`, `appointment`, `tempah`, `hantar`, `send my car`), quote (`quote`,
  `price`, `how much`, `berapa`, `harga`, `cost`, `service`, `tyre`, `tayar`, `brake`, `brek`, `aircond`, `oil`),
  hours, where, greet.
  Flows: `quote` (service → size → tyres count 1/2/4 when service is tyres → done "<Service> for a <size>: RM lo–hi.
  Final price after we inspect the car."; tyres: "4 × RM 280–380 = RM 1,120–1,520"), `book` (same first steps, then
  day → slot → confirm → "Booked: … Price range RM lo–hi; final price after we inspect the car."), `ready` (job
  choices J-2041, J-2043, J-2045; `freeText` reads `J-2041`, `j2041`, `2041`; J-2041 "Ready to collect. Minor
  service, small car: RM 150 to pay at the counter.", J-2043 "Waiting for parts (brake pads). We'll message you here
  when they arrive.", J-2045 "Being washed now, ready in about 30 minutes."; any other number → "I can't find that
  job number. I've passed it to the team." with `person: true`).
  Facts panel: services with "from" prices, the price table, hours, where, and "Jobs in today: J-2041 ready,
  J-2043 waiting for parts, J-2045 being washed."

- [ ] **Step 1: Write the failing tests:**
  - `pain beats opening hours, in English and Malay` — `"toothache, are you open now?"` and
    `"sakit gigi, buka tak hari ini?"` → pain; `chatTag` person; text includes "nearest hospital".
  - `clinic booking skips Sundays and public holidays and shows taken slots` — at Thu 24 Dec 2026 08:00 day labels
    are `['Thu 24 Dec','Sat 26 Dec','Mon 28 Dec','Tue 29 Dec','Wed 30 Dec']`; on Sat 26 Dec slot 9am
    (`(26+9)%3 = 2`) is free and 10am (`36%3 = 0`) is disabled; done adds a `preview` message containing
    "tomorrow".
  - `workshop quotes come from the price table` — minor + sedan → text includes `RM 170–210`; tyres + suv + 4 →
    `RM 1,120–1,520`; aircond + mpv → `RM 60` and no range.
  - `is my car ready, by button or typed number` — typed `"bila siap J-2041?"` answers straight away with
    "Ready to collect"; typed `"j2043"` mid-flow → "Waiting for parts"; `"J-9999"` → person.
  - `workshop booking reaches a booking record with its price range`.
  - `no real car brands`: no business string matches `/myvi|axia|proton|perodua|honda|toyota/i`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `git commit -m "WhatsApp demo: the clinic's bookings and the workshop's quotes and job status"`

### Task 4: Example chats, inbox order and data guards

**Files:**
- Modify: `demos/whatsapp/businesses.js` (fill `examples`), `demos/whatsapp/engine.js` (inbox helpers)
- Test: append to `scripts/lib/whatsapp-demo.test.mjs`

**Interfaces:**
- Produces:
  - `historyText(h: null | { count, noun, daysAgo }): string` — `null` → `New customer`; `{3,'order',21}` →
    `3 past orders, last one 3 weeks ago`; `{1,'visit',9}` → `1 past visit, last one 9 days ago`;
    `{4,'service',150}` → `4 past services, last one 5 months ago` (under 14 days: days; under 60: weeks; else
    months, rounded down).
  - `exampleChats(biz, now): InboxChat[]` and `inbox(visitor: InboxChat, examples: InboxChat[]): InboxChat[]` —
    `InboxChat = { id, name, ago (minutes), history, chat: Chat }`; order: chats tagged person first (the visitor
    first among them), then the visitor, then the rest by `ago` ascending.
  - `today(chats: InboxChat[]): Rec[]` — every record, newest first.
- Examples (static logs, no totals and no days in the text): café — Siti Contoh (order, "Nak tapau 2 kopi o dengan
  1 kaya toast", history 3 orders / 21 days), Wei Jie Contoh (booking, table for 6), Priya Contoh (person, a
  birthday cake for 20 people → the unknown-question reply); clinic — Jenny Contoh (booking, check-up for her son
  with Dr. Wei Ling), Rahman Contoh (person, "sakit gigi teruk sejak semalam" → pain reply), Grace Contoh (question,
  whitening price → from RM 600); workshop — Hafiz Contoh ("J-2041 siap?" → ready reply), Ah Seng Contoh (booking,
  minor service for a sedan), Divya Contoh (person, a strange noise when braking → unknown-question reply).

- [ ] **Step 1: Write the failing tests:**
  - `historyText wording` (the three cases above and `null`).
  - `inbox puts needs-a-person first, then the visitor, then the newest`.
  - `no phone numbers or call links in any business string` — walk every string reachable from `BUSINESSES`
    (functions excluded) and the outputs of a full run of every flow; `findPhoneNumbers(s)` from
    `./contact-rules.mjs` is `[]` and no string matches `/wa\.me|api\.whatsapp|tel:|sms:/i`.
  - `every price in answers, facts and examples is a fact price` — collect `RM n` strings from answers and examples;
    each appears in that business's facts text.
  - `café and clinic prices match their own pages` — each café menu price string (`RM 3.50` …) occurs in
    `demos/cafe/index.html`; each clinic "from" price (`RM 120`, `RM 150`, `RM 600`) in `demos/clinic/index.html`.
  - `examples use Contoh names` — every example `name` ends with ` Contoh`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `git commit -m "WhatsApp demo: example chats, inbox order and data guards"`

### Task 5: The page

**Files:**
- Create: `demos/whatsapp/index.html`, `demos/whatsapp/ui.js`
- Modify: `site.config.mjs` (unlisted + labelled), `scripts/check.mjs` (add `demos/whatsapp/index.html` to
  `HASH_ROUTED` and let it accept the plain hashes `cafe`, `clinic`, `workshop`; see Step 3)
- Test: create `scripts/lib/whatsapp-demo-page.test.mjs`

**Interfaces:**
- Consumes: `BUSINESSES`, `BIZ_IDS`, every engine export, `fmtTime`.
- Page structure (ids the UI relies on): banner; `h1`; switcher `#biz-switch` with three buttons
  `data-biz="cafe|clinic|workshop"` and `aria-pressed`; phone-only toggle `#view-switch` (Customer / Owner, a dot
  `#owner-dot`); `#customer` section (header with business name and "Business account · scripted demo", `#log`
  with `role="log" aria-live="polite"`, `#choices`, `form#send` with a `label` for `#msg`, `#restart`); `#owner`
  section (`#inbox` list of buttons, `#detail` with name, tag, history, records, transcript, `#takeover` /
  `#handback`, `form#reply` hidden until taken over, `#today`); `#facts` aside ("What the assistant knows").
  A closing note: a real build runs on the business's WhatsApp Business account through the official WhatsApp
  Business Platform and uses an AI model that answers from its own menu, prices and FAQs; this demo is scripted and
  runs only in the browser. A "See the packages" link to `../../small-business.html#packages` (check the id exists).
- Behaviour: hash `#cafe|#clinic|#workshop` picks the business (default cafe) and the switcher updates the hash;
  one `Chat` per business kept while switching; bot messages appear after a 600 ms "typing…" bubble (instant under
  reduced motion); the inbox re-renders on every change; selecting a chat shows its detail; Take over / Hand back /
  reply call the engine; on phones the Owner tab gets a dot when a customer message arrives while it is hidden.
- Look: phone frame for the chat, accents per business via CSS variables on `[data-biz]` (café browns and cream
  from `demos/cafe/`, clinic colours from `demos/clinic/`, workshop charcoal `#1f2326` and amber `#f2a33a`); fonts
  as the café/clinic demos use; no green-and-beige chat look.

- [ ] **Step 1: Write the failing page tests:** `noindex`; banner contains "made-up business"; text contains
  "scripted demo"; `findPhoneNumbers(html)` is `[]`; `#log` has `role="log"` and `aria-live`; `#msg` has a label;
  three switcher buttons with the three ids; `site.config.mjs` lists the page in `unlisted` and `labelled` with
  both phrases; `ui.js` imports only `./engine.js`, `./businesses.js`, `./calendar.js`; no `fetch(`, `XMLHttpRequest`
  or `localStorage` in any `demos/whatsapp/*.js`.
- [ ] **Step 2: Run** `node --test scripts/lib/whatsapp-demo-page.test.mjs` — FAIL.
- [ ] **Step 3: Implement** the page, `ui.js`, the config entries, and in `scripts/check.mjs` exempt only
  `#cafe`, `#clinic`, `#workshop` on this page (extend the `HASH_ROUTED` condition with a per-page allow-list, e.g.
  a `Map` path → `Set` of hashes; keep the shop's `#/` rule unchanged).
- [ ] **Step 4: Run** `npm test` — all tests pass, check 0 errors.
- [ ] **Step 5: Commit** `git commit -m "WhatsApp demo: the page, customer chat and owner inbox"`

### Task 6: Site wiring

**Files:**
- Modify: `small-business.html` (fourth demo card; grid classes), `demos/cafe/index.html` (link
  "Chat with us (demo)" → `../whatsapp/#cafe`), `demos/clinic/index.html` (one line: "Prefer WhatsApp? See the
  WhatsApp version of this assistant (demo)" → `../whatsapp/#clinic`)
- Test: append to `scripts/lib/whatsapp-demo-page.test.mjs`

- [ ] **Step 1: Write the failing tests:** small-business has an `article` in `#demos` linking `demos/whatsapp/`
  with "Matches: WhatsApp AI Assistant" and an iframe preview titled "Preview of the WhatsApp assistant demo";
  the demos grid has `md:grid-cols-2` and no `xl:grid-cols-3`, and no card has `md:col-span-2`; the café links
  `../whatsapp/#cafe`; the clinic links `../whatsapp/#clinic`; Tier 1 names and prices unchanged (existing tests).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (card copy: "WhatsApp assistant", "Three made-up businesses:
  a café takes pickup orders and table bookings, a clinic books visits, a workshop quotes prices and says when your
  car is ready. Watch the owner's inbox fill up beside the chat (scripted in this demo)."; button "Open the demo ↗").
- [ ] **Step 4: Run** `npm test` — PASS, check 0 errors.
- [ ] **Step 5: Commit** `git commit -m "Link the WhatsApp demo from small-business, the café and the clinic"`

### After the tasks
- Whole-branch review by a fresh reviewer (opus) against the spec and this plan; fix every Important finding.
- Browser check in the built-in pane (`npm run preview`, `.claude/launch.json` "preview") at desktop, 375 and
  320 px: each business's main flow, take-over, console errors.
- Update `~/visionforge-private/DEMO_PLAYBOOK.md` (table: WhatsApp demo built), the STATE log, and ask Yuan
  "go live?".
