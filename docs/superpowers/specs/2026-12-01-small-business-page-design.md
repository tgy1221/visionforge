# Small-business page and demos — design

Date: 2026-12-01 · Status: draft for approval · Phase 1A of "attract customers"

## Intent

Yuan wants the site to bring in customers, **small first, then big** (Yuan, 2026-12-01). Phase 1 targets
Malaysian small businesses buying the fixed-price Tier 1 builds (RM 1,500–7,000): cafés, clinics, shops,
tuition centres. Today the home page speaks to engineers first (4D research, inspection), there is no
proof of small-business work (Tier 1 is "first 3 clients only", so there are no client builds yet), and
the only ways in are a calendar, an email address and LinkedIn.

This phase gives those buyers a page written for them, proof of what they'd get, and an easy way to
email. Phase 1B (the lead pipeline and weekly automation) and Phase 2 (Penang semiconductor) follow as
separate designs.

## Decided by Yuan

- Order: small businesses first, big (industrial) later.
- **Email first. No phone number anywhere on the site** (no WhatsApp number either).
- No profile photos; papers mentioned only lightly (earlier decisions, still binding).

## Goals

- A page a café or clinic owner understands in 10 seconds: what they get, the fixed price, how fast,
  how to start.
- Proof: two demo builds a visitor can open and click through.
- Every call to action is an email to tguanyuan@gmail.com with the subject and a short outline already
  filled in, so a lead costs the visitor one tap and lands in Yuan's inbox easy to find.
- Home and blog point small-business visitors to the new page.

## Non-goals

- No phone/WhatsApp contact, no live chat, no form service, no CRM (Phase 1B decides tracking).
- No price or package changes: the page reuses the six Tier 1 packages exactly as on the home page.
- No Bahasa Malaysia version yet (English only for now).
- No live AI in the chatbot demo (a static site can't hold an API key safely).

## Anti-goals

- Demos that could pass for a real business (impersonation): every demo is plainly marked as made up.
- Prices on the new page drifting from the home page.
- Jargon-heavy copy (research, 4D, inspection) on the small-business page.
- Breaking any existing check: copy, legacy, a11y, labels, forbidden words.

## Approaches considered (enquiry route)

1. **Prefilled email links — chosen** (Yuan: "use email first"; my pick for how). Each package button opens
   an email to Yuan with subject `Website enquiry — <package>` and a body outline (business name, what you
   need, by when, budget). No accounts, works today, inbox-searchable by subject.
2. Form posting to a free form service: smoother on phones without a mail app, but needs Yuan to sign up
   and puts enquiries with a third party. Kept as a later option.
3. Google Form: off-brand and the most friction. Dropped.

## The page: `small-business.html`

URL `/visionforge/small-business.html`, in the sitemap (monthly, 0.9). Built on the existing Viewfinder
system (tokens, components, `site.js`, bar, footer); plain, friendly copy. No scene canvas (lighter page).

1. **Hero (ink):** mono kicker "For Malaysian businesses"; headline along the lines of "Your business
   online in days. Fixed prices."; one line on what's included; primary button **Email us about your
   project →** (mailto, general subject), secondary **See the demos**. A small readout: `From RM 1,500`,
   `Live in 5–21 days`, `You own the code`.
2. **Packages (paper):** the six Tier 1 packages with exactly the home page's names, prices, one-line
   descriptions, inclusions and delivery times, plus the "Introductory pricing · First 3 clients only" note.
   Each card ends with **Email about this →** (mailto, subject names the package).
3. **Demos (ink):** two cards, each opening a demo in a new tab, each tagged `Demo · made-up business`.
4. **How it works (paper):** four steps reusing the home process copy for Tier 1 (Discovery free · same
   week; Scope 2–5 days; Build Tier 1 5–21 days; Deliver 30-day support).
5. **Questions (ink):** the home FAQs that matter to a small business, answers verbatim (pricing, Sdn Bhd,
   code ownership).
6. **Start (paper):** a big **Email us** button, a short "what to include" list, the address written out
   (copyable), and a secondary "or book a 30-minute call" link to the existing cal.com page.

Bar links on this page: Packages, Demos, How it works, Questions, Book/Email CTA. Footer as elsewhere.

## Demos: `demos/`

Two standalone pages that look like **client sites, not Vision Forge** (their own fonts and colours), to
show range. Each carries a fixed banner: "Demo by Vision Forge — a made-up business, not a real one ·
Back to Vision Forge". Both are `noindex`, unlisted in the sitemap, and use fictional names checked
against an obvious real-business collision (generic invented names, Malaysian setting, no real addresses,
phone numbers shown as `—` or omitted).

1. **`demos/cafe/` — matches "Corporate Landing Page":** one page, mobile-first: hero, menu highlights,
   opening hours, location (area name only), "email to reserve" button that opens a mailto to an obviously
   fake `hello@example.com` address.
2. **`demos/clinic/` — matches "Business Website" + "AI Chatbot Widget":** a few sections (services,
   team without photos — initials or icons only, hours, contact) plus a chat widget answering a fixed set of
   questions from a script (opening hours, booking, prices), with a visible note "Demo chatbot — scripted
   answers". No network calls.

Demos may use their own `<style>` and fonts: they are client sites, so the legacy check skips `demos/`.

## Links in from the rest of the site

- Home: the Tier 1 header gets "See demos and how it works →" to the new page; the bar gets a link
  "Small business" (inline ≥1024px, in the menu below).
- Blog index and posts: the bar gets the same link.

## Checks to add

- `check.mjs`: the six Tier 1 package names and prices on `small-business.html` match the home page
  (catches drift).
- `check.mjs`: every page under `demos/` has `noindex` and the "made-up business" banner text
  (`site.labelled`), and is skipped by the legacy check.
- `check.mjs` (existing): links, anchors, a11y rules apply to the new page (it's in the sitemap).
- No page contains a phone number pattern (`tel:` links or `+60`/`01x-` style numbers) — enforces
  Yuan's "no phone number".

## Settled after the builder check (my calls, marked so Yuan can check them)

1. **FAQ answers:** the pricing, Sdn Bhd and code-ownership answers are copied verbatim from the home page,
   including their brief tool names and the one-line Tier 2 aside — they are accurate and already approved
   copy. No FAQ JSON-LD on the new page (the home page keeps its own).
2. **No-phone check:** scans visible text and `href`s only (not scripts, styles or JSON-LD), on every built
   page including demos. It fails on `tel:` or `wa.me` links and on Malaysian phone patterns
   (`+60`/`0` followed by `1x` and 7–8 more digits, with optional spaces or dashes). Prices, day ranges and
   the package name "WhatsApp AI Assistant" are fine.
3. **Demos:** `demos` is added to `publish`; the two pages are listed by exact path in `unlisted` and in
   `labelled` (text `made-up business`); `check.mjs` gains a `noindex` rule for `demos/` and skips the
   legacy check there entirely. Demos are fully standalone: their own `<style>` and Google Fonts, no
   `tailwind.css`, no `site.js`; links back use `../../`.
4. **Package copy:** duplicated HTML on the new page (no shared data refactor); the check compares the six
   package names and prices only. Descriptions, inclusions and delivery times are copied exactly when built.
5. **Email links:** ASCII subjects for mail-client safety, URL-encoded: `Enquiry: <package name>` per card,
   `Enquiry: new project` for the hero, bar and Start buttons. Body outline: business name / what you need /
   by when / rough budget.
6. **Bar button on the new page:** "Email us" (the general mailto). The call link is
   `https://cal.com/tgy1221/discovery`, already used on the physical-AI page.
7. **"Small business" link:** in the bar on every page (home, physical AI, blog, new page with
   `aria-current`), plus the home Tier 1 header link. Footers unchanged.
8. **Share image:** reuses `assets/og.png`; page-specific title and description.

## Left to the builder

Exact copy wording (plain English, short sentences; reuse existing copy where it exists), demo business
names and colours, section spacing, the chatbot script's questions (5–8), the mailto body wording.

## Then

- **Phase 1B — pipeline:** private lead tracker (outside the public repo), visitor counting (needs Yuan
  to sign up for a free analytics account), and a weekly brief: local businesses that look like a fit,
  each with a drafted email; Yuan sends. Separate design.
- **Phase 2 — big:** Penang semiconductor / manufacturing via LinkedIn and technical case studies.
