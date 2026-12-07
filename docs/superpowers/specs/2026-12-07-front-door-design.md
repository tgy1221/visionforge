# Front door: one page per kind of customer — design (2026-12-07)

Size: a project (new home page, four new pages, nav on every main page). Approach A picked by the owner on
2026-12-07 ("front door is fine"). He asked not to be prompted overnight, so calls marked "(call)" are the
builder's; he checks them before go-live. Nothing goes live without his "go live".

## Why
Twenty simulated visitors (shop, café, clinic, workshop, tuition, home-baker, online-seller, mall, brand, property,
furniture, sports, robotics and factory buyers, plus partners and competitors) read the live site. Every one scored it
2–6 out of 10, and the same reasons came back:
1. The home page reads as a research and factory firm. A shop owner scrolls 12–25 phone screens to reach anything
   for them; a factory manager finds his offer under café prices; an online seller sees no ads near the top.
2. Each visitor, offered a "Who are you?" choice, picked a different door and described a different page.
3. "Why pay you when I can ask an AI to build it?" is unanswered, and the site even names the AI tools it uses.
   Honest research on do-it-yourself AI found the strongest answer is to say the tools are real, name what owners
   can do themselves, and sell what usually stops them: set-up in their name, the parts working together, someone
   accountable for data and security, local language, checked AI video, and looking after it.

The home page today: ~2,800 words, 10 sections; "Services" alone ~1,000 words and repeats all 8 small-business
packages that small-business.html already lists.

## Approaches
- **A. "Who are you?" front door (picked).** A short home page with four doors; one page per kind of customer that
  leads with their offer, demo, price and a "Do it yourself, or us?" box; research moves to an About page.
- B. Two doors (small business vs factories). Smaller, but clinics and online sellers still scroll past café offers.
- C. Trim the home page in place with jump links. Smallest, but the page still talks to everyone at once.

## Goals
- A first-time visitor knows within one phone screen whether this is for them, and which door is theirs.
- Each door's page shows that customer's 1–3 offers first, with a fitting demo, the price, an honest "Do it
  yourself, or us?" box, and a way to get in touch.
- Nothing true is lost: every package, price, demo link, FAQ answer and research item still lives on some page.

## Non-goals
- Prices, packages and demos stay as they are (except the clinic demo fix below).
- No WhatsApp number, phone, founder photo or name added (owner's decision pending); no Malay or 中文 site (later).
- No new demos (tuition, skin clinic, furniture, condo, badminton were asked for; listed for later).
- Lead emails, contracts, SSM: outside this repo.

## Anti-goals
- A home page that is still long, or that hides prices behind "contact us".
- A "Do it yourself, or us?" box that sneers at AI tools or overclaims ("you can't do it without us").
- Any claim the site can't back (no invented clients, numbers, baselines or partners).

## What changes

### 1. Home page (index.html): the front door
Order, top to bottom; at most ~700 visible words (test-enforced):
1. **Hero.** H1 "AI and web tools for your business, set up and looked after." Sub-line: "Websites, WhatsApp
   assistants, AI video ads and factory vision, for businesses in Malaysia. Fixed prices." (call: wording)
2. **"Who are you?" doors**, four large cards (two by two on desktop, stacked on phones), each with a title, one
   line, a "from" price and the whole card as one link:
   - **Shop, café or service** → small-business.html: "Get found on Google, take orders and bookings on WhatsApp."
     From RM 600.
   - **Clinic** → clinics.html: "Answer every booking message, even at lunch. Never diagnoses." From RM 600.
   - **Online seller or brand** → sellers.html: "Ads that show your real product, in BM, English and 中文." From
     RM 1,500.
   - **Factory or engineering team** → factories.html: "Fewer AOI false calls. Start with a fixed-price audit."
     From RM 8,000.
3. **"Something else?"** one row of links: AI video ads (ai-ads.html) · Interactive 3D (interactive-3d.html) ·
   3D & 4D capture (3d-4d.html) · Physical AI data (physical-ai.html) · About us and our research (about.html) ·
   Blog.
4. **Free listing check:** the existing "Not sure? Email us your shop's name…" line and its button.
5. **"Do it yourself, or us?"** (short): "A lot of this you can now do yourself with AI tools, and each page says
   which parts. We do the parts that usually stop people: set-up in your name, the pieces working together, and
   looking after it when things change."
6. **How we work** (one line of four facts): fixed price · half to start, half when it's live · you get the code ·
   30 days of support, then an optional care plan.
7. **Short FAQ** (visible + JSON-LD FAQPage): "Are you registered with SSM?" (current answer, unchanged), "Who
   owns what you make?" (current ownership answer), "How do I pay?" (current small-business answer), "Where are you
   based?" (current "work with clients outside Malaysia" answer, shortened). The other home FAQ answers move (see 6).
8. **Contact** section as today (cal.com calendar + email), so the privacy notice stays true.
Removed from the home page: credentials strip, "three classes of problems", research projects, the three service
lines with all package cards, the process, "what you get". They move (below), nothing is deleted.

### 2. small-business.html: the "Shop, café or service" page
Keeps all packages, the care plan, demos, money FAQ and contact (it stays the full small-business price list,
which partners and comparison shoppers want). Changes:
- Hero speaks to shops, cafés, workshops, tuition centres and home sellers (call: wording), still leading to the RM
  600 starter strip.
- Adds the **"Do it yourself, or us?"** box (copy in 7) after the packages.
- Adds a short line under the hero: "Running a clinic? See the clinic page." linking clinics.html.
- FAQ "Why is this priced lower…": drop the tool names "(Claude Code, v0, Cursor)" and "3–5×"; new second reason:
  "Second, we build with AI tools, and a person designs, checks and tests everything before you see it."

### 3. clinics.html (new): "Clinic"
For dental, medical, aesthetic and physio clinics. Order:
1. Hero: "Never miss a booking message, even at lunch." Sub-line on the WhatsApp assistant + website.
2. Featured packages (identical names, prices, bullets and delivery to small-business): WhatsApp AI Assistant
   (RM 4,000), Business Website (RM 3,000), AI Chatbot Widget (RM 2,500), Google Listing Starter (RM 600); link to
   the full price list and the care plan (RM 300 a month for a WhatsApp assistant).
3. **What it does and doesn't do:** answers hours, services and location; books, moves and cancels visits; hands
   anything medical to your staff; never diagnoses, never quotes treatment prices as a promotion, never promises
   results. Messages go only to patients who said yes, and each tells them how to stop.
4. **Rules we follow:** ads for medical clinics need Medicine Advertisements Board approval (we help you apply);
   dental clinics follow the Malaysian Dental Council's advertising rules; patient chats need consent and are kept
   only as long as you need them; we work as your data processor under a written agreement; link to privacy.html.
5. Demos: the clinic website demo and the WhatsApp demo (clinic tab).
6. **"Do it yourself, or us?"** box (clinic copy).
7. Clinic FAQ (3–4, from existing answers: payment, WhatsApp fees, rules) and contact (email + mailto pattern).

### 4. sellers.html (new): "Online seller or brand"
For TikTok Shop / Shopee / Instagram sellers, brands, malls. Order:
1. Hero: "Ads that show your real product." Sub-line: festive and product ads in BM, English and 中文, plus your
   own shop and WhatsApp orders.
2. Featured AI ads packages (identical names and prices to ai-ads.html: Single ad, Festive ad, Brand character,
   Monthly series) with a link to ai-ads.html for all ads packages, then E-commerce Site (RM 5,500) and WhatsApp AI
   Assistant (RM 4,000) from small-business.
3. **How we keep your product right:** your real product, label and logo are put into the frame, not drawn by AI;
   the same character in every ad; every frame checked; you approve every version before anything is posted;
   sizes for TikTok, Reels, Shopee and screens. (All already promised on ai-ads.html; reuse its wording.)
4. Demos: the ads demo, the online shop demo, the loyalty app demo.
5. **"Do it yourself, or us?"** box (seller copy).
6. Contact.

### 5. factories.html (new): "Factory or engineering team"
Order:
1. Hero: "Fewer AOI false calls, measured on your own data." Sub-line: start with a fixed-price audit.
2. **How a pilot runs:** (1) data audit and baseline on your images; (2) acceptance test written and agreed before
   work starts; (3) the model runs beside your existing AOI (shadow run) before anything changes on the line; (4)
   handover your team can maintain.
3. **Data and security:** we sign your NDA before seeing any image (existing FAQ answer); images stay where you
   agree; no image is used for anything else. (call: no on-premises promise until the owner confirms)
4. The Tier 2 packages moved from the home page: Vision System Audit, Defect Classification Improvement, Custom
   Vision Pipeline, Research Prototype (names and prices unchanged). 3D Property Capture and Sports Motion Analytics
   do NOT move here: 3d-4d.html already lists them (its per-space pricing is the one to keep).
5. The AOI case study (founder's earlier work, wording as on today's home page) and links to the inspection demo
   and the AOI methodology blog post. Numbers stay as they are; the page states the pilot target is agreed on the
   client's data, not promised in advance.
6. **"Do it yourself, or us?"** box (factory copy).
7. Factory FAQ (moved home answers: NDA, "What if you can't deliver on the promised metric?", "How small is too small
   for Tier 2 work?") and contact. Links to physical-ai.html and 3d-4d.html for robotics and 3D teams.

### 6. about.html (new): "About us and our research"
Everything research and credentials moved from the home page: credentials strip, the three problem classes, the
research and industry projects (AOI, MoBa-GS, FLAG-4D with its 3D viewer, pixels → physics), the process, "What
you get that other agencies cannot offer", and the "Why is this priced lower" answer (with the tool names dropped as
in 2). The FLAG-4D viewer moves here, so the privacy notice's jsDelivr line changes from "our home page" to "our
About page" (EN and BM together).

### 7. "Do it yourself, or us?" box
Same component on all four door pages: three short columns (stacked on phones), headings "You can do this
yourself", "Where it usually stops", "What we do". Copy (call: wording; keep the meaning):
- **Shop, café or service.** Yourself: fix your Google listing in Google Business Profile; set a greeting, away
  message and quick replies in WhatsApp Business; make a simple one-page site with a free builder. "If that's all
  you need, do it; it costs nothing." Stops: getting the listing verified; a bot that takes real orders and bookings
  on your own number; prices and stock kept right; Malay, English and 中文 that sound local; fixing it when WhatsApp
  or Google change. We do: set it up in your name, connect the parts, test it with you, and look after it.
- **Clinic.** Yourself: an away message and quick replies; your Google listing. Stops: booking into your real
  diary; a bot that never diagnoses or promotes prices; patient consent and where chats are kept; handing over to
  your staff. We do: scripted replies checked against the rules, a hand-over to staff, written data terms, help with
  advertising approval.
- **Online seller or brand.** Yourself: yes, you can build a shop page and a basic bot with AI builders; many
  sellers should. Stops: ads where your real product, fabric, label and logo look right; one character across every
  ad; BM and 中文 voice-overs that sound local; the shop, marketplace and WhatsApp working together. We do: put your
  real product in, check every frame, deliver in three languages; you approve before anything is posted.
- **Factory.** Yourself: your engineers can train a baseline false-call classifier with today's AI tools; for some
  lines that is enough. Stops: a held-out test everyone trusts; label noise; drift between product lines; a shadow
  run beside the existing AOI; a handover IT can maintain. We do: a fixed-price audit first, the acceptance test
  written before work starts, your NDA before any image.

### 8. Navigation (every main page, blog and 404 links)
Top-level links at most six: Shops & services · Clinics · Sellers & brands · Factories · About · Blog, plus the
"Book a call" button; the phone menu lists those plus AI ads, Interactive 3D, 3D & 4D, Physical AI and Privacy.
Labels may shorten (call); must fit at 1024 px with room to spare.

### 9. Small fixes found by the visitors (same branch)
- Clinic demo (demos/clinic): remove the treatment prices ("From RM 120" etc.) and the price chip; keep the service
  names and descriptions. (A dentist read them as price advertising.)
- Remove the tool names "Claude Code, v0, Cursor" and "3–5×" everywhere (home JSON-LD included).

## Must still hold
- `npm test` green, `npm run check` 0 errors; every page in `publish`, `sitemap` and footers (Privacy link).
- Site checks move with the content: Tier 1 cards on any page must match small-business.html's names and prices
  (subset allowed); AI ads cards on any page must match ai-ads.html; the SSM FAQ checks cover index.html and
  small-business.html as today. A test that pinned home-page content now pins it where the content moved; no
  assertion is dropped without moving it.
- Fonts, colours, tokens, no `uppercase`, ember never as text on paper; layout fits at 320, 375, 1024, 1280, 1440 px.
- Email only; no phone numbers or WhatsApp links. No company, client, person or private project named.
- Privacy notice true for what each page loads (cal.com stays on the home page; FLAG-4D viewer on About).

## Left to the builder
Exact layout of the doors and the box (reuse existing components: `surface-paper`, `viewfinder`, `readout`,
`btn`, Tier 1 card markup), short wording within the meaning above, the order of FAQ items, meta/og text for the new
pages, and how tests are split across files.

## For later (listed by visitors, not built now)
WhatsApp number and a face (owner); SSM number on site (owner); Malay and 中文 versions; demos for a tuition centre,
skin clinic, furniture with fabric, a real condo walk-through, badminton motion; partner/referral terms; POS
integration statement; campaign-scale ad pricing; a free sample ad or pilot (owner: costs credits).

## Builder check: calls made overnight (owner to check before go-live)
The owner asked not to be woken, so these are the builder's calls, marked for his review. None goes live without
his "go live".
1. **Clinic prices, both bots.** The clinic page promises the bot never quotes treatment prices as a promotion, so
   both clinic bots change: demos/clinic (cards, price chip and chat.js answers) and the clinic tab of demos/whatsapp
   (greeting, "Services & prices" button → "Services", facts panel, price answers). A price question gets: "Prices
   depend on what the dentist finds; they tell you the price before any treatment. Would you like to book a
   check-up?" The café and workshop tabs keep their prices. This overrides the "demos stay as they are" non-goal for
   the clinic only.
2. **Door prices are ranges, not "from".** The site promises "a real number, not a 'starting from'", and a test
   pins "no 'from RM'" on the home page; both stay. Each door shows the range of the packages featured on its page
   (shops RM 600–8,800; clinics RM 600–4,000; sellers RM 1,500–5,500; factories: "Audit RM 8k–18k", the audit card's
   price), and a test checks each door's range against its page's cards.
3. **Each page keeps its own bar button.** Email first stands: small-business, ai-ads, 3d-4d, interactive-3d keep
   "Email us" with their own subject; physical-ai keeps "Book a pilot call"; clinics, sellers, factories and about get
   "Email us" with their own subject; the home page and the blog keep "Book a call" (→ the home contact section).
   Only the links are unified.
4. **Nav links (all main pages and the blog):** Shops & services · Clinics · Sellers & brands · Factories · AI ads ·
   About in the bar (six), Blog added from 1280 px; the phone menu adds Interactive 3D, 3D & 4D, Physical AI and Blog.
   "AI ads" stays exactly once in the bar and once in the menu (an existing test). The current page gets
   aria-current. Page-local anchor links leave the bar.
5. **Links to removed home anchors** (#work, #services, #process, #faq in physical-ai, the blog and the inspection
   demo): repointed to the page the content moved to (about.html#work, the doors on index.html, about.html#process,
   factories.html for the inspection demo). #contact stays on the home page.
6. **AOI case:** in full on factories.html (with the "founder's earlier work" wording and the NDA answer, visible +
   JSON-LD); about.html shows a short card linking to it. The hero stats strip and intro paragraph go to about.html.
7. **Structured data follows its cards:** the Service JSON-LD for Tier 2 packages goes to factories.html, for Tier 1
   packages to small-business.html; the "3D Property Capture" node is dropped (3d-4d.html holds its prices). The
   home page keeps FAQPage (and Organization/Person if present).
8. **"3–5×" and the tool names** go from index, small-business and blog/ai-agency-2026.html.
9. **labelled entries** in site.config.mjs for about.html (research labels) and factories.html ("founder's earlier
   work"), so the honesty labels stay enforced where the content now lives.
10. **Home word budget:** visible text inside `<main>` (no scripts, styles or JSON-LD) at most 800 words; aim ~700.
11. **"Malaysia & USA"** leaves the home title and hero; the contact section's location line and footers stay as they
    are until the owner's visa check.
