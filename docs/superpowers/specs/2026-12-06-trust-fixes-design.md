# Trust fixes — design (2026-12-06)

Size: a small change (copy, one new page, two new offers). Approved by the owner on 2026-12-06 ("Yes, start fixes").
Calls marked "(call)" are the builder's; the owner checks them before go-live.

## Why
A feasibility review (shop owner, large-company buyer, business analyst and a government practitioner, each reading
the site) agreed the work and demos are strong, but a buyer can't trust the business yet: no registration number or
privacy notice, ownership wording that promises more than the law gives, a case study whose source is unclear, no
small first purchase, and no paid care after the 30-day support. These fixes make every claim on the site true and
give shops a small way in. Nothing here changes the demos.

## Approaches
- **A. Fix in place on today's pages (picked).** Correct the claims, add a privacy page, add a small starter and a
  care plan. Smallest change that makes the site honest and easier to buy from.
- B. Rebuild the small-business page around three shop types (café, clinic, workshop) with BM and 中文. Bigger;
  the owner has not decided which offers to park. Later.
- C. Wait until the registration number and own domain exist and do everything at once. Leaves wrong claims live
  meanwhile.

## What changes
1. **Registration, stated truthfully.** `site.config.mjs` gets `business: { name: 'Vision Forge', ssm: null }`.
   While `ssm` is null, no page may say the business is registered or "operating as a sole proprietorship"; the FAQ
   answer becomes: "Not yet. We register Vision Forge with SSM (the Companies Commission of Malaysia) before we
   take any payment, and the registration number will be shown at the bottom of every page and on every invoice.
   A Sdn Bhd comes before larger company projects." When `ssm` is set, every main page footer, the privacy page and
   the FAQ must show "Vision Forge (SSM <number>)". A test enforces both states.
2. **Ownership wording.**
   - "You own the code" (hero line, readout, step 04 on small-business; step 04 on home) → "You get the code."
   - FAQ "Who owns the code we build?" answer → "When you've paid in full, we assign to you in writing all the rights
     we hold in what we made for you: code, designs, text, photos and video. Open-source parts keep their own
     licences. Parts made with AI tools may have weaker copyright protection, so for a logo or mascot we suggest
     registering a trade mark."
   - ai-ads.html: readout "You own the character" → "Character rights handed over"; card text "and you own it."
     → "and we hand over all the rights we hold in it." (The page's existing FAQ answer already says this.)
3. **AOI case study source.** The home page's AOI result is the founder's earlier industry work, not a Vision Forge
   client project (call; owner confirms before go-live). "Confidential Client" → "Founder's earlier work";
   "Engagement · Penang semiconductor company · Anonymised" → "Before Vision Forge · Penang semiconductor company ·
   Anonymised"; the hero stat line "+15% AOI accuracy gain on production line" → "+15% AOI accuracy gain on a
   production line (founder's earlier work)". Same correction anywhere else the site presents it as a client
   engagement (blog included). The company is never named.
4. **Privacy notice** `privacy.html`, English then Bahasa Malaysia (`lang="ms"` section), in the sitemap, linked as
   "Privacy" from every main page footer (index, small-business, ai-ads, 3d-4d, interactive-3d, physical-ai, blog;
   404 has no footer and gets a "Privacy" link beside its home link). Content, plain and short: who we are and how to reach us (the site's email); what we collect (what you
   email us, cal.com booking details); what we don't (no analytics or tracking cookies today; the demos keep what
   you type in your own browser and send nothing); services that see your data and where (Google for email and
   fonts, cal.com, GitHub Pages hosting logs, jsDelivr for 3D demos; servers outside Malaysia); why we use it (to
   answer you, quote and deliver work); how long (enquiries 2 years; client records 7 years for tax); your rights
   (access, correct, withdraw consent, stop marketing) and how to use them; client projects (we handle your
   customers' data only as your processor, under a written agreement); last updated date. The BM text needs a
   native speaker's read before go-live (call).
5. **Google Listing Starter, RM 600** (call), a new Tier 1 package on both pages (identical, per the site check),
   shown first as a full-width "Start here" strip (mirrors the Growth Kit strip at the end). Bullets: your Google
   Maps listing fixed and filled in (hours, categories, menu or services, a description in BM, English and 中文);
   up to 15 of your own phone photos picked, cropped and brightened; a review QR card to print (table card and
   sticker files); a review-request message for WhatsApp, sent to every customer with no reward attached.
   "3–5 days delivery". Note line: "You verify the listing with Google yourself; we guide you." Plus one line under
   it: "Not sure? Email us your shop's name and we'll reply with 3 free fixes for your listing." with an email
   button (the site's mailto pattern). Price list row "Google Listing Starter RM 600". Every price range that starts
   at RM 1,500 for Tier 1 (small-business readout and meta, home Tier 1 lines) starts at RM 600.
6. **Care plan** (call): a block on small-business after the packages, with its own two prices (the hero price
   list keeps listing only the packages).
   - Website or landing page: RM 150 a month. With a WhatsApp assistant, chatbot, shop or app: RM 300 a month.
   - Includes: we fix what breaks, also when WhatsApp, Meta or browsers change; small edits up to 1 hour a month;
     a weekly check that it works; a reply within 1 working day; cancel any month.
   - Not included: new features (priced before we start); fees you pay directly.
   - Home page Tier 1 section gets one line: "After the 30-day support: care plan, RM 150 or RM 300 a month."
7. **Money and rules FAQ** on small-business:
   - "How do I pay?" → "Half to start, half when it goes live, by bank transfer against our invoice. You pay nothing
     before you've agreed the written scope."
   - "What else will I pay for?" → things in your own name, paid by you: domain (about RM 50–100 a year), WhatsApp
     message fees (Meta charges per message; in December 2026 a marketing message costs about RM 0.35, and we
     estimate your monthly cost before we start), ad budget, app store and payment-gateway fees. "We set them up in
     your name, so the accounts are yours."
   - "Do you follow the rules for clinics and WhatsApp?" → messages go only to customers who said yes, and each one
     tells them how to stop; clinic bots never diagnose and hand over to your staff; ads for medical clinics need
     approval from the Medicine Advertisements Board, which we help you apply for; we never tie rewards to reviews.

## Must still hold
- `npm test` green, check 0 errors; Tier 1 cards identical on both pages; copy-diff shows only the intended removals.
- Layout fits at 320, 375, 1024, 1280, 1440 px (the new strip, readouts and price list included).
- Fonts, colours and tokens as today (ember never as text on paper). No phone numbers or WhatsApp links.
- No company, client, person or private project named; demos untouched.

## Non-goals
Own domain and business email (owner buys the domain first), a WhatsApp number or founder photo (owner's decision
pending), rebuilding the page by shop type, Sdn Bhd, contracts (kept outside this repo).
