# Trust Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every claim on the site true (registration, ownership, case-study source), add a bilingual privacy
notice, and add a small starter package and a monthly care plan.

**Architecture:** Static pages edited in place. Business details live in `site.config.mjs` (`site.business`), and a
new test checks the pages against it. The privacy notice is a new published page. The starter is a new Tier 1
package (`article[data-tier1]`) on both index.html and small-business.html, which the site check keeps identical.

**Tech Stack:** Plain HTML, Tailwind 3.4.17 (`src/tailwind.css`), `node:test`, `scripts/check.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-06-trust-fixes-design.md` (exact copy lives there; use it verbatim).

## Global Constraints
- Copy exactly as the spec gives it; plain, short English. No company, client, person or private project named.
- Email only: no phone numbers, `tel:`, `wa.me` or `api.whatsapp.com` links. Mailto links follow the site's
  existing pattern (subject + body, `%0D%0A` line breaks).
- Type and colour as today: Space Grotesk headings, Inter text, no `uppercase` class; ember never as text on paper.
- `demos/*` untouched. Layout fits at 320, 375, 1024, 1280 and 1440 px.
- `npm test` green and check 0 errors after every task; `node scripts/copy-diff.mjs <page>` shows only the intended
  removals.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`; never
  commit the untracked root `AGENTS.md` / `CLAUDE.md`.

## Review Focus
1. A page still saying "operating as a sole proprietorship", "registered" or "Confidential Client" for the AOI work
   while `site.business.ssm` is null (Task 1 test).
2. Setting `site.business.ssm` later: the test must name every place still missing "Vision Forge (SSM <number>)"
   (Task 1 test, set-state case).
3. The new full-width starter strip and its email button at 320 px, and the readouts with "RM 600–8,800" on one
   line at 375 px (controller browser check).
4. The privacy page reachable from every main page footer and from 404, in the sitemap, and its BM section marked
   `lang="ms"` (Task 2 test).
5. Tier 1 names and prices identical on both pages with 8 packages, the hero price list matching them, and no care
   plan row in the hero price list (Task 3 test).

---

### Task 1: True claims: registration, ownership, case-study source, money and rules FAQ

**Files:**
- Modify: `site.config.mjs` (add `business: { name: 'Vision Forge', ssm: null }` to `site`), `small-business.html`,
  `index.html`, `ai-ads.html`, any `blog/*.html` that presents the AOI result as a client engagement
- Create: `scripts/lib/business-claims.mjs` (pure helpers), `scripts/lib/business-claims.test.mjs`

**Interfaces:**
- Produces: `registrationProblems(pages: Map<string, string>, business: { name: string, ssm: string|null }) → string[]`
  in `scripts/lib/business-claims.mjs`. With `ssm` null: one message per page that says "operating as a sole
  proprietorship", "registered with SSM", "SSM no", or "Confidential Client". With `ssm` set: one message per main
  page (the `site.sitemap` pages except blog posts may be passed in by the caller) whose footer lacks
  `Vision Forge (SSM <ssm>)`, plus `privacy.html` and `small-business.html` if their text lacks it. Task 2 reuses it.
  Wire it into `scripts/check.mjs` as errors.

- [ ] **Step 1: Write the failing tests** in `scripts/lib/business-claims.test.mjs`:
  - `no registration claim while ssm is null`: `registrationProblems(new Map([['a.html', '<p>Currently operating as
    a sole proprietorship</p>']]), { name: 'Vision Forge', ssm: null })` has length 1; a clean page gives `[]`.
  - `ssm set: every footer must show it`: a page with `<footer>© 2026 Vision Forge</footer>` and `ssm: '202603123456
    (TEST-X)'` gives a message naming that page; a footer containing `Vision Forge (SSM 202603123456 (TEST-X))` gives none.
  - `the live pages pass today`: reading `index.html`, `small-business.html`, `ai-ads.html` and `blog/*.html` from
    disk with `site.business` gives `[]`.
  - `ownership wording`: small-business.html and index.html no longer contain "You own the code"; small-business has
    "You get the code." and the new FAQ answer from the spec; ai-ads.html has "Character rights handed over" and
    "we hand over all the rights we hold in it."
  - `case study source`: index.html contains "Founder's earlier work", "Before Vision Forge" and "(founder's earlier
    work)", and no longer "Confidential Client" or "Engagement · Penang".
  - `money and rules FAQ`: small-business.html has the three questions "How do I pay?", "What else will I pay
    for?", "Do you follow the rules for clinics and WhatsApp?" with the spec's answers (assert on "Half to start",
    "about RM 0.35", "Medicine Advertisements Board", "never tie rewards to reviews").
- [ ] **Step 2:** `node --test scripts/lib/business-claims.test.mjs` → FAIL.
- [ ] **Step 3:** Implement the helper, wire it into the check, and make the copy changes in spec items 1, 2, 3 and 7.
  The registration FAQ keeps its question but asks "Are you registered with SSM?" if the old question no longer fits
  the answer (call recorded in your report).
- [ ] **Step 4:** `npm test` → all pass, check 0 errors; `node scripts/copy-diff.mjs` for index, small-business and
  ai-ads → only the intended removals.
- [ ] **Step 5:** Commit "Truthful claims: registration, ownership wording, case-study source, payment FAQ".

### Task 2: Privacy notice in English and Bahasa Malaysia

**Files:**
- Create: `privacy.html`, `scripts/lib/privacy.test.mjs`
- Modify: `site.config.mjs` (`publish`, `sitemap` with `['privacy.html', 'yearly', '0.3']`), the footer of
  `index.html`, `small-business.html`, `ai-ads.html`, `3d-4d.html`, `interactive-3d.html`, `physical-ai.html`,
  `blog/*.html`, and the links on `404.html`

**Interfaces:**
- Consumes: Task 1 `registrationProblems` (the check passes `privacy.html` to it).

- [ ] **Step 1: Write the failing tests** in `scripts/lib/privacy.test.mjs`:
  - `privacy page has both languages`: privacy.html has `<html lang="en">`, a section with `lang="ms"`, an `h1`,
    the site's email as a mailto, the words "no analytics", "cal.com", "GitHub Pages", "outside Malaysia",
    "2 years", "7 years", and a "Last updated" date; the BM section has "Notis Privasi" and "di luar Malaysia".
  - `every main page links to it`: each page listed in the Files above has an `<a href="privacy.html">` (blog posts:
    `../privacy.html`) with the visible text "Privacy".
  - `it is published and in the sitemap`: `site.publish` includes `privacy.html` and `site.sitemap` lists it.
- [ ] **Step 2:** `node --test scripts/lib/privacy.test.mjs` → FAIL.
- [ ] **Step 3:** Build the page from the spec's item 4 content, in the site's layout (same head pattern, fonts link,
  canonical/og tags the check requires, banner-free; footer like the other pages). Plain short sentences; headings
  per topic; the BM section mirrors the English one.
- [ ] **Step 4:** `npm test` → all pass, check 0 errors.
- [ ] **Step 5:** Commit "Privacy notice in English and Bahasa Malaysia, linked from every page".

### Task 3: Google Listing Starter and the care plan

**Files:**
- Modify: `index.html`, `small-business.html`, `scripts/lib/small-business.test.mjs` (7 → 8 packages), any test
  that pins the "RM 1,500–8,800" range
- Test: add to `scripts/lib/small-business.test.mjs`

**Interfaces:**
- Consumes: the Tier 1 card markup and the Growth Kit strip (`sm:col-span-2 lg:col-span-3`) as the pattern for the
  full-width "Start here" strip; `tierOnePackages` from `scripts/lib/contact-rules.mjs`.

- [ ] **Step 1: Write the failing tests** in `scripts/lib/small-business.test.mjs`:
  - `eight packages, same as the home page, starter first`: `tierOnePackages(page)` has length 8, equals home's, and
    its first entry is `{ name: 'Google Listing Starter', price: 'RM 600' }`.
  - `price range starts at RM 600`: the `[data-price-range]` readout is "RM 600–8,800"; the meta description and
    og:description say "RM 600 to RM 8,800"; no page text still says "RM 1,500–8,800" or "RM 1,500 to RM 8,800".
  - `free listing check`: the starter strip has "3 free fixes" and a mailto whose subject names the free check.
  - `care plan`: small-business.html has a "Care plan" block with "RM 150" and "RM 300", "a month", "1 working day",
    "cancel any month"; the hero price list (`[data-price-list]`) has no "Care plan" row; index.html has "After the
    30-day support: care plan, RM 150 or RM 300 a month."
- [ ] **Step 2:** `node --test scripts/lib/small-business.test.mjs` → FAIL.
- [ ] **Step 3:** Implement spec items 5 and 6: the starter as the first `article[data-tier1]` on both pages as a
  full-width strip (identical name, price, bullets and delivery on both; the Email button only on small-business,
  as for the other cards), a hero price-list row on small-business, the ranges, and the care plan block and home line.
- [ ] **Step 4:** `npm test` → all pass, check 0 errors; copy-diff on both pages → only the intended removals.
- [ ] **Step 5:** Commit "Google Listing Starter RM 600 and a monthly care plan".
