# Growth story demo — design (2026-12-06)

Size: a project. First trade: the café. The workshop and the clinic come later on the same engine, each with its own
short spec. Builder calls are marked "(call)".

## Why
The demos we have show one product each: a café page, a clinic page, a shop, a WhatsApp assistant. A small-business
owner who opens one sees "a website", the same thing every web designer shows them, and a chatbot like the ones they
already get offered. Yuan, 2026-12-06: the demos must be "fuller and nicer", with "a vid or 3d and more features",
so the owner sees the price "is worth every penny to make their business more widespread", not "just for fun and
wasting money"; "whatsapp chatbot is everywhere".

So the new demo shows growth, not a page: one customer's path from first seeing the business to coming back and
telling others, with the owner's side filling up as it happens. Every step is one of our products, and they are
connected. Yuan picked this ("A, full story") over adding video and 3D to each existing page.

## Goals
- One demo page, `demos/growth/`, that tells **"One week at Kopi Contoh"** in seven chapters (below), with two
  sides on screen: **the customer's phone** and **the owner's screen**.
- The owner's screen counts up as the story goes: people who saw the ad, visits, orders, customers who came back,
  reviews. At the end it shows the whole week and which product did each step.
- Each chapter is a real, small working piece (a playing ad, a spinning 3D dish, a tap-through order chat, a stamp
  card, a review), not a picture of one. Each links to the full demo where one exists.
- A visitor can **play** the story (about 90 seconds, hands off) or **step** through it, and can type their own
  café's name to see the story with it.
- The engine is data-driven: a trade (café now; workshop and clinic later) is a data file plus its media.
- Works on a 320 px phone first, since owners open links from email on their phone.

## The story (café)
Counters on the owner's screen are made up and labelled (see Honesty). They only go up, and the funnel stays
consistent: seen ≥ visits ≥ orders ≥ came back ≥ reviews.

| # | Chapter | Customer's phone | Owner's screen | Product that does it |
|---|---|---|---|---|
| 0 | Start | Title "One week at Kopi Contoh", one line on what happens, **Play the story** / **Step through**, optional "Your café's name" field | Empty week: all counters 0 | — |
| 1 | Seen | A vertical short-video feed card playing Kopi Contoh's tapir ad (existing `demos/ads/media/preview.mp4`), with BM / 中文 / EN chips that switch to the matching ep1 cut | "Your ad: seen by 2,140 people near you, in 3 languages", and under it "You post it, or boost it with your own ad budget" (as the `ai-ads.html` FAQ says: we make the ads, the business posts or runs them) | AI video ad in all 3 languages (on its own RM 2,500, like the Festive ad on `ai-ads.html`) |
| 2 | Found | A search for "kopi near me" shows a listing card: name, 4.8 stars, "Open now · closes 6pm", three photos, Directions / Website buttons | "Your listing: 860 views, 74 asked for directions" | Growth Kit: business listing set-up (no stand-alone price) |
| 3 | Visits | A small café site: short video hero (`open-a.mp4`), EN / BM / 中文 switch on the headline and menu, the 3D menu (tap a dish, it spins) | "Site visits: 412 · from the ad 58% · from search 31% · other 11%" | Corporate Landing Page (RM 1,500) + 3D menu (RM 5,000 on its own, `interactive-3d.html`); the EN / BM / 中文 switch comes with the Growth Kit |
| 4 | Orders | A chat: "Can I order ahead?" → menu → visitor taps Kaya butter toast + Iced teh tarik → "Pickup 8:30am tomorrow?" → order K-1044 confirmed, RM 11.00, pay at the counter | A new order card slides into the inbox; "Orders ahead: 95 · RM 1,240.50" (her second order in chapter 5 makes the week's 96 · RM 1,248.00) | WhatsApp AI Assistant (RM 4,000) |
| 5 | Comes back | Next morning "Your order is ready" → collected → the chat shows her stamps, 1 of 10, her first order (the assistant counts them from her order history); Friday: "Pandan chiffon is back this weekend" (only to customers who said yes to news) → she orders again | "Came back this week: 33 (34%) · 1 message to 210 regulars who said yes" | WhatsApp AI Assistant (stamps from its customer history) + Growth Kit: come-back messages. A small line: WhatsApp's own fee for news messages is paid by the business |
| 6 | Tells others | After pickup every customer gets the same thank-you with a review link (no star filter in the chat: asking first and sending only happy customers is against Google's review rules); she opens the listing from chapter 2, taps 5 stars and writes a short review there, and it appears on the listing card | "Review link sent to every customer · new reviews: 9 · average 4.8" | Growth Kit: review requests (no stand-alone price) |
| 7 | Your week | Back to the start of the story ("Watch again") | The whole week: a funnel (2,140 seen → 412 visited → 96 ordered → 33 came back → 9 reviews), where visits came from, and the "what did it" list with prices | — |

Chapter 7 also carries the offer: **"Start with one piece from RM 1,500, or get the whole story as a Growth Kit."**
The Growth Kit = one AI video ad in all 3 languages + Corporate Landing Page with an EN / BM / 中文 switch + a 3D menu
(up to 12 dishes, the same as the RM 5,000 3D menu; owner's decision 2026-12-06) + WhatsApp AI Assistant (order ahead, stamps) + business listing set-up + come-back messages + review
requests + a weekly owner report for the first 3 months. On their own the four priced products come to RM 13,000
(RM 2,500 + RM 1,500 + RM 5,000 + RM 4,000) before the extras. Kit price: **RM 8,800, introductory, first 3
clients** (Yuan, 2026-12-06: "RM 8,800 kit"). Ad budget and WhatsApp's message fees are paid by the business, and the page says so.
The kit becomes a public package: a wide card on `small-business.html` and, because the site check keeps the Tier 1
cards identical, on `index.html` too (with a price-list row). A button "Get this for my business" goes to
`small-business.html#start` (the page's contact section).

The owner's screen is a picture of that weekly report (a short weekly summary by email: ad reach from the
platform, site visits, WhatsApp orders, customers who came back, reviews), with made-up numbers.

Café facts come from the cast (menu prices, hours, made-up "Contoh" names) and must match `demos/cafe/` exactly:
the order total is computed from the menu prices, the hours line from the café hours.

## Layout
- **Wide screens (900 px and up):** a chapter rail across the top (seven named steps, the current one marked), the
  phone (about 360 × 720, a plain rounded frame, no real phone brand) on the left, the owner's screen on the right
  (counters, the latest event, the "Product that does it" tag), Back / Next / Play under the rail.
- **Phones (under 900 px):** the customer's screen fills the width (no frame); a sticky strip at the bottom shows
  the owner's side in one line ("Your side: orders 96 ↑") and opens to the full owner's screen on tap; the rail
  collapses to "3 / 7 · Visits" with Back / Next.
- The tag "This step: Corporate Landing Page · RM 1,500" sits under the phone on both.

## Story controls
- **Play:** beats advance on timers (each chapter 8–15 s, about 90 s in all); videos play muted with captions;
  any tap or key pauses, and a **Resume** button appears. (call)
- **Step:** Back / Next move one chapter; inside a chapter the visitor taps the highlighted choice (the order chat,
  the stars) to move on, or Next skips the rest of the chapter and fills the counters to that chapter's end values.
- Keyboard: Back / Next buttons, arrow keys on the rail; the chat and stars are real buttons.
- Reduced motion (`prefers-reduced-motion: reduce`): no autoplay, no auto-advance, videos show their poster with a
  play button, counters jump instead of counting, the 3D dish does not auto-spin.
- Deep links: `#/cafe/3` opens chapter 3 (hash routes: add `demos/growth/index.html` to `HASH_ROUTED` in `scripts/check.mjs`). (call)

## Your café's name
A field on chapter 0, "See it with your café's name". The name replaces "Kopi Contoh" in the story's text (feed
caption, listing, site headline, chat, owner's screen); the videos and photos still show Kopi Contoh, and a line says
so. Plain text only: trimmed, at most 30 characters, letters, numbers, spaces and `& ' - .`; empty means Kopi Contoh.
It stays in the page (memory only, not stored, not in the URL, never sent). The made-up banner stays. (call)

## Honesty
- The banner: "Demo by Vision Forge — a made-up café and a made-up week. The numbers are examples, not results."
- The owner's screen carries "Made-up numbers to show what you'd see. Real results depend on your area, prices and
  how often you post." No wording that promises results ("guarantee", "you will get", "increase sales by").
- The story runs on fixed weekdays that avoid the café's closed Tuesday, so "Open now · closes 6pm" and "Pickup
  8:30am tomorrow" are true for those days. (call)
- AI-generated labels on the ad video and AI photos; "scripted demo" on the chat; "no real messages are sent".
- The feed, the listing and the chat are our own plain look: no real app's logo, colours or layout. Real platforms
  are named only as channels ("your ad runs on TikTok, Instagram and Facebook"; "your Google Business Profile";
  "runs on your WhatsApp Business line").
- No phone numbers, `tel:`, `sms:`, `wa.me` or `api.whatsapp.com` links; contact inside the made-up café is
  `hello@example.com`; nothing typed leaves the browser.
- `noindex`; listed in `site.config.mjs` under `unlisted` and `labelled` with the honesty phrases above.

## Media and speed
- Reuse only what exists: `demos/ads/media/` (preview.mp4 249 KB for the feed, the ep1 cuts for the language
  chips, posters), `demos/cafe/media/kaya-toast.webp`, the shop's product photos for the listing, the café 3D menu
  viewer (`demos/cafe/menu3d/viewer.js`, `createMenuViewer`). No new AI video or images for the café story, so no
  credits are spent.
- First load under 400 KB before any video (no video preloads; `preload="none"` and posters). three.js loads only when
  chapter 3 opens (same import map and SRI as the café). Without WebGL2 the menu stays a list with photos.
- Smooth on a mid-range Android: one video playing at a time; videos pause when their chapter is left.

## Where it is linked
- `small-business.html`: a wide card above the package cards, "See the whole story: how a café gets new customers
  in a week", with the preview like the other demo cards.
- `demos/cafe/`: a line near the top, "See how this site brings in customers →".
- The lead emails (private, not in the repo) will point to this page instead of the single demos.

## Non-goals
Real analytics, real messages, real payments, real listings or reviews; the workshop and clinic stories (later specs);
new AI video; a back end; saving progress between visits; replies in Malay or Chinese inside the chat (the language
switch covers the site's headline and menu only).

## Anti-goals
- A slideshow: every chapter must have something to tap that works.
- A promise of results, or numbers that look like a real café's.
- A copy of a real app's look (the feed, the map listing, the chat).
- A heavy page that stutters or drains a phone: only the current chapter's media is loaded and playing.
- Hiding the price: each step says which product does it and what it costs.

## Approaches (Yuan picked "A, full story"; I picked 1 for how)
1. **One new story page with its own light screens** (picked): small purpose-built screens per chapter, sharing one
   story engine and the café's data; each links to the full demo. One smooth experience, light on phones, and the
   workshop and clinic reuse the engine with their own data.
2. Stitch the existing demos together in phone-shaped frames: quicker, but every frame loads a whole page (heavy on
   phones), and the pieces can't update one owner's screen.
3. A recorded video walkthrough: not interactive, needs credits, and it is the "just a video" Yuan wants to move past.

## Engine shape (for the builder)
- `demos/growth/story.js`: pure, no DOM. Chapters → beats; state (chapter, beat, playing); `next`, `back`, `skipTo`;
  counter values at any beat; the name cleaner; money formatting. Time is passed in.
- `demos/growth/cafe.js`: the café's chapters, beats, counter targets, product tags, media paths and facts.
- `demos/growth/screens.js` + `ui.js`: draw each screen type (feed, listing, site, chat, stamp card, review, week) and
  wire the controls.
- Tests in `scripts/lib/growth-demo.test.mjs`: counters only go up and the funnel holds at every beat; chapter 7
  totals equal the last beat of chapters 1–6; the order total equals the café menu prices; café hours and prices match
  `demos/cafe/index.html`; every product tag matches a name and price on `small-business.html`, `ai-ads.html` or `interactive-3d.html` (or
  the Growth Kit); the name cleaner (tags stripped, 30 characters, empty → Kopi Contoh); no overclaim words in the
  page or its scripts.

## Later trades (own specs, same engine)
- **Bengkel Contoh (workshop):** ad, listing, a site with a 3D car-service explainer (tap brakes, tyres, aircond: the
  price ranges from the WhatsApp demo), booking a service, "your car is ready", a service reminder months later, a
  review. Needs new media: Flow stills are free; video waits for the monthly credit reset or Yuan's OK to spend.
- **Klinik Gigi Contoh (clinic):** ad, listing, a site with a 3D smile/tooth explainer, booking, a reminder for the
  six-month check-up, a review.

## Left to the builder
Exact timings, animation, the owner-screen styling (it should match the site's Viewfinder palette while the phone
side looks like a phone), the rail's look, the feed card's look within the anti-goals, how the 3D viewer is sized
inside the phone, copy polish within the honesty rules.
