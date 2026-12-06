# Font refresh — design (2026-12-06)

Size: a small change (type only). Calls marked "(call)".

## Why
Yuan, 2026-12-06: "the current website font style i dont like … make it a bit bigger it's not easy to read". The
Viewfinder type is hard to read: headlines in stretched (125% wide) uppercase Archivo, and labels, tags and buttons in
10–12 px uppercase JetBrains Mono with wide letter-spacing; card text is 14 px. Yuan compared today's site with three
options on a phone-sized preview and picked **A: Space Grotesk headings + Inter text**.

## Approaches
- **A. Space Grotesk (headings) + Inter (text, labels, buttons)** — picked by Yuan: modern, a little technical, very
  readable.
- B. Plus Jakarta Sans throughout: friendly; the same font the demos use.
- C. DM Serif Display headings + DM Sans text: warmer, more premium.

## What changes (main pages: index, small-business, ai-ads, 3d-4d, interactive-3d, physical-ai, blog, 404, and the
home page's embedded `assets/flag4d-demo.html`)
- **Headings** (`.headline`, `.statement`, page `h1`–`h3`, prices): Space Grotesk 700 (600 for card names), normal
  case: no `text-transform: uppercase`, no `font-stretch`; letter-spacing about −0.02em; line-height about 1.05–1.1.
- **Text:** Inter 400/500/600. Tailwind's text sizes go up one step site-wide (call): `xs` 12→14 px, `sm` 14→16 px,
  `base` 16→18 px, `lg` 18→20 px, with matching line heights; larger sizes unchanged.
- **Labels and buttons** (`.mono-label`, `.section-index`, `.tag`, `.btn`): Inter 600, no uppercase, no wide
  letter-spacing; labels 14 px, tags 13 px, buttons 16 px. (call)
- **JetBrains Mono and Archivo leave the main pages.** The Tailwind `mono` family maps to Inter with tabular numbers,
  so existing `font-mono` classes (price lists, figures) still line up. (call) The site check's legacy-font rule
  learns Archivo and JetBrains Mono, so they can't come back on main pages.
- Fonts load from Google Fonts in one link: `Space Grotesk` 500–700 and `Inter` 400–700, `display=swap`.

## Must still hold
- No copy changes: `node scripts/copy-diff.mjs <page>` shows no removed text on every main page. Text that was typed
  in lowercase and relied on uppercase must read right in normal case (fix the source text's case where needed).
- Layouts fit at 320, 375, 1024, 1280 and 1440 px: the home bar (only 8 px spare at 1024 px today), hero, package
  cards, price list and buttons must not overflow or wrap badly with the bigger text.
- `npm test` green, check 0 errors; the colour-contrast test unchanged.

## Non-goals
Colours, layout, spacing system, copy, the demos' own fonts (`demos/*` keep their own `<style>`), the share image
(`og.png`, rendered with Archivo by `scripts/render-images.mjs`; redo later if Yuan wants).
