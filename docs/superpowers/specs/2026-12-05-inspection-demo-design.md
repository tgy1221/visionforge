# AOI inspection demo — design (2026-12-05)

Size: a project (one new demo page, pure logic modules with tests, two links on the home page). Builder calls are
marked "(call)".

## Why
Every product line on the site should have something a prospect can click. The last one with nothing is
**01 Industrial Vision Systems** on the home page (defect classification, AOI optimisation, false-escape reduction).
Its only evidence is the anonymised case study: an AOI line flagged too many good boards, so people had to
re-inspect them by hand, and a learned classifier cut those false calls.

The people this is for are process, test and quality engineers at semiconductor and electronics factories, reached
by LinkedIn messages, opening the link on a phone. In under a minute they should get: "the AOI machine flags lots of
good boards; an AI re-check clears most of them, so people only look at the few that matter, and I decide how much
risk of a missed defect I accept." Then they should know how to talk to Vision Forge about their own line.

Yuan picked: the engineer **sorts boards the AOI machine flagged** (not "break a board yourself"), and the AI scores
are **written into the page in advance** (not a real model in the browser, not a live rule-based check).

## Goals
- One demo page, `demos/inspection/`, for a made-up factory, **Kilang Contoh** (*kilang* is Malay for factory),
  showing one day's AOI review on "Line 3".
- 24 flagged boards, each a close-up **drawn in code** (SVG), each with: what the AOI machine said, a made-up AI
  score (chance it is a real defect), and the truth (we know the answer for every made-up board).
- One **slider** sets the line: boards at or above it go to people, boards below are cleared by the AI. Counters
  show people's workload against missed real defects, so the trade-off is felt, not explained.
- Tapping a board opens a bigger view with the AOI's box around the flagged spot and one plain sentence on what is
  really there.
- A short "How a real project works" section and links back to the case study and contact on the home page.
- Works on a 320 px phone, with the keyboard and with a screen reader. Fast: no libraries, no image files, no
  network calls.

## Non-goals
A real model or any AI running in the page; uploading your own images; real board photos; saving anything between
visits; a share image (`og:image`, no other demo has one); per-shift or per-year savings figures; Malay or Chinese
copy; a chart.

## Anti-goals (fail even if it works)
- **Anything that reads as the case-study client's data or result.** No client name, no "Penang semiconductor
  company", no "+15%" on this page, no real AOI vendor names, product names or software look.
- **Implying the scores come from a model running now.** The page says plainly: made-up boards, made-up scores, no AI
  runs in this page; in a real project the scores come from a model trained on that line's own images.
- **Promising zero escapes.** The slider must be able to cause a missed defect, and the page shows it when it does.
- **A dashboard that needs reading.** If an engineer needs more than a minute on a phone to get the point, it failed.

## Constraints
- Site rules (repo CLAUDE.md): demos use "Contoh" names, carry the "made-up business" banner, are `noindex`, are
  `unlisted` in `site.config.mjs`, have their own `<style>` and are exempt from the design-system checks, but pass
  the contact (no phone numbers or call links), forbidden-word and label checks.
- The AOI case study never names its company; never use the client's images. The demo never links its numbers to the
  case study's numbers.
- Static site on GitHub Pages: no server, no keys.
- Motion only under `prefers-reduced-motion: no-preference`.
- Home page edits use the shared design-system classes (it is not a demo).

## Approaches
- **1. Boards drawn in code, scores written in advance (picked by Yuan).** 24 close-ups drawn as SVG from a small
  description each; each board's made-up score sits in a data file. The slider and counters are simple sums. Light,
  fast on phones, fully testable, and the honesty label is simple.
- 2. A real small model in the browser, trained on the drawn boards. Real scores, but it needs a training run on a
  Mac short on memory, adds a few MB of runtime, and a model trained on cartoon boards proves little to an engineer
  while sounding like more than it is.
- 3. A live rule-based check (compare each board to a clean reference). Real and live, but it shows the older method
  the case study says hits a ceiling.

## How (calls)

### Files (call)
- `demos/inspection/index.html`: the page, own `<style>`, banner, summary, slider, board list, detail dialog,
  "How a real project works".
- `demos/inspection/boards.js`: the 24 boards as data.
- `demos/inspection/review.js`: pure logic, no DOM.
- `demos/inspection/draw.js`: pure, returns SVG strings; no DOM.
- `demos/inspection/ui.js`: DOM wiring only.
- Tests: `scripts/lib/inspection-demo.test.mjs` (data, review, drawing) and
  `scripts/lib/inspection-demo-page.test.mjs` (page, home link, site config).

### The boards (made up; exact scores are a builder call within these rules)
Each board: `id` ("B01"…"B24"), `kind`, `truth` (`real` or `false-call`), `aoiCall` (what the AOI machine said),
`score` (integer 0–99, chance of a real defect in %), `note` (one plain sentence), `seed` (for drawing).

- **6 real defects:** solder bridge ×2, missing part ×2, tombstone (a chip part standing up on one pad) ×2.
- **18 false calls:** dust ×5, glare ×5, small shift within tolerance ×5, ink mark ×3.
- AOI calls are short and generic: "Possible bridge", "Missing part?", "Part lifted?", "Off position",
  "Foreign material". A false call's AOI call is what it was mistaken for (a fibre across two leads: "Possible
  bridge").
- Score rules, so the trade-off is real (call: the example below satisfies them):
  - most real defects score 85 or more; one is a hard case between 55 and 64 (a small bridge half hidden by glare)
    and one between 65 and 79 (a tombstone barely lifted);
  - most false calls score under 30; one glare scores between 50 and 59 (it looks like a bridge between two leads),
    and two or three sit between 30 and 49;
  - all 24 scores are different, so the order is stable.
- Example: real 99, 97, 95, 93, 71, 62; false calls 56, 47, 41, 33, 24, 22, 18, 15, 14, 12, 11, 9, 7, 6, 5, 4, 3, 2.
- Notes say what is really there in plain words, e.g. "Glare between two leads looks like a bridge. The leads are
  fine." / "A real bridge, but small and half hidden by glare, so the AI is less sure."

### The rule and the numbers
- A board goes **to people** when `score >= threshold`; otherwise the AI **clears** it.
- `review(boards, threshold)` returns `{ toPeople, cleared, caught, missed, falseCallsCleared, falseCallsToPeople }`
  (lists sorted by score, high first; counts as numbers).
- Slider: 0 to 100, step 5, default **50** (call), labelled e.g. "Send a board to people when the AI is at least
  50% sure it is a real defect". With the example scores:
  - 0: people check all 24 (same as today, no AI); 50: people check 7, the AI clears 17 false calls, 0 missed;
  - 60: people check 6, 0 missed; 65: people check 5, 1 real defect missed; 100: people check none, 6 missed.
- The default sits a notch below the best setting on purpose: the page says a real line keeps a margin, and the
  threshold is set with the quality team on held-out images.

### What the visitor sees (top to bottom)
1. **Banner:** "Demo by Vision Forge — a made-up business, not a real one. Made-up boards and made-up scores: no AI
   runs in this page." plus "Back to Vision Forge →" (`../../index.html#work`).
2. **Header:** Kilang Contoh · Line 3 · AOI review. One line: the AOI machine flagged 24 boards today; most are
   fine.
3. **Summary**: "Today: people re-check all 24" next to "With an AI re-check: people check 7", plus "Real defects
   missed: 0 of 6" (ember or red with a text word, never colour alone, when above 0). Updates live as the slider
   moves.
4. **Slider** with its label and current value.

   Summary and slider form one compact block that is sticky on phones, so both stay in view while the list scrolls
   (call). The banner is not sticky, so a 320 px screen is not half covered.
5. **The board list**, sorted by score high to low. Each row: the drawn close-up (about 96 px wide), the AOI call,
   the AI score (number and a small bar), the truth tag ("Real: solder bridge" / "False call: dust"), and the
   verdict ("To people" / "Cleared"). A visible **cut line** sits between the last board sent to people and the
   first cleared one, and moves with the slider. A real defect below the line is marked "Missed" in words and
   colour.
6. **Detail view** (tap or Enter on a row): a native `<dialog>`, the board drawn large with the AOI's dashed box
   around the flagged spot, the AOI call, the AI score, the truth and the note. Esc and a Close button close it;
   focus returns to the row.
7. **How a real project works** (4 short points): we train on your own line's images, passes and fails; rare defects
   get synthetic examples; the threshold is set with your quality team on images held out from training, so missed
   defects stay within your limit; it runs next to your existing AOI, not instead of it. Then two links: "See the
   case study" (`../../index.html#work`) and "Talk about your line" (`../../index.html#contact`). No mailto, no
   phone.

### Drawing (call)
- `boardSvg(board, { size })` returns an SVG string with a 160×120 `viewBox`, `role="img"` and an `aria-label`
  describing what is drawn (e.g. "Board B07: two bare pads with solder paste and no part on them").
  `aoiBox(board)` returns `[x, y, w, h]` inside the viewBox, around the flagged spot.
- Two scene types: a two-pad chip part (missing part, tombstone, small shift, ink mark, some dust and glare) and a
  row of IC leads on pads (bridge, some dust and glare). Green solder mask, silver pads and joints, dark part bodies,
  white silkscreen; the defect or look-alike drawn on top (silver blob across two leads; bare pads with grey paste; a
  part on end with a shadow; a grey fibre or speck; a soft white highlight; a part offset a few px but still on both
  pads; a white ink smudge).
- Deterministic: the same board always draws the same picture (a seeded random function picks small variations:
  position, rotation 0/90°, part type, tint), so tests can pin it.

### Look (call)
Its own inspection-software look, not the Viewfinder site style: dark grey page, light text, system sans for text,
`ui-monospace` for numbers, the green boards as the colour. Text contrast at least 4.5:1. No web fonts.

### Behaviour and accessibility
- The slider is a native `<input type="range">` with a `<label>` and `aria-valuetext` ("50 percent"); arrow keys move
  it 5 at a time.
- The summary is a polite live region; it announces once the slider settles, not on every step (call: about 400 ms).
- Rows are buttons (or contain one) that open the dialog; the dialog has a heading and is labelled by it.
- Moving the cut line and rows animates only under `prefers-reduced-motion: no-preference`.
- Without JavaScript: a `<noscript>` line says the demo needs JavaScript.

### Home page links
- Card 01 "Industrial Vision Systems" in "What we solve" gets a link after its tags, the same classes as card 02's
  "3D & 4D prices and real results →": **"Try the inspection demo →"** to `demos/inspection/` (call: opens in a new
  tab like the other demo links, `target="_blank" rel="noopener noreferrer"`).
- The "Defect Classification Improvement" package card in the pricing section gets the same link below its list
  (call: every other package with a demo links it from its card, as on the small-business page).
- The case study stays as it is: a made-up demo next to a real client result invites the very mix-up the anti-goals
  forbid.
- `node scripts/copy-diff.mjs index.html` reports no missing text, and `git diff index.html` shows only the two
  added links (copy-diff lists removed text only).

### Site config
- `unlisted` gets `demos/inspection/index.html`.
- `labelled` gets `['made-up business', 'made-up scores']`.
- `overclaims` gets (call) `['guaranteed', 'never misses', 'zero escapes', '100% accurate', '+15%',
  'production-ready', 'production ready']`.

## What the tests pin
- Data: 24 boards, unique ids, 6 real and 18 false calls with the kinds and counts above, every board has an AOI
  call, a note and a seed, scores are distinct integers 0–99 and follow the score rules.
- Review: the five slider settings above give the listed counts; `toPeople` + `cleared` always cover all 24 exactly
  once.
- Drawing: same board gives the same SVG; different boards give different SVGs; every SVG has the viewBox, `role`
  and an `aria-label`; every AOI box lies inside the viewBox.
- Page: `noindex`, banner with "made-up business", "made-up scores" in the page, slider label, live region, dialog,
  no "+15%", no phone numbers; site config entries; both home page links.
- Copy in scripts: the site check reads only the HTML as written, but the board notes and dialog text live in
  `boards.js` and `ui.js`, so a test scans those files for the page's overclaim phrases too.

## Left to the builder
Exact scores within the rules, exact drawing shapes and colours, exact copy beyond the phrases fixed above, wide-screen
layout (e.g. summary and slider in a side column next to the list), the debounce time, and how the cut line looks.
