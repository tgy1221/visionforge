# Growth Story (café) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `demos/growth/`, "One week at Kopi Contoh": a seven-chapter story with the customer's phone and the
owner's screen, and add the RM 8,800 Growth Kit package to the site.

**Architecture:** A pure story engine (`story.js`, no DOM, time passed in) runs data from a trade file (`cafe.js`).
`screens.js` draws one chapter's phone screen and `ui.js` wires controls, the owner's screen, play mode, media and the
lazy 3D menu (reusing `demos/cafe/menu3d/viewer.js`). The Growth Kit is a Tier 1 package card on both the home page
and the small-business page.

**Tech Stack:** plain HTML/CSS/ES modules, `node:test`, three.js 0.184 via the café's import map + SRI (chapter 3
only), existing media in `demos/ads/media/`, `demos/cafe/media/`, `demos/shop/media/`.

**Spec:** `docs/superpowers/specs/2026-12-06-growth-story-design.md`

## Global Constraints
- Banner text, verbatim: "Demo by Vision Forge — a made-up café and a made-up week. The numbers are examples, not results."
- Owner's-screen note, verbatim: "Made-up numbers to show what you'd see. Real results depend on your area, prices and how often you post."
- Page is `noindex`; in `site.config.mjs` `unlisted`, `labelled` (`'made-up café'`, `'The numbers are examples, not results'`, `'AI-generated'`, `'scripted demo'`, `'no real messages are sent'`) and `overclaims` (`'guarantee'`, `'you will get'`, `'increase sales by'`, `'increase your sales'`, `'go viral'`).
- No phone numbers, `tel:`, `sms:`, `wa.me`, `api.whatsapp.com`. Inside the made-up café, contact is `hello@example.com`. Nothing typed leaves the browser; nothing is stored.
- No real app's logo, colours or layout for the feed, the listing or the chat. Real platforms are named only as channels: "your ad runs on TikTok, Instagram and Facebook", "your Google Business Profile", "runs on your WhatsApp Business line".
- Café facts must equal `demos/cafe/index.html`: Kopi O RM 3.50, Kaya butter toast RM 6.00, Flat white RM 11.00, Half-boiled eggs RM 4.50, Pandan chiffon RM 7.50, Iced teh tarik RM 5.00; Mon 7.30am–6pm, Tue closed, Wed–Fri 7.30am–6pm, Sat–Sun 8am–8pm.
- Prices: AI video ad in 3 languages RM 2,500 (= "Festive ad", ai-ads.html, "All 3 languages"); Corporate Landing Page RM 1,500; 3D menu RM 5,000 (interactive-3d.html); WhatsApp AI Assistant RM 4,000; on their own RM 13,000; **Growth Kit RM 8,800, introductory, first 3 clients**.
- Ad budget and WhatsApp's message fees are paid by the business, and the page says so.
- Works at 320 px; motion only under `prefers-reduced-motion: no-preference`; real buttons; captions on any unmuted video.
- Videos: `playsinline`, `preload="none"`, posters; one video playing at a time. First load under 400 KB before any video. three.js loads only when chapter 3 opens.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never `--no-verify`. Do not commit the untracked `AGENTS.md` or `CLAUDE.md` at the repo root.

## Review Focus
1. Fast Next/Back taps during play, or a chapter change while a video plays: no stale timer moves the wrong chapter, no two videos play (Task 1 test: `tick` after `goToChapter`; Task 3 browser check).
2. A deep link straight to `#/cafe/5`: counters show the values reached by the end of chapter 4 and the funnel holds (Task 1 test).
3. A name like `<img src=x onerror=alert(1)>`, 200 characters, emoji only, or spaces only: shown as safe text, 30 characters max, falls back to Kopi Contoh (Task 1 test; Task 2 renders with `textContent` only).
4. A hidden tab or a locked phone during play: coming back does not jump several chapters (Task 1 test: `tick` advances at most one beat per call; Task 3 pauses on `visibilitychange`).
5. No WebGL2, or the three.js CDN fails: chapter 3 still shows the menu with the kaya toast photo and the story goes on (Task 3 browser check with WebGL2 forced off).

---

### Task 1: Story engine and the café's story data

**Files:**
- Create: `demos/growth/story.js`, `demos/growth/cafe.js`
- Test: `scripts/lib/growth-demo.test.mjs`

**Interfaces:**
- Produces (story.js):
  - `initialState(): State` → `{ chapter: 0, beat: 0, playing: false, beatStartedAt: null }`
  - `advanceBeat(trade, state, now): State` → next beat; after a chapter's last beat, beat 0 of the next chapter; at the last chapter's last beat, unchanged with `playing: false`. Sets `beatStartedAt: now`.
  - `goToChapter(trade, state, n, now): State` → chapter `n` (clamped to 0…last), beat 0, `beatStartedAt: now`, `playing` kept.
  - `play(state, now): State`, `pause(state): State`
  - `tick(trade, state, now): State` → if playing and `now - beatStartedAt >= beat.ms`, `advanceBeat` once (never more than one beat per call); else unchanged.
  - `countersAt(trade, chapter, beat): Counters` → merge of every beat's `set` from the start up to and including this beat; missing counters are 0.
  - `cleanName(raw: string): string`, `fillName(text: string, name: string): string` (replaces every `{name}`).
  - `money(n): string` → `'RM 11.00'`, `'RM 1,248.00'`; `count(n): string` → `'2,140'`.
  - `parseHash(hash: string, trades: Record<string, Trade>): { trade: string, chapter: number }` (`'#/cafe/3'` → `{trade:'cafe',chapter:3}`; anything else → `{trade:'cafe',chapter:0}`; chapter clamped); `toHash(tradeId, chapter): string`.
- Produces (cafe.js): `export const CAFE: Trade` with
  - `id: 'cafe'`, `name: 'Kopi Contoh'`, `menu: [{ id, name, price }]` (the six café items; ids as in `demos/cafe/menu3d/items.js`), `hours` (seven rows Mon…Sun as on the café page).
  - `site: { headline: { en, bm, zh }, menuNames: { [id]: { en, bm, zh } } }` (values below).
  - `chapters: Chapter[]`, where `Chapter = { id, title, screen, tag: Tag|null, link: { href, text }|null, beats: Beat[] }`,
    `Tag = { text, parts: [{ name, page, price }] }` (`parts` empty for Growth-Kit-only steps),
    `Beat = { id, ms, say, set?: Partial<Counters>, event?: string, choice?: string }`.
  - `Counters = { seen, listingViews, directions, visits, fromAd, fromSearch, fromOther, orders, revenue, cameBack, newsSent, reviews, rating }`.
  - `kit: { price: 8800, alone: 13000 }`.

The chapters (exact `id`, `screen`, tag text, final counter values; the builder writes the beats inside each, keeping
these beats and values):

| # | id / screen | Tag text | Beats that must exist (`set` values) | link |
|---|---|---|---|---|
| 0 | `start` / `start` | null | one beat, `ms: 6000`, no `set` | null |
| 1 | `seen` / `feed` | "This step: AI video ad in English, BM and 中文 · RM 2,500 on its own" (parts: Festive ad, ai-ads.html, 2500) | ad plays (`seen: 1380`); week's reach (`seen: 2140`) | `../ads/` "See all the ads" |
| 2 | `found` / `listing` | "This step: Google listing set-up · in the Growth Kit" (no parts) | search (`listingViews: 790, directions: 66`); she taps Website (`listingViews: 860, directions: 74`) | null |
| 3 | `visits` / `site` | "This step: Corporate Landing Page RM 1,500 + 3D menu RM 5,000 · language switch in the Growth Kit" (parts: Corporate Landing Page, small-business.html, 1500; 3D menu, interactive-3d.html, 5000) | site opens (`visits: 371, fromAd: 58, fromSearch: 31, fromOther: 11`); she switches language and turns a dish (`visits: 412`) | `../cafe/` "Open the full café site" |
| 4 | `orders` / `chat` | "This step: WhatsApp AI Assistant · RM 4,000" (parts: WhatsApp AI Assistant, small-business.html, 4000) | she asks (`orders: 94, revenue: 1229.5`); choices Kaya butter toast, Iced teh tarik, That's all, "Yes, 8:30am"; confirmed (`orders: 95, revenue: 1240.5`, event "New order K-1044 · RM 11.00 · pickup Thu 8:30am") | `../whatsapp/#cafe` "Chat with the full assistant" |
| 5 | `back` / `comeback` | "This step: come-back messages (Growth Kit) + stamps by the WhatsApp AI Assistant" (parts: WhatsApp AI Assistant, small-business.html, 4000) | Thu ready + collected, 1 stamp (`cameBack: 32`); Fri news to people who said yes (`newsSent: 210`), choice "Yes, save one for Saturday"; saved (`orders: 96, revenue: 1248, cameBack: 33`, event "Order K-1051 · Pandan chiffon · RM 7.50 · Sat 10am") | null |
| 6 | `reviews` / `review` | "This step: review requests · in the Growth Kit" (no parts) | thank-you with a review link sent to every customer (`reviews: 8, rating: 4.8`); she taps 5 stars and writes on the listing (`reviews: 9`) | null |
| 7 | `week` / `week` | null | one beat, `ms: 15000`, no `set` | `../../small-business.html#start` "Get this for my business" |

Fixed story days (avoid the closed Tuesday): ad Monday; search, visit and order on Wednesday (listing "Open now ·
closes 6pm"); pickup Thursday 8:30am; news Friday; pickup Saturday 10am. The chat says "Thursday", never "tomorrow"
across a Tuesday. Stamps: 1 after Thursday ("You have 1 stamp. 9 more and your next drink is free."). Every chapter's
beats sum to 8–15 s; all chapters together 80–100 s.

Site copy (Yuan checks the BM and 中文 before go-live):
- headline: en "Slow coffee. Kaya toast. Good mornings." · bm "Kopi santai. Roti kaya. Pagi yang tenang." · zh "慢慢喝咖啡，吃咖椰吐司，早晨好心情。"
- menuNames: kopi-o "Kopi O" / "Kopi O" / "咖啡乌" · kaya-toast "Kaya butter toast" / "Roti bakar kaya mentega" / "咖椰牛油烤面包" · flat-white "Flat white" / "Flat white" / "馥芮白" · half-boiled-eggs "Half-boiled eggs" / "Telur separuh masak" / "半生熟蛋" · pandan-chiffon "Pandan chiffon" / "Kek pandan chiffon" / "班兰戚风蛋糕" · iced-teh-tarik "Iced teh tarik" / "Teh tarik ais" / "冰拉茶"

- [ ] **Step 1: Write the failing tests** in `scripts/lib/growth-demo.test.mjs`:
  - `funnel holds and counters only go up at every beat`: walk every (chapter, beat); `seen ≥ visits ≥ orders ≥ cameBack ≥ reviews`; each counter ≥ its value at the previous beat.
  - `final week matches the spec`: `countersAt(CAFE, 7, 0)` deep-equals `{ seen: 2140, listingViews: 860, directions: 74, visits: 412, fromAd: 58, fromSearch: 31, fromOther: 11, orders: 96, revenue: 1248, cameBack: 33, newsSent: 210, reviews: 9, rating: 4.8 }`; `fromAd + fromSearch + fromOther === 100`; `Math.round(cameBack / orders * 100) === 34`.
  - `her orders add the menu prices`: the chapter-4 revenue step equals Kaya butter toast + Iced teh tarik (11.00); the chapter-5 step equals Pandan chiffon (7.50), using `CAFE.menu`.
  - `café facts match the café page`: parse `demos/cafe/index.html` menu rows (`<b>name</b>` … `class="price">RM x`) and hours rows; equal to `CAFE.menu` and `CAFE.hours`.
  - `tags match the price lists`: for every tag part, read `part.page`; a card whose h3/h4 equals `part.name` shows `RM ` + `part.price` with thousands separators; the Festive ad card contains "All 3 languages"; parts' prices across chapters 1, 3, 4 (unique by name) sum to `CAFE.kit.alone` (13000).
  - `navigation`: `advanceBeat` crosses chapters and stops at the end with `playing: false`; `goToChapter` clamps (−1 → 0, 99 → 7); `tick` with `now` 10 minutes past `beatStartedAt` advances exactly one beat; `tick` right after `goToChapter(…, now)` does not advance; `tick` when paused does nothing.
  - `deep link`: `parseHash('#/cafe/5', { cafe: CAFE })` → `{ trade: 'cafe', chapter: 5 }`; `'#/cafe/99'` → chapter 7; `''`, `'#menu'`, `'#/x/2'` → chapter 0; `countersAt(CAFE, 5, 0).orders === 95`.
  - `cleanName`: `'  Soleh   Cafe '` → `'Soleh Cafe'`; `'<img src=x onerror=alert(1)>'` contains no `<` or `>`; 200 × `'a'` → length 30; `'☕☕'` and `'   '` → `'Kopi Contoh'`; `"Ah Seng's Kopi & Co."` unchanged; `'咖啡店'` unchanged (letters in any script).
  - `fillName` replaces every `{name}`; `money(1248)` → `'RM 1,248.00'`, `money(11)` → `'RM 11.00'`; `count(2140)` → `'2,140'`.
  - `no overclaims in the story`: the text of `story.js` and `cafe.js` contains none of the Global Constraints overclaim phrases (case-insensitive).
- [ ] **Step 2:** `node --test scripts/lib/growth-demo.test.mjs` → FAIL (modules missing).
- [ ] **Step 3:** Implement `story.js` and `cafe.js` to the interfaces above. `cleanName`: trim, collapse whitespace, keep only `\p{L}\p{N}` spaces and `& ' - .` (Unicode regex), cut to 30, trim again, empty or no letter/number → `'Kopi Contoh'`.
- [ ] **Step 4:** `node --test scripts/lib/growth-demo.test.mjs` → PASS; then `npm test` → all pass, check 0 errors.
- [ ] **Step 5:** Commit "Growth story: story engine and the café's week (tested)".

### Task 2: The page: layout, controls, owner's screen and the seven screens

**Files:**
- Create: `demos/growth/index.html`, `demos/growth/screens.js`, `demos/growth/ui.js`
- Modify: `site.config.mjs` (unlisted, labelled, overclaims), `scripts/check.mjs` (`HASH_ROUTED` gets `'demos/growth/index.html'`)
- Test: `scripts/lib/growth-demo.test.mjs` (page tests)

**Interfaces:**
- Consumes: everything Task 1 produces.
- Produces: `drawChapter(container: HTMLElement, trade, state, ctx: { name: string, onChoice: () => void, lang: 'en'|'bm'|'zh', onLang: (l) => void }): { videos: HTMLVideoElement[], menuBox: HTMLElement|null }` in `screens.js`; `ui.js` keeps one `state`, calls `drawChapter` on every change, owns the owner's screen and the URL hash. Task 3 adds play mode, video control and 3D through these return values.

Requirements (spec "The story", "Layout", "Story controls", "Your café's name", "Honesty"):
- Static HTML holds the banner, the Global Constraints labelled phrases, the owner's-screen note, the channel line ("your ad runs on TikTok, Instagram and Facebook; you post it, or boost it with your own ad budget"), "WhatsApp's own fee for news messages is paid by the business", "no real messages are sent", "scripted demo", "AI-generated" (on the ad and the photos), a `<noscript>` line, and `noindex`.
- Wide screens (≥ 900 px): rail of 8 named steps (0–7) on top, phone frame (about 360 × 720) left, owner's screen right (counters from `countersAt`, the latest `event`, the tag), Back / Next / Play under the rail. Under 900 px: full-width phone screen, rail collapses to "3 / 7 · Visits", sticky bottom strip "Your side: <most relevant counter> ↑" that opens the owner's screen on tap (a real button with `aria-expanded`).
- Screens: `start` (title "One week at {name}", one line, Play the story / Step through, the "See it with your café's name" field and a line that the videos and photos still show Kopi Contoh); `feed` (poster `../ads/media/preview.webp`, a video element for `../ads/media/preview.mp4`, chips EN / BM / 中文); `listing` (name, 4.8 stars, "Open now · closes 6pm", three photos: `../cafe/media/kaya-toast.webp`, `../shop/media/kaya.webp`, `../shop/media/teh-tarik.webp`, Directions / Website buttons; Website advances); `site` (video hero element for `../ads/media/open-a.mp4` with poster, EN/BM/中文 switch changing the headline and menu names from `CAFE.site`, the menu list with prices, an empty `menuBox` for Task 3, the kaya photo as the fallback); `chat` (bubbles; the current `choice` is the highlighted button that calls `onChoice`; other menu buttons are shown but only the highlighted one advances in the story); `comeback` (ready, collected, stamp card 1 of 10, the news message marked "you said yes to news", choice); `review` (thank-you with a review link, then the listing with 5 tappable stars and her review appearing); `week` (funnel 2,140 → 412 → 96 → 33 → 9 as bars, the visit sources, the "what did it" list with each tag and price, "On their own: RM 13,000 + the extras", "Growth Kit RM 8,800 · introductory, first 3 clients", "Start with one piece from RM 1,500", the Get-this button, Watch again).
- All story text goes through `fillName(text, name)` and `textContent` (never `innerHTML` with story or name text). The chat log is `role="log"`; new bubbles are appended, never redrawn.
- Back / Next change chapter (`goToChapter`); the highlighted choice calls `advanceBeat`; arrow keys on the rail; the hash follows the chapter (`toHash`), and loading `#/cafe/N` opens chapter N.
- Visual style: owner's screen in the site's Viewfinder palette (ink #0b0b0c, paper, ember #ff5b1f for highlights); phone side in Kopi Contoh's colours (as `demos/whatsapp/` `[data-biz='cafe']`). No real app logos or colours.

- [ ] **Step 1: Write the failing page tests** in `scripts/lib/growth-demo.test.mjs`: `growth page carries its honesty lines` (reads `demos/growth/index.html`: banner verbatim, owner's note verbatim, every labelled phrase, the ad-budget and message-fee lines, `noindex`); `growth page has no phone links` (no `tel:`, `sms:`, `wa.me`, `api.whatsapp.com`; uses `findPhoneNumbers` from `./contact-rules.mjs` → empty); `screens never use innerHTML with story text` (`screens.js` and `ui.js` contain no `innerHTML =` / `insertAdjacentHTML` / `outerHTML =`).
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** Build `index.html`, `screens.js`, `ui.js`; add the `site.config.mjs` entries and the `HASH_ROUTED` entry.
- [ ] **Step 4:** `npm test` → all pass, check 0 errors. Browser check is the controller's.
- [ ] **Step 5:** Commit "Growth story: the page, its controls, the owner's screen and the seven screens".

### Task 3: Play mode, video and the 3D menu

**Files:**
- Modify: `demos/growth/ui.js`, `demos/growth/screens.js`, `demos/growth/index.html`
- Create: `demos/growth/media.js` (video and 3D helpers)

**Interfaces:**
- Consumes: Task 1 `play`, `pause`, `tick`; Task 2 `drawChapter` return `{ videos, menuBox }`; `createMenuViewer({ box, gpu: { maxTextureSize }, reducedMotion, onReady, onLost }) → { show(id), tier }` from `../cafe/menu3d/viewer.js`.
- Produces: `stopAllVideos(root)`, `playMuted(video)` (returns a promise that never rejects), `loadMenu3d(box, { reducedMotion }) → Promise<{ show(id) } | null>` (one viewer for the page's life, kept when chapter 3 is left).

Requirements:
- Play: `requestAnimationFrame`/timer loop calling `tick` with `performance.now()`; any pointer down inside the story, any key, or `visibilitychange` to hidden pauses and shows **Resume**; Back/Next while playing keep playing from the new chapter's beat 0.
- Video: on every chapter change pause every video, then (in play mode) play the current chapter's video muted with `playsinline`. Feed chips: EN / BM / 中文 swap to `../ads/media/ep1-en.mp4` / `ep1-bm.mp4` / `ep1-zh.mp4` with poster `../ads/media/ep1.webp`, `controls`, and the matching `.vtt` captions track; tapping a chip pauses play mode. Hero (`open-a.mp4`) is muted, loops, no controls.
- 3D: the café's import map with the same three URLs and SRI hashes copied into `index.html`; `loadMenu3d` runs the first time chapter 3 is drawn (WebGL2 probe like `demos/cafe/menu3d/entry.js`); tapping a menu row calls `show(id)`; without WebGL2 or on a load error, the menu stays a list with the kaya photo and a one-line note, and the story continues.
- Reduced motion: Play is replaced by Step through only (no auto-advance), videos never autoplay (poster + play button), counters jump, `reducedMotion: true` to the viewer.

- [ ] **Step 1: Write the failing test** `media helpers are safe without a DOM`: `import('../../demos/growth/media.js')` works in node (no top-level DOM access) and `stopAllVideos({ querySelectorAll: () => [] })` returns without throwing.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → all pass, check 0 errors.
- [ ] **Step 5:** Commit "Growth story: play mode, the ad videos and the 3D menu".

### Task 4: The Growth Kit and the links into the story

**Files:**
- Modify: `index.html` (Tier 1 grid), `small-business.html` (Tier 1 grid, price list, story card), `demos/cafe/index.html` (one link line)
- Test: `scripts/lib/growth-demo.test.mjs`

**Interfaces:**
- Consumes: `tierOnePackages(html)` from `scripts/lib/contact-rules.mjs`; `CAFE.kit` from Task 1.

Requirements:
- A seventh `article[data-tier1]` on both pages, full width of the grid (`sm:col-span-2 lg:col-span-3`), last: headline "RM 8,800", h3 "Growth Kit", one line "Everything in our story demo, connected: people see you, find you, order and come back.", bullets "AI video ad in English, BM and 中文" · "Website with a 3D menu and a language switch" · "WhatsApp assistant: orders, bookings and loyalty stamps" · "Google listing set-up, review requests and come-back messages" · "A weekly owner report for the first 3 months"; label "4–6 weeks delivery"; a small line "Ad budget and WhatsApp message fees are paid by you."; a "See the whole story →" link to `demos/growth/` (new tab, aria-label like the others) and the same Email-about-this button pattern as its neighbours (subject "Enquiry: Growth Kit", aria-label "Email about the Growth Kit", `%0D%0A` line breaks).
- `small-business.html` price list gets a row "Growth Kit · RM 8,800" last.
- `small-business.html`: a wide card between the packages header row and the package grid: tag "Demo · made-up business", h3 "See the whole story: how a café gets new customers in a week", one line, an iframe preview of `demos/growth/` like the other demo cards (inert, aria-hidden, lazy), button "Open the story" (new tab, aria-label "Open the demo: the whole story (opens in a new tab)").
- `demos/cafe/index.html`: one line under the hero, "See how this site brings in customers →" linking to `../growth/`.

- [ ] **Step 1: Write the failing tests**: `Growth Kit is a Tier 1 package on both pages at RM 8,800` (`tierOnePackages` of both pages contain `{ name: 'Growth Kit', price: 'RM 8,800' }`, with the exact shape `tierOnePackages` returns; equals `CAFE.kit.price`); `small-business links to the story` (an `a[href="demos/growth/"]` and an `iframe[src="demos/growth/"]`); `café links to the story` (`a[href="../growth/"]`).
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** Edit the three pages. Run `node scripts/copy-diff.mjs index.html` and `node scripts/copy-diff.mjs small-business.html`: only additions, no removed text.
- [ ] **Step 4:** `npm test` → all pass, check 0 errors.
- [ ] **Step 5:** Commit "Growth Kit RM 8,800 on the home and small-business pages; links to the story".
