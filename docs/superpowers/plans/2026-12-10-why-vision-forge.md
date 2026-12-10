# "Why Vision Forge?" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the home page's "Do it yourself, or us?" section into "Why Vision Forge?" (six reasons, six questions), link it from each door page's DIY box, and name Xiaohongshu on the AI ads page.

**Architecture:** Static HTML edits on the `why-us` branch (cut from `front-door`), styled with the existing Viewfinder components; one new test file pins the copy, order and links.

**Tech Stack:** HTML + Tailwind design-system classes, `node:test` with node-html-parser, `npm test` (unit → build → check).

**Spec:** `docs/superpowers/specs/2026-12-10-why-vision-forge-design.md` (all copy is exact there; copy it verbatim).

## Global Constraints

- Every claim must already be true on the site; name no other company; no "best", "No. 1", "guaranteed", promised sales, reach or rankings.
- Founder line exactly: "Led by a PhD candidate at Monash and Carnegie Mellon's AirLab."
- Home `<main>` stays ≤ 800 visible words (`home: short`) and keeps "A lot of this you can now do yourself" (`home: DIY note`).
- Door-page DIY boxes keep exactly their three h3s (`diy box` test).
- Viewfinder rules: shared components only, no per-page `<style>`, ember never as text on paper, motion only via `data-reveal`.
- Never `--no-verify`; never print `.forbidden-terms`; stage files by name; commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; run tests with `nice -n 15`.

## Review Focus

1. 320 px phone: the six cards, the question list and "Xiaohongshu (小红书)" wrap with no sideways scroll (checked in the browser pane).
2. A link in `#why` whose anchor no longer exists after a later edit → the link test fails, not the visitor.
3. Heading order: h2 "Why Vision Forge?" then h3s only (reasons and the questions heading); no skipped level.
4. Link names on the home page stay distinct for different targets (no second "See the demos" to another place).
5. Without JavaScript every `data-reveal` element is visible (the `.js` class gates hiding; nothing new may hide without it).

---

### Task 1: Home section "Why Vision Forge?"

**Files:**
- Modify: `index.html` (the `DO IT YOURSELF, OR US? + HOW WE WORK` section, ~lines 274–295)
- Modify: `site.config.mjs` (`overclaims`: add `'index.html'`)
- Test: `scripts/lib/why-us.test.mjs` (new)

**Interfaces:**
- Produces: `index.html#why` (the anchor Task 2 links to).

- [ ] **Step 1: Write the failing tests** in `scripts/lib/why-us.test.mjs` (same `read`/`page`/`squash`/`text` helpers as `front-door.test.mjs`):
  - `home why: heading, six reasons in order` — `section#why` exists; `text(h2) === 'Why Vision Forge?'`; its h3s are exactly `['Try it before you pay', 'Get found on Google and Xiaohongshu', 'Stand out with ads and 3D', 'Visitors become customers', "Fixed price, and it's yours", 'Real AI skills behind it', 'Questions to ask anyone you hire, including us']`.
  - `home why: six questions in order, honest reviews answer` — `#why dl dt` texts equal the six spec questions in order; the `dd` after "Do you buy or write reviews?" starts with `Never.`; `#why` text includes `Led by a PhD candidate at Monash and Carnegie Mellon's AirLab.` and `Xiaohongshu (小红书)`.
  - `home why: every link lands` — for each `#why a[href]`: the target file exists in the repo (`demos/growth/` → `demos/growth/index.html`) and is covered by `site.publish`; a `#fragment` matches an element id in the target; the set of hrefs equals `['small-business.html#demos', 'small-business.html#packages', 'ai-ads.html', 'demos/growth/', 'about.html']`.
  - `home why: no overclaims` — `site.overclaims['index.html']` deep-equals `['guaranteed', 'best in malaysia', 'number one', 'no. 1', 'cheapest', 'top-rated', '5-star']` and none appears (case-insensitive) in the home `<main>` text.

- [ ] **Step 2: Run to see them fail**
  Run: `nice -n 15 node --test scripts/lib/why-us.test.mjs`
  Expected: 4 failing (no `#why`, no overclaims entry).

- [ ] **Step 3: Replace the section in `index.html`** with `<section id="why" class="surface-ink">` carrying the spec copy: index label `02 / Why us`, the h2, the intro, the six reasons as `<li>` cards in a `hairline-grid` (`sm:grid-cols-2 xl:grid-cols-3`, each `<h3 class="headline text-xl">`, a `secondary` line, then the link if any), then `<h3 class="mono-label secondary">` for the questions and a `<dl>` of six `dt`/`dd` pairs. Keep `data-reveal` on the same kinds of blocks as today. Add the `index.html` overclaims entry in `site.config.mjs` with a one-line comment ("The home page never promises results or ranks itself above others.").

- [ ] **Step 4: Run the focused tests**
  Run: `nice -n 15 node --test scripts/lib/why-us.test.mjs scripts/lib/front-door.test.mjs`
  Expected: all pass (including `home: short` and `home: DIY note`).

- [ ] **Step 5: Commit**
  `git add index.html site.config.mjs scripts/lib/why-us.test.mjs` then commit "Home: Why Vision Forge? with six reasons and six questions".

### Task 2: Door-page links and Xiaohongshu on the ads page

**Files:**
- Modify: `small-business.html`, `clinics.html`, `sellers.html`, `factories.html` (end of each `[data-diy]` box)
- Modify: `ai-ads.html` (~line 129, the "cuts for phones and mall screens" line)
- Test: `scripts/lib/why-us.test.mjs`

**Interfaces:**
- Consumes: `index.html#why` from Task 1.

- [ ] **Step 1: Write the failing tests**
  - `door pages: DIY box links to the why section` — for each of the four pages, `[data-diy] a[href="index.html#why"]` has length 1 and text `Why Vision Forge? →`.
  - `ai-ads: phone cuts name Xiaohongshu` — `ai-ads.html` body text includes `cuts for phones (TikTok, Instagram and Xiaohongshu) and mall screens`.

- [ ] **Step 2: Run to see them fail**
  Run: `nice -n 15 node --test scripts/lib/why-us.test.mjs`
  Expected: the 2 new tests fail.

- [ ] **Step 3: Add the link** as the last child of each DIY box, styled like the site's existing underlined text links on that surface; **change the ads line** to the spec wording.

- [ ] **Step 4: Run the full suite**
  Run: `nice -n 15 npm test`
  Expected: all unit tests pass, build succeeds, check reports 0 errors.

- [ ] **Step 5: Commit**
  `git add small-business.html clinics.html sellers.html factories.html ai-ads.html scripts/lib/why-us.test.mjs` then commit "Door pages link to Why Vision Forge?; ads phone cuts name Xiaohongshu".
