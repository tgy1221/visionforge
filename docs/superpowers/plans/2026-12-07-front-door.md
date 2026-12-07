# Front Door Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the long home page into a short "Who are you?" front door with one page per kind of customer
(small business, clinics, sellers, factories) plus an About page, without losing any package, price, demo, FAQ
answer or research item.

**Architecture:** Static pages, no templating: each page carries its own nav and footer. Content moves from
index.html to four new pages (about, factories, clinics, sellers); index is rewritten last, after every test and
link that pinned home content has a new home. Shared lists (page list, nav links) live in two small modules that
tests import, so a new page is added in one place.

**Tech Stack:** Plain HTML + Tailwind 3.4 (src/tailwind.css), vanilla JS demos, node:test + node-html-parser,
scripts/build.mjs → _site, scripts/check.mjs.

**Spec:** docs/superpowers/specs/2026-12-07-front-door-design.md (read its last section, "Builder check: calls made
overnight": those rulings override earlier spec lines where they differ).

## Global Constraints
- `npm test` green and `npm run check` 0 errors at the end of every task (each task leaves the site working).
- Every new page: in `site.publish` and `site.sitemap` (site.config.mjs), canonical/og/twitter meta like the
  existing pages, `<main id="main">` with a first-link skip to it, a footer with `<a href="privacy.html">Privacy</a>`,
  exactly one Google Fonts link (Space Grotesk + Inter) like the existing pages.
- Copy rules: short plain English; no `uppercase` class; ember (`text-ember`) never as text on paper surfaces; no
  phone numbers, `tel:`, `wa.me` or `api.whatsapp.com`; contact is email (tguanyuan@gmail.com mailto, existing
  encoded-subject pattern with `%0D%0A`) or the home contact section; no real company, client or person named;
  demos are made-up "Contoh" businesses.
- No "from RM" / "starting from" anywhere on index.html (meta and og included); door prices are ranges.
- Package cards (`article[data-tier1]`, `article[data-ads]`) on any page are copies of small-business.html /
  ai-ads.html cards: same name, same price, same bullets, same delivery line.
- "3–5×" and the tool names "Claude Code, v0, Cursor" appear on no page.
- Layout must fit at 320, 375, 1024, 1280, 1440 px (controller checks in the browser after Tasks 4 and 5).
- Never `--no-verify`. Stage files by name. Never commit the untracked root AGENTS.md / CLAUDE.md. Every commit
  message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Words listed in `.forbidden-terms` never reach a file, a commit message or the site (a pre-commit hook checks).
- No assertion is dropped without moving it: when content moves, its test follows it to the new page.

## Review Focus
1. **Bar too wide at 1024 px:** the six always-visible bar labels must not be longer than today's (47 characters at
   1024 px) → Task 4 test: label characters ≤ 48.
2. **Old shared links** to `index.html#services`, `#faq`, `#contact` → still land on the matching home section →
   Task 5 test: index has ids `services` (the doors), `faq`, `contact`.
3. **Price questions to the clinic bots** in English or Malay ("how much is whitening", "berapa harga cuci gigi",
   "price for fillings") → no RM figure, an offer to book instead → Task 3 tests on both bots.
4. **Door cards are whole-card links** → no link or button nested inside a door → Task 5 test.
5. **A door's price range drifts** when a package price changes later → Task 5 test recomputes each range from the
   cards on the page the door opens.

---

### Task 1: About and Factories pages (content copied from the home page; home unchanged)

**Files:**
- Create: `scripts/lib/site-pages.mjs`, `about.html`, `factories.html`, `scripts/lib/front-door.test.mjs`
- Modify: `site.config.mjs` (publish, sitemap, labelled, overclaims), `scripts/check.mjs:37` (required files),
  `scripts/lib/privacy.test.mjs`, `scripts/lib/page-a11y.test.mjs`, `scripts/lib/font-refresh.test.mjs`,
  `scripts/lib/growth-demo.test.mjs:733` (ember list), `scripts/lib/review-fixes.test.mjs:10` (case hazards list)

**Interfaces:**
- Produces: `scripts/lib/site-pages.mjs` exports
  `MAIN_PAGES: string[]` = `['index.html','small-business.html','about.html','factories.html','ai-ads.html','3d-4d.html','interactive-3d.html','physical-ai.html','privacy.html']`
  (Task 2 appends `'clinics.html','sellers.html'`) and
  `BLOG_PAGES: string[]` = the four blog pages (`blog/index.html` and the three posts).
- Produces: the DIY box markup contract used by Tasks 2 and 5:
  `<section id="diy" data-diy>` with an `<h2>` "Do it yourself, or us?" and three columns, each with an `<h3>`, in this
  order: "You can do this yourself", "Where it usually stops", "What we do".
- Produces: about.html ids `work` (research and industry projects) and `process`; factories.html id `audit` (the
  Vision System Audit card's section).

- [ ] **Step 1: Write the failing tests** in `scripts/lib/front-door.test.mjs`:
  - `about: carries the research, credentials and process that leave the home page`: about.html contains the h2
    "Research and industry projects.", ids `work` and `process`, the credentials stats (4 elements matching
    `.hairline-grid.grid-cols-2.border-y-0 .headline`), the text `182,122 points`, "Research-grade", and the "Why
    is this priced lower" question; it contains neither "3–5×" nor "Claude Code".
  - `factories: leads with the audit and keeps the AOI case`: factories.html h1 contains "AOI false calls"; it
    has the four Tier 2 package cards with h4 names exactly "Vision System Audit", "Defect Classification
    Improvement", "Custom Vision Pipeline", "Research Prototype" and the same `.headline` prices as their
    index.html cards; it contains "Founder's earlier work", "Before Vision Forge", "(founder's earlier work)",
    "Our founder has shipped to live inspection lines."; the sentence "Our founder has worked under semiconductor
    confidentiality requirements before." occurs exactly 2 times (FAQPage JSON-LD + visible answer).
  - `factories: two inspection-demo links, none in the case study`: exactly 2 `a[href="demos/inspection/"]`, one
    in the page's first `section`, one inside the `article` whose h4 is "Defect Classification Improvement"; each
    has text "Try the inspection demo →", `target="_blank"`, `rel="noopener noreferrer"`; the article holding
    "Founder's earlier work" has none.
  - `diy box: same three headings on every door page`: for each page in `['factories.html']` (Tasks 2 and 5 extend
    the list), exactly one `[data-diy]`, h3 texts in the order above, and no match for
    `/without us|slop|can't do (it|this) yourself/i` in the box text.
  - `site pages: every main page is published, in the sitemap and has a footer Privacy link`: loop over
    `MAIN_PAGES` + `BLOG_PAGES`.
- [ ] **Step 2: Run** `node --test scripts/lib/front-door.test.mjs` → FAIL (files missing).
- [ ] **Step 3: Create `scripts/lib/site-pages.mjs`** and switch the hard-coded page lists in privacy, page-a11y,
  font-refresh, growth-demo (ember) and review-fixes (case hazards) tests to it, keeping any extra entries those
  lists have today (404.html, assets/flag4d-demo.html) as explicit additions.
- [ ] **Step 4: Create `about.html`** (spec §6): page shell copied from physical-ai.html (head meta, nav as it is on
  physical-ai today, footer); body = the home sections moved in this order: hero (h1 "About Vision Forge", the
  current home intro paragraph), credentials stats strip (same markup and classes, so the small-screen rules hold),
  three classes of problems, `id="work"` research and industry projects (MoBa-GS, FLAG-4D viewer with its script
  and caption, pixels → physics; the AOI case as a short card linking `factories.html` instead of the full case),
  `id="process"` process, "What you get that other agencies cannot offer", and the "Why is this priced lower" Q&A
  with the second reason rewritten: "Second, we build with AI tools, and a person designs, checks and tests
  everything before you see it." (no tool names, no "3–5×"). Ends with a contact block (email button).
- [ ] **Step 5: Create `factories.html`** (spec §5): hero h1 "Fewer AOI false calls, measured on your own data.",
  sub-line about starting with a fixed-price audit, buttons "Email us" (mailto, subject "AOI audit") and "Try the
  inspection demo →"; "How a pilot runs" (4 steps from the spec); "Data and security" (sign your NDA before any
  image, images stay where agreed, never used for anything else; no on-premises promise); `id="audit"` section with
  the four Tier 2 cards copied from index.html (3D Property Capture and Sports Motion Analytics stay off this page)
  and their Service JSON-LD nodes (Defect Classification Improvement and Custom Vision Pipeline nodes copied from
  index.html; names must start with the card's h4); the AOI case copied in full from index.html; links to the AOI
  methodology article on the blog, to physical-ai.html and 3d-4d.html; the factory DIY box (spec §7 "Factory"); FAQ (visible + FAQPage
  JSON-LD) with the home answers for NDA, "What if you can't deliver on the promised metric?" and "How small is too
  small for Tier 2 work?"; contact block.
- [ ] **Step 6: Config:** add both pages to `publish` and `sitemap` (`['about.html','monthly','0.6']`,
  `['factories.html','monthly','0.8']`), to check.mjs required files, and
  `labelled['about.html'] = ["founder's earlier work", 'Research-grade']`,
  `labelled['factories.html'] = ["founder's earlier work"]`,
  `overclaims['factories.html'] = ['guaranteed', 'never misses', 'zero escapes', '100% accurate']`.
- [ ] **Step 7: Run** `npm test` → all pass, check 0 errors. Home page unchanged.
- [ ] **Step 8: Commit** `git add` the files above by name; message "Add About and Factories pages".

### Task 2: Clinics and Sellers pages, small-business changes, package rules

**Files:**
- Create: `clinics.html`, `sellers.html`, `scripts/lib/package-rules.mjs`, `scripts/lib/package-rules.test.mjs`
- Modify: `small-business.html`, `scripts/check.mjs:196-216`, `scripts/lib/site-pages.mjs`, `site.config.mjs`,
  `scripts/lib/front-door.test.mjs`

**Interfaces:**
- Consumes: `MAIN_PAGES`, DIY box contract (Task 1).
- Produces: `packageSubsetProblems(pages: {file: string, html: string}[], sourceFile: string, select: (html) => {name, price}[]) => string[]`
  in `scripts/lib/package-rules.mjs`: one message per card on a non-source page whose name is missing from the source
  or whose price differs, plus one message if the source has no cards. `select` is `tierOnePackages` or
  `adsPackages` from contact-rules.mjs.

- [ ] **Step 1: Failing tests.** `package-rules.test.mjs`: a page with a card the source lacks → one problem naming
  page and card; same name, different price → one problem; a subset with equal prices → `[]`; empty source → one
  problem. In `front-door.test.mjs`:
  - `clinics: WhatsApp first, never a diagnosis`: h1 "Never miss a booking message, even at lunch."; data-tier1
    cards named exactly WhatsApp AI Assistant, Business Website, AI Chatbot Widget, Google Listing Starter (prices
    from small-business.html); text includes "never diagnoses" (case-insensitive), "Medicine Advertisements Board",
    "Malaysian Dental Council", a link to `privacy.html`, links to `demos/clinic/` and `demos/whatsapp/`.
  - `sellers: ads first, real product`: h1 "Ads that show your real product."; data-ads cards named exactly Single
    ad, Festive ad, Brand character, Monthly series (prices from ai-ads.html); data-tier1 cards E-commerce Site and
    WhatsApp AI Assistant; an `a[href="ai-ads.html"]` with text "See the demo and all prices →"; mentions "TikTok
    Shop" and "Shopee"; links to `demos/ads/`, `demos/shop/`, `demos/app/`.
  - `small-business: DIY box, clinic pointer, no tool names`: one `[data-diy]`; an `a[href="clinics.html"]` within
    the first section; no "Claude Code", no "3–5×"; the "Why is this priced lower" answer contains "a person
    designs, checks and tests everything".
  - Extend the DIY-box test's page list with `small-business.html`, `clinics.html`, `sellers.html`.
- [ ] **Step 2: Run** the two test files → FAIL.
- [ ] **Step 3: Implement `packageSubsetProblems`** and replace check.mjs:196-216 with two calls over every
  sitemap page: Tier 1 against `small-business.html`, ads against `ai-ads.html`. (The equality small-business ==
  index stays pinned by small-business.test.mjs until Task 5.)
- [ ] **Step 4: Create `clinics.html`** (spec §3, with ruling 1: the clinic demos lose their prices in Task 3, so
  this page never says the bot quotes prices) and **`sellers.html`** (spec §4), shells as in Task 1, nav as on
  small-business today, bar button "Email us" with subjects "Clinic enquiry" / "Seller or brand enquiry". Card
  markup copied from small-business.html / ai-ads.html unchanged. Clinic care plan line: "After the 30-day support:
  care plan, RM 150 or RM 300 a month." Each page ends with its DIY box (spec §7 copy) and a contact block.
- [ ] **Step 5: small-business.html** (spec §2): hero h1/sub-line speak to shops, cafés, workshops, tuition centres
  and home sellers (keep the h1's existing size classes and the starter strip right after); add "Running a clinic?
  See the clinic page." (link `clinics.html`) under the hero; DIY box (spec §7 "Shop, café or service") after
  `#packages`; FAQ "Why is this priced lower" second reason as in Task 1 (visible and JSON-LD).
- [ ] **Step 6: Config:** add both pages to `MAIN_PAGES`, `publish`, `sitemap` (`'monthly','0.8'`), check.mjs
  required files; `overclaims['clinics.html'] = ['guaranteed', 'painless', 'cure', 'best dentist', 'no risk']`,
  `overclaims['sellers.html'] = ['guaranteed', 'go viral', 'goes viral', 'real footage', 'indistinguishable']`.
- [ ] **Step 7: Run** `npm test` → pass, check 0 errors.
- [ ] **Step 8: Commit** "Add Clinics and Sellers pages; package cards may appear on any page".

### Task 3: Clinic bots stop quoting prices

**Files:**
- Modify: `demos/whatsapp/businesses.js` (clinic entry ~:225-305), `demos/clinic/chat.js:44`,
  `demos/clinic/index.html:111,118-120`, `scripts/lib/whatsapp-demo.test.mjs:221-223,364-374`,
  `scripts/lib/demo-chat.test.mjs`; any clinic-tab copy in `demos/whatsapp/index.html` that mentions prices.

**Interfaces:** none new. The clinic answer text below is shared by both bots (each file keeps its own copy).

- [ ] **Step 1: Failing tests.** In whatsapp-demo.test.mjs replace the `/RM 600/` assertion:
  `clinic: price questions get no RM figure and an offer to book` — for
  `['how much is whitening', 'berapa harga cuci gigi', 'price for fillings', 'whitening cost', 'Services']`
  (the last via the menu button), the reply has no `/RM\s?\d/` and matches `/before any treatment/` and `/book/i`;
  the clinic menu labels are exactly `['Services', 'Book a visit', 'Opening hours']`; no clinic `facts` line,
  greeting or inbox `log` line matches `/RM\s?\d/`. Replace the "café and clinic prices match their own demo pages"
  test's clinic half with: demos/clinic/index.html has no `/RM\s?\d/` and still names Dr. Aina, Dr. Wei Ling,
  Dr. Ravi (café half unchanged). In demo-chat.test.mjs add the same four questions against `reply()` from
  demos/clinic/chat.js. Existing booking, pain and clinical tests stay as they are.
- [ ] **Step 2: Run** both test files → FAIL.
- [ ] **Step 3: Implement.** Price answer (both bots): "Prices depend on what the dentist finds; they tell you the
  price before any treatment. Would you like to book a check-up?" The services answer lists treatments and
  dentists without prices; button "Services & prices" → "Services"; greeting "Ask me about our services, opening
  hours or where we are, or book a visit."; inbox log line about whitening becomes the price answer; facts
  "Services" lines show names only and the clinic "Note: Example prices…" line goes. demos/clinic/index.html: drop
  the "From RM 120" chip and the three `.from` price lines (keep names and descriptions). Café and workshop
  untouched.
- [ ] **Step 4: Run** `npm test` → pass.
- [ ] **Step 5: Commit** "Clinic demos: no treatment prices, offer a check-up instead".

### Task 4: One nav on every page; links follow the moving content

**Files:**
- Create: `scripts/lib/site-nav.mjs`, `scripts/lib/site-nav.test.mjs`
- Modify: the nav block (and footer links) of index.html, small-business.html, about.html, factories.html,
  clinics.html, sellers.html, ai-ads.html, 3d-4d.html, interactive-3d.html, physical-ai.html and the four blog
  pages; body links to moving home anchors in physical-ai.html, the blog pages and demos/inspection/index.html;
  `scripts/lib/ai-ads-links.test.mjs:12-22,34-50`

**Interfaces:**
- Consumes: `MAIN_PAGES`, `BLOG_PAGES`.
- Produces: `scripts/lib/site-nav.mjs` exports
  `BAR = [['Small business','small-business.html'],['Clinics','clinics.html'],['Sellers','sellers.html'],['Factories','factories.html'],['AI ads','ai-ads.html'],['About','about.html']]`,
  `BAR_XL = [['Blog','blog/index.html']]` (shown from 1280 px via class `bar-xl`),
  `MENU_EXTRA = [['Interactive 3D','interactive-3d.html'],['3D & 4D','3d-4d.html'],['Physical AI','physical-ai.html']]`,
  `NAV_PAGES` = `MAIN_PAGES` without `privacy.html` (privacy keeps its language-switch nav) + `BLOG_PAGES`.
  Hrefs are site-root relative; blog pages prefix `../`.

- [ ] **Step 1: Failing tests** in site-nav.test.mjs, for every page in `NAV_PAGES`:
  - `.bar-links a` = `BAR` then `BAR_XL` in order (text and resolved href); the `BAR_XL` links carry class `bar-xl`.
  - `#site-menu a:not(.btn)` = `BAR`, `MENU_EXTRA`, then Blog, in that order.
  - the link to the page itself (if in the lists) has `aria-current="page"` in both bar and menu.
  - `bar label characters ≤ 48`: sum of `BAR` label lengths ≤ 48 (today's 1024 px bar is 47).
  - the logo links to the home page (`#top` on index, `index.html` / `../index.html` elsewhere).
  - `no page links to a home section that moves`: no `href` on any page in `NAV_PAGES` (or demos/inspection) ends
    in `index.html#work` or `index.html#process`, and index.html's nav and footer link to no `#work`, `#process`.
  Update ai-ads-links.test.mjs: the "exactly one AI ads link in bar and menu" loop runs over `NAV_PAGES`; the
  index-specific `bar-xl`/`bar-2xl` link assertions are replaced by the site-nav tests (the CSS media-rule
  assertions stay).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Write the nav once from site-nav.mjs's lists (copy the block into each page; the bar
  button stays each page's own per spec ruling 3: home and blog "Book a Call" → home `#contact`, others their own
  "Email us"/"Book a pilot call"). Footers: replace links to home `#services`/`#work`/`#process`/`#faq` with the new
  pages (index footer lists Small business, Clinics, Sellers & brands, Factories, AI ads, Interactive 3D, 3D & 4D,
  Physical AI, About, Blog, Privacy). Repoint body links: `#work` → `about.html#work`, `#process` →
  `about.html#process`, the inspection demo's `index.html#work` → `factories.html`; `#services`, `#faq`,
  `#contact` on the home page keep working (Task 5 keeps those ids).
- [ ] **Step 4: Run** `npm test` → pass, check 0 errors (no broken anchors).
- [ ] **Step 5: Commit** "One nav for every page".

### Task 5: The home page becomes the front door

**Files:**
- Modify: `index.html` (rewrite of `<main>`, head meta, JSON-LD), `small-business.html` (Tier 1 Service JSON-LD),
  `privacy.html` (jsDelivr sentence, EN + BM), `blog/ai-agency-2026.html:217`, and the tests listed in Step 1
- Test: `scripts/lib/front-door.test.mjs`

**Interfaces:**
- Consumes: everything above. Door contract: `a[data-door]` cards inside `<section id="services">`, each with an
  `h3` title, a one-line `p`, and `p[data-door-price]`.

- [ ] **Step 1: Failing and moved tests.**
  New in front-door.test.mjs:
  - `home: four doors in order`: exactly 4 `a[data-door]`, hrefs `small-business.html`, `clinics.html`,
    `sellers.html`, `factories.html`; h3 texts "Shop, café or service", "Clinic", "Online seller or brand", "Factory
    or engineering team"; no `a` or `button` inside a door.
  - `home: door prices are the range of the cards behind each door`: for the first three doors, `data-door-price`
    matches `/^RM ([\d,]+)–([\d,]+)$/` and its two numbers equal the lowest and highest numeric price among
    `tierOnePackages` + `adsPackages` on the target page (spec ruling 2: shops 600–8,800, clinics 600–4,000, sellers
    1,500–5,500); the factory door reads "Audit RM 8k–18k" and equals factories.html's Vision System Audit
    `.headline` with "Audit " prefixed.
  - `home: short`: words of the visible text of `<main>` (scripts, styles and JSON-LD excluded; use the existing
    `visibleText` helper) ≤ 800.
  - `home: no package cards, no research sections`: zero `article[data-tier1]`, `article[data-ads]`, no
    "Research and industry projects.", no "3–5×", no "Claude Code", no "Malaysia & USA" in `<title>` or the h1.
  - `home: old links still land`: ids `services`, `faq`, `contact` exist on index.html; the contact section still
    holds the cal.com embed.
  - `home: something else row`: links to ai-ads.html, interactive-3d.html, 3d-4d.html, physical-ai.html, about.html,
    blog/index.html.
  - `privacy: names the About page for the 3D viewer`: EN and BM sentences about jsDelivr name the About page, not
    "our home page"; index.html loads nothing from cdn.jsdelivr.net.
  - `no page says 3–5× or names the AI tools`: over `MAIN_PAGES` + `BLOG_PAGES`.
  - `home: DIY note`: index text includes "A lot of this you can now do
    yourself".
  Moved (same assertion, new page), per the test map:
  - business-claims.test.mjs:99-115 AOI strings and the "exactly 2" NDA sentence → factories.html (index keeps the
    "no Confidential Client" check); :81-84 stays on index + small-business.
  - inspection-demo-page.test.mjs:69-86 → delete (now pinned on factories.html by Task 1).
  - 3d-4d.test.mjs:38-43 → assert 3d-4d.html still lists 3D Property Capture and Sports Motion Analytics with the
    prices the index.html cards show at 37ac0f7 (copy the two price strings as literals); :107-111 stays (index
    keeps ≥ 3 links to 3d-4d.html: menu, "Something else" row, footer); :113-124 → about.html.
  - price-promise.test.mjs:31-51 → Service JSON-LD on small-business.html and factories.html (≥ 5 nodes in total,
    each name starts with an h4 on its own page and its price equals that card's `.headline`); :10-22 stays.
  - small-business.test.mjs:35-39 → small-business has 8 Tier 1 cards (no comparison with index); :60-73 →
    small-business.html; :50-58 stays (home keeps "3 free fixes for your listing").
  - growth-demo.test.mjs:567-575, 598-616 → small-business.html only (drop the index half where small-business
    already has the same assertion); :618-627 keeps small-business.
  - small-screens.test.mjs:14-23 stays (the h1 keeps `text-[clamp(2rem,5.2vw,4.5rem)] max-[374px]:text-[8vw]`; update
    the comment's widest word); :25-40 → about.html.
  - ai-ads-links.test.mjs:24-32 → removed (sellers.html pins the ads cards and the "See the demo and all prices →"
    link since Task 2).
- [ ] **Step 2: Run** `npm test` → the new home tests FAIL; moved tests pass where their content already lives.
- [ ] **Step 3: Rewrite index.html `<main>`** (spec §1): hero (dark, keeps the canvas if it still makes sense; h1
  "AI and web tools for your business, set up and looked after." with the existing h1 classes; sub-line; primary
  "Book a call →" `#contact`, ghost "Find your page ↓" `#services`); `<section id="services">` "Who are you?" with
  the four doors (2×2 from md, stacked on phones; copy and ranges from spec §1 + ruling 2); "Something else?" row;
  free listing check (the current "3 free fixes for your listing" line and its mailto button); short DIY note
  (spec §1.5, starting "A lot of this you can now do yourself"); "How we work" four facts; `id="faq"` with 4
  questions (SSM, who owns what you make, how do I pay, where are you based) visible + FAQPage JSON-LD, keeping the
  `<span>Are you registered with SSM?</span>` markup and current answers; `id="contact"` section unchanged.
  Head: title "Vision Forge — AI and web tools for businesses in Malaysia", meta/og descriptions to match (no "from
  RM"); JSON-LD: keep Organization/Person, keep FAQPage (4 Qs), remove every Service node (copy the Tier 1 ones —
  Corporate Landing Page, WhatsApp AI Assistant — to small-business.html first). Remove the FLAG-4D viewer and its
  scripts from the home page.
- [ ] **Step 4: privacy.html:** the jsDelivr sentence names "our About page, our 3D & 4D page and some demos" (BM
  to match); "Last updated" stays 7 December 2026. **blog/ai-agency-2026.html:217:** drop the "3–5×" figure, keep
  the point that AI tools shorten delivery.
- [ ] **Step 5: Run** `npm test` → pass, check 0 errors; `node scripts/copy-diff.mjs index.html 37ac0f7` and
  confirm every removed passage now exists on about, factories, small-business, clinics or sellers (list any that
  doesn't in the report).
- [ ] **Step 6: Commit** "Home page becomes the front door".

## After the tasks (controller)
- Browser check of the branch build (preview on port 4007) at 320, 375, 1024, 1280, 1440 px: home, the four door
  pages, about; bar fits at 1024; doors stack on phones; no horizontal scroll; 0 console errors; clinic and WhatsApp
  clinic bots answer a price question without a number.
- Whole-branch review (most capable model), one fix wave, one scoped re-review. Then visitors A–D + two wave-2 owners
  re-run on the branch build.
