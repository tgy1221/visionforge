# Font Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Switch the main site from Archivo + JetBrains Mono to Space Grotesk (headings) + Inter (everything else),
with bigger, normal-case text.

**Architecture:** Type lives in three places: `tailwind.config.js` (font families, and now font sizes), `src/tailwind.css`
(the shared type classes `.headline`, `.statement`, `.mono-label`, `.section-index`, `.tag`, `.btn` and friends), and
each main page's Google Fonts `<link>`. The site check (`scripts/check.mjs` → `findLegacy`) guards against old fonts.

**Tech Stack:** Tailwind 3.4.17, plain HTML, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-06-font-refresh-design.md`

## Global Constraints
- Headings: Space Grotesk 700 (card names 600), normal case, no `font-stretch`, letter-spacing about −0.02em.
- Text, labels, buttons: Inter. Labels 14 px, tags 13 px, buttons 16 px, all Inter 600, no uppercase, no wide tracking.
- Tailwind sizes: `xs` 0.875rem, `sm` 1rem, `base` 1.125rem, `lg` 1.25rem, each with a sensible line height.
- One Google Fonts link per main page: `family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap`.
- `mono` family → Inter with `font-variant-numeric: tabular-nums` where `font-mono` is used.
- No copy removed (copy-diff); layouts fit at 320 / 375 / 1024 / 1280 / 1440 px.
- `demos/*` untouched. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never `--no-verify`.

## Review Focus
1. The home bar at 1024 px (8 px spare today) with bigger nav text: no wrap, no overflow (controller browser check).
2. Text typed in lowercase that relied on `uppercase` (labels like "01 / packages"): reads right in normal case (Step 1 test).
3. Long Malay words and prices in package cards at 320 px: no horizontal scroll (controller browser check).
4. A page still loading Archivo or JetBrains Mono (blog posts, 404, `assets/flag4d-demo.html`): the check fails (Step 1 test).
5. Buttons that set `white-space: nowrap` at 16 px on a 320 px screen: no overflow (controller browser check).

---

### Task 1: Space Grotesk + Inter, bigger and in normal case

**Files:**
- Modify: `tailwind.config.js`, `src/tailwind.css`, the `<link>` in `index.html`, `small-business.html`, `ai-ads.html`,
  `3d-4d.html`, `interactive-3d.html`, `physical-ai.html`, `404.html`, `blog/*.html`, `assets/flag4d-demo.html`
  (and `assets/og-preview.html` only if the check covers it), `scripts/lib/*` legacy-font rule
- Test: a new `scripts/lib/font-refresh.test.mjs`

- [ ] **Step 1: Write the failing tests** in `scripts/lib/font-refresh.test.mjs`:
  - `main pages load only Space Grotesk and Inter`: every published non-demo `.html` (same list the check uses) has a Google Fonts link whose families are exactly Space Grotesk and Inter; none mentions Archivo or JetBrains.
  - `type classes are normal case and readable`: in `src/tailwind.css`, `.headline`, `.mono-label`, `.section-index`, `.tag`, `.btn` contain no `text-transform: uppercase` and no `font-stretch`; `.mono-label` and `.section-index` font-size ≥ 0.875rem; `.btn` ≥ 1rem; `.tag` ≥ 0.8125rem.
  - `tailwind sizes go up a step`: `tailwind.config.js` exports `theme.extend.fontSize` with `xs` 0.875rem, `sm` 1rem, `base` 1.125rem, `lg` 1.25rem; `fontFamily.sans` starts with `'Inter'`, a `display` (or heading) family starts with `'Space Grotesk'`.
  - `the check rejects the old fonts`: `findLegacy` reports an Archivo or JetBrains Mono font link in a sample HTML string.
- [ ] **Step 2:** `node --test scripts/lib/font-refresh.test.mjs` → FAIL.
- [ ] **Step 3:** Make the change. Where a label's source text is lowercase and only read right uppercased, fix its case in the HTML (copy-diff must still show no removed words; case-only changes are fine).
- [ ] **Step 4:** `npm test` → all pass, check 0 errors; `node scripts/copy-diff.mjs <page>` for each main page → no removed text.
- [ ] **Step 5:** Commit "Type: Space Grotesk headings and Inter text, bigger and in normal case".
