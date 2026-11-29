# Physical-AI Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `physical-ai.html`, a page selling paid pilots that turn video into 4D + physics data.

**Architecture:** One static page on the existing pipeline (build → check → deploy). Decorative hero
animation in a separate vanilla-JS file drawing on a 2D canvas; ticker in CSS. New permanent guards
in `scripts/check.mjs` keep the page honest and free of unpublished names.

**Tech Stack:** HTML, Tailwind 3.4.17 (compiled), vanilla JS (canvas 2D), Node check script.

**Spec:** `docs/superpowers/specs/2026-11-29-physical-ai-page-design.md`

## Global Constraints

- Physics estimation is always labelled research-grade / pilot; reconstruction "Published · ECCV & AAAI 2026".
- Example data is labelled "Illustrative example — values differ per scene".
- Never name unpublished work or the reference site's brand: words listed in the git-ignored `.forbidden-terms` file (never committed).
- No new third-party JS; no blocking loader. Contact: Cal.com `tgy1221/discovery`, tguanyuan@gmail.com.
- Pilot price "quoted after a 30-minute call"; timeline "typically 4–6 weeks".

## Review Focus

1. Reduced motion (`prefers-reduced-motion: reduce`) → canvas draws one static frame, ticker does not scroll.
2. Phone width 390 px → no horizontal scroll from the canvas or ticker.
3. Hero off-screen or tab hidden → animation loop stops (CPU matters on Yuan's machine).
4. No JS / no canvas → every claim is still readable; canvas is `aria-hidden`.
5. Resize and hi-DPI → canvas re-sizes to its box at devicePixelRatio, never stretched.

---

### Task 1: Guards in the check step

**Files:** Modify `site.config.mjs`, `scripts/check.mjs`

**Interfaces:** Produces `site.labelled` / `site.overclaims: { [page]: string[] }` in `site.config.mjs`, and `findForbidden(text, terms, { markup })` / `loadTerms()` in `scripts/lib/forbidden.mjs` (list from `.forbidden-terms` or `FORBIDDEN_TERMS`).

- [ ] Step 1: add `['physical-ai.html', 'monthly', '0.9']` to `site.sitemap`; add
  the forbidden-word scan (list kept out of the repo; enforced by `.githooks` and by the check when present) and
  `labelled: { 'physical-ai.html': ['Research-grade', 'Illustrative example'] }`.
- [ ] Step 2: in `check.mjs` — `physical-ai.html` joins the required files; every built page fails
  if its text contains a forbidden term; each `labelled` page fails if a required label is missing.
- [ ] Step 3: `npm test` → FAIL: `physical-ai.html: required file missing from build`.

### Task 2: The page

**Files:** Create `physical-ai.html`, `assets/physical-ai.js`

**Interfaces:** `assets/physical-ai.js` finds `canvas#pai-hero` and animates it; no globals.

- [ ] Step 1: `physical-ai.html` — head pattern copied from `blog/index.html` (canonical
  `<url>/physical-ai.html`, og/twitter tags, `assets/og.png`, Tailwind link last in `<head>`); nav
  back to home; sections in the spec's order 1–10, original copy, existing palette and fonts.
- [ ] Step 2: `assets/physical-ai.js` — a rotating point-cloud object (~2–3k points) with a scan band;
  sizes canvas to its box × devicePixelRatio on resize; IntersectionObserver + `visibilitychange`
  stop the loop; under reduced motion draw one frame and stop.
- [ ] Step 3: `npm test` → PASS (0 errors).

### Task 3: Links, visual check, ship

**Files:** Modify `index.html` (nav, "3D & 4D Scene Capture" card)

- [ ] Step 1: nav link "Physical AI" → `physical-ai.html`; service card link "Physical AI data pilots →".
- [ ] Step 2: `npm test` → PASS.
- [ ] Step 3: preview (`node scripts/serve.mjs _site 4001`) in the built-in browser at 1280 and 390 px:
  no horizontal scroll (`document.documentElement.scrollWidth <= innerWidth`), canvas sized to its box,
  loop stops when scrolled away; reduced-motion emulation → static frame.
- [ ] Step 4: commit spec + plan + page; push; `gh run watch`; verify live page, sitemap entry, links.
