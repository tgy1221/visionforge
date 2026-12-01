# Small-Business Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `small-business.html` (six Tier 1 packages, email-only enquiries) and two labelled demo sites, with checks that keep prices in sync, demos honest and phone numbers off the site.

**Architecture:** Pure helpers in `scripts/lib/contact-rules.mjs` (tested) feed new rules in `scripts/check.mjs`. The new page uses the existing Viewfinder components; the demos are standalone client-style pages under `demos/` with their own styles. The clinic demo's scripted chatbot lives in a tested module.

**Tech Stack:** Static HTML, Tailwind 3.4.17 (site pages only), vanilla ES modules, node:test, node-html-parser.

**Spec:** `docs/superpowers/specs/2026-12-01-small-business-page-design.md`

## Global Constraints

- Branch `small-business-page`; nothing reaches `main` (which deploys) without Yuan's go-ahead.
- `npm test` passes at the end of every task.
- Email only: recipient `tguanyuan@gmail.com`; no `tel:`/`wa.me` links, no phone numbers anywhere.
- Mailto subjects are ASCII and URL-encoded: `Enquiry: <package name>` on package cards, `Enquiry: new project` elsewhere. Body outline: `Business name:`, `What you need:`, `By when:`, `Rough budget:`.
- Tier 1 names, prices, descriptions, inclusions and delivery times are copied exactly from `index.html`.
- No profile photos; papers at most a passing mention; no research jargon on the small-business page.
- Demos: fictional names, `noindex`, banner text containing `made-up business`, no real addresses or numbers, no network calls.
- Copy in normal case (uppercase via CSS); ember never as text on paper; compiled `tailwind.css` last in `<head>` on site pages.

## Review Focus

1. **Visitor with no mail app** (mailto does nothing) → the address is written out on the page, selectable → Task 2 test asserts the visible text contains `tguanyuan@gmail.com`.
2. **Broken mailto encoding** (a subject cut at `&`, wrong recipient) → Task 2 test decodes every mailto on the page.
3. **Prices drifting between pages** → Task 1 rule + test.
4. **A demo taken for a real business** → Task 1 rule (noindex + banner) + Task 3 banner.
5. **Phones at 390px** (long package names, wide headlines) → Task 4 browser check `scrollWidth <= innerWidth` on the new page and both demos.

---

### Task 1: Contact rules and checks

**Files:**
- Create: `scripts/lib/contact-rules.mjs`, `scripts/lib/contact-rules.test.mjs`
- Modify: `scripts/check.mjs`, `site.config.mjs`, `index.html` (add `data-tier1` to the six Tier 1 `<article>`s only)

**Interfaces:**
- Produces: `findPhoneNumbers(html: string): string[]` (visible text and `href` values only; skips `script`, `style`, JSON-LD); `tierOnePackages(html: string): Array<{ name: string, price: string }>` (from `article[data-tier1]`: name = its `h4` text, price = its first `.headline` text, whitespace-collapsed).

- [ ] **Step 1: Write the failing tests** in `scripts/lib/contact-rules.test.mjs`

```js
test('tel and wa.me links are phone numbers', () => {
  assert.deepEqual(findPhoneNumbers('<a href="tel:+60123456789">Call</a><a href="https://wa.me/60123456789">WA</a>'),
    ['tel:+60123456789', 'https://wa.me/60123456789']);
});
test('Malaysian mobile numbers in text are found', () => {
  assert.deepEqual(findPhoneNumbers('<p>Call 012-345 6789 or +60 11 2345 6789</p>'), ['012-345 6789', '+60 11 2345 6789']);
});
test('prices, ranges, the WhatsApp package and scripts are not phone numbers', () => {
  assert.deepEqual(findPhoneNumbers('<p>RM 1,500 · 5–21 days · RM 40k–120k · WhatsApp AI Assistant</p><script>const t = 0123456789;</script>'), []);
});
test('tier one packages are read from marked cards', () => {
  const html = '<article data-tier1><p class="headline text-2xl">RM 1,500</p><h4>Corporate Landing Page</h4></article><article><h4>Other</h4></article>';
  assert.deepEqual(tierOnePackages(html), [{ name: 'Corporate Landing Page', price: 'RM 1,500' }]);
});
```

- [ ] **Step 2: Run** `node --test scripts/lib/contact-rules.test.mjs` — expected: FAIL (module not found).
- [ ] **Step 3: Implement** with node-html-parser; phone pattern `(?:\+?60[\s-]?|0)1\d[\s-]?\d{3,4}[\s-]?\d{4}`.
- [ ] **Step 4: Run** — expected: 4 pass.
- [ ] **Step 5: Wire into `check.mjs`:**
  - Every built page: `findPhoneNumbers` → error `contains a phone number or call link (…)`.
  - Pages under `demos/`: skip `findLegacy`; error if no `<meta name="robots" content="noindex">`.
  - If both `index.html` and `small-business.html` are built: `tierOnePackages` must be non-empty on both and deep-equal (error lists the differences).
- [ ] **Step 6: Config:** `publish` += `'small-business.html'`, `'demos'`; `sitemap` += `['small-business.html', 'monthly', '0.9']`; `unlisted` += `'demos/cafe/index.html'`, `'demos/clinic/index.html'`; `labelled` += both demo paths → `['made-up business']`. Mark home's six Tier 1 cards with `data-tier1`.
- [ ] **Step 7: Run** `npm test` — expected: pass (the new page and demos don't exist yet, so the price rule is skipped).
- [ ] **Step 8: Commit** — `feat: checks for phone numbers, demo labels and tier one prices`

### Task 2: The small-business page and links to it

**Files:**
- Create: `small-business.html`, `scripts/lib/small-business.test.mjs`
- Modify: `index.html`, `physical-ai.html`, `blog/*.html` (bar + menu link "Small business"; home Tier 1 header link "See demos and how it works →")

- [ ] **Step 1: Write the failing tests** in `scripts/lib/small-business.test.mjs` (read the source file)

```js
test('every mailto goes to Yuan with an Enquiry subject and the outline', () => {
  const links = mailtos(page); // all a[href^="mailto:"]
  assert.ok(links.length >= 8);
  for (const href of links) {
    const u = new URL(href);
    assert.equal(u.pathname, 'tguanyuan@gmail.com');
    assert.match(u.searchParams.get('subject'), /^Enquiry: .+/);
    assert.match(u.searchParams.get('body'), /Business name:[\s\S]*What you need:[\s\S]*By when:[\s\S]*Rough budget:/);
  }
});
test('the address is written out for visitors without a mail app', () => assert.match(visibleText(page), /tguanyuan@gmail\.com/));
test('each package card has its own enquiry subject', () => {
  for (const { name } of tierOnePackages(page)) assert.ok(mailtos(page).some((h) => new URL(h).searchParams.get('subject') === `Enquiry: ${name}`), name);
});
test('six packages, same as the home page', () => assert.deepEqual(tierOnePackages(page), tierOnePackages(home)));
```

- [ ] **Step 2: Run** `node --test scripts/lib/small-business.test.mjs` — expected: FAIL (file missing).
- [ ] **Step 3: Build `small-business.html`** per the spec's six sections. Head mirrors other pages (canonical/og:url = `pageUrl('small-business.html')`, og image `assets/og.png`, own title/description). `main#main`, skip link first, every section with an h1/h2, `site.js` at the end. Package cards copied from home with `data-tier1`, each with an `Email about this →` button.
- [ ] **Step 4: Run** the test file — expected: 4 pass. Run `npm test` — expected: pass, including the price rule.
- [ ] **Step 5: Links** on other pages; run `node scripts/copy-diff.mjs <page>` for each changed page — expected: no missing text.
- [ ] **Step 6: Commit** — `feat: small-business page with email enquiries`

### Task 3: Demo sites

**Files:**
- Create: `demos/cafe/index.html`, `demos/clinic/index.html`, `demos/clinic/chat.js`, `scripts/lib/demo-chat.test.mjs`
- Modify: `small-business.html` (demo cards link to `demos/cafe/` and `demos/clinic/`)

**Interfaces:**
- Produces: `reply(question: string): string` in `demos/clinic/chat.js` (keyword match over a fixed script; unknown → a fallback that suggests emailing); DOM wiring only when `document` exists.

- [ ] **Step 1: Write the failing tests**

```js
test('answers opening hours', () => assert.match(reply('what time do you open?'), /open/i));
test('answers booking', () => assert.match(reply('Can I book an appointment'), /book/i));
test('unknown questions fall back to email, never invent facts', () => assert.match(reply('do you sell cars'), /email/i));
```

- [ ] **Step 2: Run** `node --test scripts/lib/demo-chat.test.mjs` — expected: FAIL.
- [ ] **Step 3: Implement** `chat.js` and both demo pages: own `<style>` and Google Fonts, fixed top banner "Demo by Vision Forge — a made-up business, not a real one · Back to Vision Forge" (link `../../small-business.html`), `noindex`, mailto to `hello@example.com` only, no phone numbers, no photos of people.
- [ ] **Step 4: Run** tests — expected: pass; `npm test` — expected: pass (labels, noindex, no phone).
- [ ] **Step 5: Commit** — `feat: cafe and clinic demo sites`

### Task 4: Verify, review, ship

- [ ] **Step 1:** Built-in browser on `npm run preview`: the new page at desktop and 390px (no sideways scroll, menu works, every button opens a mailto), both demos at 390px, the chatbot answers.
- [ ] **Step 2:** Fresh reviewer (most capable model) over `main..small-business-page`; fix Critical/Important with a failing test first.
- [ ] **Step 3:** Ask Yuan before merging to `main` (merging deploys). On yes: fast-forward merge, push, watch the run, check the live URLs.
