# Viewfinder redesign: whole site — design

Date: 2026-11-30 · Status: draft for approval

## Intent

The current site works but looks plain: a generic dark "AI agency" template (blue accent, rounded
glassy cards, emoji icons, gradient blobs). Yuan wants it to feel like a serious technology company:
strong motion, visuals and typography, at the level of the big product sites, but in a look that is
Vision Forge's own and not a copy of any of them.

After comparing three directions and three variants of the favourite, Yuan chose **C1 · Viewfinder**:
the site looks *through a camera*. That ties the look to what the business does (computer vision),
which is what makes it ownable.

Approved mockup (local only, not committed): `.superpowers/brainstorm/51109-1796056194/content/look-c-v2.html`, section "C1".

## Goals

- Every page (home, physical AI, blog index, 3 blog posts, 404) uses the Viewfinder look, built on one
  shared system, so nothing looks half-migrated.
- A first screen that is memorable in a few seconds: live point-cloud scene, scan band, detection boxes
  locking on, viewfinder corners, running timecode.
- Typography and layout carry the brand: wide uppercase headlines, mono labels, square corners, hairline
  grids, one signature colour.
- Works well on phones (today the home menu disappears on small screens with no replacement).
- Stays light on the visitor's machine and on Yuan's.

## Non-goals

- No copy rewrite. All current text, prices, metrics, links, anchors and FAQ answers stay. Only short
  labels (section indices like "02 / Selected work", readouts) and the founder card's two lines are
  added. The hero headline keeps today's wording (decided by Yuan).
- No new pages, no CMS, no analytics, no light/dark toggle, no site framework.
- No change to the build/check/deploy pipeline beyond what the new files need.

## Anti-goals (a failure even if it "works")

- Reads as a copy of apple.com, tesla.com or nvidia.com, or as a generic AI-generated template
  (purple/blue gradients, gradient text, glassy rounded cards, emoji icons, Inter everywhere).
- Fans spin: animations that keep running off-screen or in background tabs.
- Accessibility goes backwards (contrast, keyboard, reduced motion, headings).
- Any physics claim loses its "research-grade" / "illustrative" label, or private names leak into the
  public repo.

## Constraints (unchanged from today)

- Static site on GitHub Pages, deployed by `.github/workflows/deploy.yml` after `npm test`
  (unit tests + build + check). Tailwind 3.4.17 compiled at build time; the compiled
  `assets/tailwind.css` link stays **last** in `<head>`. Publish allow-list in `site.config.mjs`.
- `scripts/check.mjs` must keep passing: links/anchors/ids, meta tags, sitemap, stale images,
  honesty labels + overclaims on `physical-ai.html`, forbidden-word scan, and the accessibility rules
  (first `<a>` in body is a skip link to `<main id>`, every `<nav>` has `aria-label`, every `<section>`
  has an `h1`/`h2`).
- Public repo: the git hooks block private names; never name the reference site behind the physical-AI
  page or the AOI case-study company.
- Facts stay as on the personal site: PhD candidate (Monash), CMU AirLab visiting scholar, ECCV 2026
  and AAAI 2026 papers, Malaysia & USA, contact tguanyuan@gmail.com.
- Yuan's Mac is often memory-starved: no headless Chrome; verify in the app's built-in browser.

## Approaches considered

1. **Rebuild layouts on one shared system — chosen.** Shared tokens, components and scripts; every
   page's layout rebuilt to match the mockup; content kept. Most work, and the only way every page
   matches the mockup. Removes the per-page `<style>` blocks (19–113 lines each today).
2. **Re-skin only.** New colours and fonts on today's structure. Quicker and lower risk, but it would
   read as the old site in new colours. Rejected by Yuan.
3. **Move to a site framework (e.g. Astro) for shared layouts.** Cleaner nav/footer reuse, but replaces
   the pipeline that was just built and verified; too much for six pages. Dropped.

## The design system

### Colour tokens (Tailwind `theme.extend.colors`)

| Token | Value | Use |
|---|---|---|
| `ink` | `#0B0B0C` | dark surfaces, text on paper |
| `ink-2` | `#141416` | raised dark surfaces |
| `line` | `#222225` | hairlines on ink |
| `paper` | `#ECE9E2` | light "story" surfaces, blog reading |
| `paper-line` | `#0B0B0C` | hairlines on paper (1px) |
| `bone` | `#F2F0EB` | text on ink |
| `mute` | `#8D8A84` | secondary text on ink (5.7:1) |
| `mute-paper` | `#625D55` | secondary text on paper (5.4:1) |
| `ember` | `#FF5B1F` | the one accent: primary buttons, detection boxes, active states |

Rules: `ember` is never text on `paper` (2.5:1); on `ink` it may be text (6.3:1); ink text on ember
buttons (6.3:1). The old blue `accent-*` and `amber-*` tokens are removed once no page uses them.
`theme-color` meta becomes `#0B0B0C`.

### Type

- **Archivo** (Google Fonts, variable `wdth 100..125`, `wght 400..800`) for everything that isn't mono.
  Headlines: uppercase, `font-stretch: 125%`, weight 800, tight leading (~0.92). Body: normal width,
  400/500.
- **JetBrains Mono** 400/500 (already used) for labels, indices, readouts, meta, code: 11–12px,
  uppercase, letter-spacing ~0.14em.
- Inter, Manrope and Newsreader are dropped. All pages load the same single font stylesheet link.
- Tailwind 3.4 has no font-stretch utilities: add `.wide` (125%) and `.semi-wide` (112%) in the
  components layer.

### Shapes and components (in `src/tailwind.css`, components layer)

- Square corners everywhere (radius 0); 1px hairline grids (`gap: 1px` over a line-coloured
  background) instead of floating cards.
- **Brackets**: ember corner brackets (CSS background gradients, no extra markup) — used for hover on
  cards, focus, the "lock-on" on images, and the logo mark (ember square inside a bracket square).
- **Buttons**: rectangular, mono uppercase. Primary = ember fill, ink text. Secondary = 1px bone
  outline, fills bone on hover.
- **Top bar**: mono uppercase links, ember "Book a call", logo mark + wide "VISION FORGE".
- **Section index**: mono label with a hairline above, e.g. `02 / Selected work`.
- **Readout**: mono key/value lines (e.g. `PUBLISHED  ECCV · AAAI 2026`).
- **Statement**: large Archivo paragraph whose words light up as it scrolls past.
- **Prose** (`.prose-vf`, rewritten): blog body on paper, Archivo 18px/1.7, mono meta, JetBrains Mono
  code blocks, ember only for link underlines on ink areas (links on paper use ink with underline).
- Focus: 2px ember outline with 2px offset on every interactive element. Text selection: ember
  background, ink text.

### Motion

- **Scene** (`assets/scene.js`, new ES module, replaces `assets/physical-ai.js`): canvas point-cloud
  with floor grid, a scan band that sweeps bottom→top, and optional detection boxes (ember corner
  brackets + mono label, e.g. `BOTTLE 0.98`) that appear once the band passes each object, plus a
  viewfinder overlay (frame corners, `REC` timecode, blinking ember dot, `CAM 01 · 4D · 30 FPS`).
  Presets:
  - `home`: three objects (bottle, box, ball), detection boxes, viewfinder.
  - `physical`: the bottle plus the existing contact markers (now ember), viewfinder.
  - `nosignal` (404): viewfinder + timecode only, objects absent, mono `NO SIGNAL`.
  Keeps today's guarantees: ≤30 fps, stops off-screen (IntersectionObserver, newest entry) and in
  hidden tabs, one still frame (fully scanned, boxes shown) under `prefers-reduced-motion`, DPR capped
  at 2, resize + pixel-density watchers, `canvas[data-running]` for testing. At most one scene per page;
  ≤ ~3,600 points.
- **Site script** (`assets/site.js`, new module, replaces the inline script on home): reveal-on-scroll,
  top-bar state on scroll, mobile menu, statement word lighting, process progress line, anchor offset
  for the sticky bar. Classes it toggles must exist in the compiled CSS (put them in
  `src/tailwind.css`, or add `./assets/*.js` to Tailwind `content`).
- Reduced motion: no reveals (content visible), statement fully lit, scene still frame, no smooth
  scroll, no blinking.
- The "unlit" statement colour must still be ≥3:1 on paper (e.g. `#857F74`), so it reads before
  scrolling.

## Page by page

All pages: skip link first, top bar (`<nav aria-label>`), `<main id>`, footer. Top bar is sticky at
the top of every page; on the home hero it starts transparent with a hairline and turns solid ink after
scrolling. *My call:* the mockup showed it under the hero, but visitors need the menu and "Book a call"
on the first screen.

Mobile (< 768px): bar shows logo + a `MENU` button (`aria-expanded`, `aria-controls`) opening a
full-screen ink overlay with large wide links; Esc and link clicks close it; focus returns to the
button. Hero copy stacks below the scene; the scene is positioned so objects never sit under text.

### Home (`index.html`)

| Today | Viewfinder |
|---|---|
| Hero (badge, h1, two paragraphs, 2 buttons) | Ink hero, full width, scene `home`. Bottom-left: mono kicker, wide uppercase h1 with today's wording, "Computer vision and AI engineering, built by researchers." (*decided by Yuan*), with "built by researchers." in ember; then the buttons. Bottom-right: readout (`AVAILABLE Q1 2027`, `PUBLISHED ECCV · AAAI 2026`, `BASED SELANGOR · PITTSBURGH`); the "Now accepting Q1 2027 engagements" badge becomes the readout's first line, not a second copy. The hero paragraphs sit under the h1, same text. h1 size is set so its longest word fits at 390px in wide type (drop to `.semi-wide` on small screens if needed). |
| 4 stats (+15%, 2 papers, 4D, <14d) | Ink spec strip under the hero: 4 hairline cells, wide numbers, mono labels. |
| Credentials grid (sr-only h2) | Mono row on ink: ECCV 2026 · AAAI 2026 · Carnegie Mellon AirLab · Monash · Intel · Penang Semiconductor Ecosystem. |
| "What we solve" + 3 classes (emoji icons) | Paper. `01 / What we solve` + statement (the section intro, word-lit). Then a 3-cell hairline grid; emoji replaced by mono indices `01–03`; chips become mono tags; the "Physical AI data pilots →" link stays. |
| Work: 3 big cards with metrics | Ink. `02 / Selected work`. Each project a full-width panel: mono index + venue, wide title, metrics as a 4-cell readout grid. The AAAI card keeps its embedded interactive demo (`assets/flag4d-demo.html`, iframe), framed with viewfinder corners; no new images. AOI card stays anonymised. A fourth item, the **founder card** (*decided by Yuan*), closes the section: Yuan's portrait (the photo already on tgy1221.github.io, `images/own2.png`), shown black and white with an ember lock-on box labelled `FOUNDER`; text "PhD candidate, Monash. Visiting scholar, CMU." and a link to tgy1221.github.io. Alt text: "Portrait of Tan Guan Yuan, founder of Vision Forge". Store it in `assets/` resized and compressed (≤ ~800px wide, well under 200 KB; the source PNG is 1 MB). Section readout says `04 items`. |
| Services: 2 tiers of priced cards | Paper. `03 / Services & pricing`. Tier headers as mono labels; cards in hairline grids; prices wide; bracket on hover. All prices and inclusions unchanged. |
| Process: 4 steps | Ink. `04 / Process`. 4 cells in a row with `STEP 01`; an ember progress line fills across as the section scrolls (static and full under reduced motion). |
| Why us: 6 points | Paper, 3×2 hairline grid. |
| FAQ (`<details>`) | Ink. Same `<details>`, square, mono `+`/`−`. |
| CTA block | Ink panel framed with viewfinder corners. |
| Contact + cal.com embed | Paper (*my call*: the embed's calendar is light, which looks broken on ink). Embed kept inside a hairline frame, set to the light theme with ember as brand colour (cal.com embed `theme` / `cssVarsPerTheme` `cal-brand`). |
| Footer | Ink, mono, hairline top. |

### Embedded demo (`assets/flag4d-demo.html`)

It is the live WebGL point-cloud demo inside the AAAI work card (unlisted, not in the sitemap).
Restyle it to match: ink background, bone/ember overlay text and markers in JetBrains Mono, no Inter.
It currently animates forever: give it the same rules as the scene (stop when the iframe is off-screen
or the tab is hidden, a still frame under reduced motion). *My call*, from the "fans spin" anti-goal.

### Physical AI (`physical-ai.html`)

Same sections and copy. Hero uses scene `physical`. Ticker becomes a mono marquee strip (wraps, no
motion, under reduced motion). Status chips → mono tags; "Published · ECCV & AAAI 2026" and
"Research-grade · pilot" stay verbatim. With no green in the palette, status is shown by mark, not colour (*my call*): ready = filled bone square, research-grade = ember outline square, not offered = mute dash; the words stay. The example record `bottle_07` becomes a readout panel and
keeps its "Illustrative example" label. "Ready / research-grade / not offered" → three hairline
columns. All `check.mjs` labels and overclaims rules keep passing.

### Blog index and posts

Ink top bar, then **paper** for reading. Index: a log-style list (hairline rows: mono date + read time,
wide title, one-line summary, ember bracket on hover). Posts: mono category tag + date, wide h1, lede in
Archivo 22px (no longer serif italic), `.prose-vf` body. "← Back to blog" becomes a mono link.

### 404

Ink, scene `nosignal` fills the page behind the text, `404 · NO SIGNAL`, h1 "This page doesn't
exist.", the same three links. Keeps `<base href>` and `noindex`.

### Share images and icons

`assets/og.svg` → re-rendered `og.png` in the new look (ink, ember brackets, wide Archivo headline,
mono readout). `favicon.svg` and `apple-touch-icon.png` use the new logo mark. `render-images.mjs`
font list changes to Archivo (static instance(s) at the widths/weights the SVG uses) + JetBrains Mono.
If resvg can't render the wide width from the font it gets, use the heaviest normal-width Archivo and
keep the layout.

## Checks to add

- `check.mjs`: fail if any published HTML page (sitemap pages, 404 and the embedded demo) still loads
  Inter, Manrope or Newsreader, or uses an old colour class: any `ink-<number>` (e.g. `ink-950`,
  `ink-800`), `accent-`, `amber-`, `slate-` or `emerald-`. Afterwards the only ink classes are `ink` and
  `ink-2`. Tailwind drops unknown classes silently, so this check is what catches a missed page.
- A small unit test that the token pairs in the table above meet their contrast ratios (≥4.5:1 for
  text pairs, ≥3:1 for the unlit statement colour), so later tweaks can't silently break them.

No existing test or check refers to `assets/physical-ai.js` or `data-running`; renaming it to
`scene.js` needs no test changes, and new tests for the scene's pure helpers are welcome.

## Verification

- `npm test` green (unit tests, build, check).
- In the app's built-in browser via `npm run preview` (port 4001): every page at ~1280px and 390px;
  keyboard pass (skip link, menu, focus rings, FAQ); reduced-motion pass; scene `data-running` is
  `0` off-screen and in a hidden tab.
- Check system load before and after; no headless Chrome.

## Rollout

Work on a branch; merge to `main` (which deploys) only when every page is done, so the live site is
never half old, half new. Confirm the live site after deploy.

## Unchanged on purpose

Meta descriptions, Open Graph/Twitter text, JSON-LD and page titles keep their current wording (only
`theme-color` and the share image change).

## Decided by Yuan (2026-11-30)

1. **Hero headline:** keep today's line, "Computer vision and AI engineering, built by researchers."
   (covers all service lines; unchanged for search). The mockup's "See the world in 4D." is not used.
2. **Founder card:** yes — portrait card as the fourth item in Selected work (details in the Home table).

## Left to the builder

Exact spacing and breakpoints, component class names, how the scene presets
are parameterised, file split inside `src/tailwind.css`, and order of migration (shared system first,
then pages).
