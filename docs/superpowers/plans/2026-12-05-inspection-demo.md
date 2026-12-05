# AOI inspection demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A demo page `demos/inspection/` where an engineer moves one slider and sees an AI re-check sort 24
AOI-flagged boards of a made-up factory into "to people" and "cleared", with people's workload against missed real
defects, plus two links to it from the home page.

**Architecture:** Pure ES modules with no DOM: `boards.js` (the 24 boards as data, truth labels), `review.js` (the
threshold rule, counts, summary text), `draw.js` (each board as an SVG string, its AOI box, its description).
`ui.js` wires them to `index.html`. Logic is tested with `node:test`; the page and the home links are tested by
reading HTML; the UI is checked in the browser pane.

**Tech Stack:** Plain HTML/CSS/JS (ES modules), `node:test`, `node-html-parser` (already a dev dependency), the
site's `npm test` (unit tests → build → check).

**Spec:** `docs/superpowers/specs/2026-12-05-inspection-demo-design.md`

## Global Constraints
- Made-up factory only: "Kilang Contoh", "Line 3". No client name, no "Penang", no "+15%", no real AOI vendor,
  product or software names anywhere in the demo (HTML or JS).
- Banner text exactly: "Demo by Vision Forge — a made-up business, not a real one. Made-up boards and made-up
  scores: no AI runs in this page." and a link "Back to Vision Forge →" to `../../index.html#work`. Banner not
  sticky.
- `<meta name="robots" content="noindex">`; `site.config.mjs` lists the page in `unlisted`, `labelled`
  `['made-up business', 'made-up scores']`, and `overclaims` `['guaranteed', 'never misses', 'zero escapes',
  '100% accurate', '+15%', 'production-ready', 'production ready']`.
- No phone numbers, `tel:`, `sms:`, WhatsApp or `mailto:` links. No libraries, no image files, no web fonts, no
  network requests.
- The rule: a board goes to people when `score >= threshold`. Slider 0–100, step 5, default 50.
- Text contrast at least 4.5:1; "Missed" and the verdicts are always words, never colour alone.
- Motion only inside `@media (prefers-reduced-motion: no-preference)`. Works at 320 px.
- Commit messages start "Inspection demo: " and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  never `--no-verify`.

## Review Focus
1. Twenty-five inline SVGs on one page (24 rows plus the dialog) that share `id`s for gradients or filters paint
   each other's fills wrong. Expected: board SVGs carry no `id` attributes. Test in Task 2.
2. The slider hands `review` a string ("50"). Expected: the same result as the number 50. Test in Task 1.
3. The slider at its ends, 0 and 100: nothing cleared, or nothing sent to people. Expected: the summary still reads
   as English ("people check all 24", "people check none", "The AI cleared no boards"). Test in Task 1.
4. A setting that misses real defects (65, 100). Expected: the summary names how many real defects were cleared, not
   only "false calls". Test in Task 1.
5. A `transition` or `animation` in the page's own `<style>` outside the no-preference media block moves things for
   a visitor who asked for reduced motion. Expected: none outside it. Test in Task 3.

---

### Task 1: Boards data and the review rule

**Files:**
- Create: `demos/inspection/boards.js`, `demos/inspection/review.js`
- Test: `scripts/lib/inspection-demo.test.mjs` (new; Task 2 appends to it)

**Interfaces:**
- Produces:
  - `BOARDS: Board[]` (24, in id order) where `Board = { id: 'B01'…'B24', kind, scene: 'chip' | 'leads',
    truth: 'real' | 'false-call', aoiCall: string, score: number, note: string, seed: number, glare?: true }`.
  - `kind` is one of `'bridge' | 'missing' | 'tombstone'` (real) or `'dust' | 'glare' | 'shift' | 'ink'` (false
    call).
  - `KIND_NAMES = { bridge: 'solder bridge', missing: 'missing part', tombstone: 'tombstone', dust: 'dust',
    glare: 'glare', shift: 'small shift', ink: 'ink mark' }`.
  - `truthLabel(board): string` → `'Real: solder bridge'` / `'False call: dust'`.
  - `review(boards, threshold: number | string) → { toPeople: Board[], cleared: Board[], caught: number,
    missed: number, falseCallsCleared: number, falseCallsToPeople: number }`; both lists sorted by score, high first.
  - `verdict(board, threshold) → 'to-people' | 'cleared' | 'missed'` (`missed` = a real defect that is cleared).
  - `summary(result) → { withAi: string, missed: string, cleared: string }`.

The boards (fixed: the tests and the spec's counts depend on these scores). `seed` and `note` are the builder's;
notes are one plain sentence saying what is really there, and B09's and B15's are the spec's own:

| id | kind | scene | score | aoiCall |  | id | kind | scene | score | aoiCall |
|---|---|---|---|---|---|---|---|---|---|---|
| B01 | dust | chip | 9 | Foreign material | | B13 | ink | chip | 14 | Foreign material |
| B02 | shift | chip | 24 | Off position | | B14 | glare | chip | 3 | Excess solder |
| B03 | bridge | leads | 97 | Possible bridge | | B15 | bridge (`glare: true`) | leads | 62 | Possible bridge |
| B04 | glare | chip | 7 | Excess solder | | B16 | dust | leads | 18 | Foreign material |
| B05 | ink | chip | 5 | Foreign material | | B17 | shift | chip | 33 | Off position |
| B06 | missing | chip | 99 | Missing part? | | B18 | missing | chip | 93 | Missing part? |
| B07 | dust (a fibre across two leads) | leads | 41 | Possible bridge | | B19 | glare | leads | 22 | Possible bridge |
| B08 | shift | chip | 11 | Off position | | B20 | ink | chip | 2 | Foreign material |
| B09 | glare (between two leads) | leads | 56 | Possible bridge | | B21 | tombstone (barely lifted) | chip | 71 | Part lifted? |
| B10 | tombstone | chip | 95 | Part lifted? | | B22 | dust | chip | 12 | Foreign material |
| B11 | dust | chip | 4 | Foreign material | | B23 | shift | chip | 6 | Off position |
| B12 | shift | chip | 47 | Off position | | B24 | glare | chip | 15 | Excess solder |

B09 note: "Glare between two leads looks like a bridge. The leads are fine." B15 note: "A real bridge, but small and
half hidden by glare, so the AI is less sure."

- [ ] **Step 1: Write the failing tests** in `scripts/lib/inspection-demo.test.mjs`

```js
import { BOARDS, KIND_NAMES, truthLabel } from '../../demos/inspection/boards.js';
import { review, verdict, summary } from '../../demos/inspection/review.js';
const at = (t) => review(BOARDS, t);
const byId = (id) => BOARDS.find((b) => b.id === id);

test('24 boards: 6 real defects and 18 false calls of the listed kinds', () => {
  // ids B01..B24 in order; counts per kind: bridge 2, missing 2, tombstone 2, dust 5, glare 5, shift 5, ink 3;
  // truth is 'real' exactly for bridge, missing, tombstone; every board has a non-empty aoiCall, note and a finite seed
});
test('scores are distinct integers 0-99 and follow the score rules', () => {
  // real: four >= 85, one in 55-64, one in 65-79; false calls: one glare in 50-59, three in 30-49, the rest < 30
});
test('scenes: bridges on leads; missing, tombstone, shift, ink on a chip; dust and glare on both', () => {});
test('truth labels', () => {
  assert.equal(truthLabel(byId('B03')), 'Real: solder bridge');
  assert.equal(truthLabel(byId('B01')), 'False call: dust');
  assert.equal(truthLabel(byId('B02')), 'False call: small shift');
});
test('the five slider settings give the spec counts', () => {
  const counts = (t) => { const r = at(t); return [r.toPeople.length, r.cleared.length, r.missed]; };
  assert.deepEqual(counts(0), [24, 0, 0]);
  assert.deepEqual(counts(50), [7, 17, 0]);
  assert.deepEqual(counts(60), [6, 18, 0]);
  assert.deepEqual(counts(65), [5, 19, 1]);
  assert.deepEqual(counts(100), [0, 24, 6]);
  assert.equal(at(50).falseCallsCleared, 17);
  assert.equal(at(50).falseCallsToPeople, 1);
});
test('every setting splits all 24 boards once, sorted high to low', () => {
  // for t = 0, 5, ..., 100: ids of toPeople + cleared are all 24 exactly once; toPeople scores >= t, cleared < t;
  // both lists descending by score; caught + missed === 6; falseCallsCleared + falseCallsToPeople === 18
});
test('a threshold given as a string works like the number', () => assert.deepEqual(at('50'), at(50)));
test('verdicts', () => {
  assert.equal(verdict(byId('B09'), 50), 'to-people');
  assert.equal(verdict(byId('B09'), 60), 'cleared');
  assert.equal(verdict(byId('B15'), 65), 'missed');
  assert.equal(verdict(byId('B15'), '60'), 'to-people');
});
test('summary text, including the ends of the slider and missed defects', () => {
  assert.deepEqual(summary(at(50)), { withAi: 'With an AI re-check: people check 7',
    missed: 'Real defects missed: 0 of 6', cleared: 'The AI cleared 17 boards, all false calls' });
  assert.deepEqual(summary(at(65)), { withAi: 'With an AI re-check: people check 5',
    missed: 'Real defects missed: 1 of 6', cleared: 'The AI cleared 19 boards: 18 false calls and 1 real defect' });
  assert.equal(summary(at(0)).withAi, 'With an AI re-check: people check all 24');
  assert.equal(summary(at(0)).cleared, 'The AI cleared no boards');
  assert.equal(summary(at(100)).withAi, 'With an AI re-check: people check none');
  assert.equal(summary(at(100)).cleared, 'The AI cleared 24 boards: 18 false calls and 6 real defects');
  assert.equal(summary(at(3)).cleared, 'The AI cleared 1 board, a false call');
});
```

Fill in the bodies of the tests written with comments, asserting exactly what the comment says.

- [ ] **Step 2: Run them to verify they fail**

Run: `node --test scripts/lib/inspection-demo.test.mjs`
Expected: FAIL, cannot find module `demos/inspection/boards.js`.

- [ ] **Step 3: Implement `boards.js` and `review.js`** with the table above and the Interfaces signatures.
`review` coerces the threshold with `Number()`; `summary` reads only the result (total = toPeople + cleared,
real total = caught + missed).

- [ ] **Step 4: Run them to verify they pass**

Run: `node --test scripts/lib/inspection-demo.test.mjs`
Expected: PASS, 9 tests.

- [ ] **Step 5: Commit**

```bash
git add demos/inspection/boards.js demos/inspection/review.js scripts/lib/inspection-demo.test.mjs
git commit -m "Inspection demo: the 24 boards and the review rule" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Drawing the boards

**Files:**
- Create: `demos/inspection/draw.js`
- Test: `scripts/lib/inspection-demo.test.mjs` (append)

**Interfaces:**
- Consumes: `BOARDS`, `Board` from Task 1.
- Produces:
  - `describe(board): string` — `"Board B07: …"`, what is drawn, in plain words; no `"`, `<` or `&`.
  - `aoiBox(board): [x, y, w, h]` — the AOI's flagged area in the 160×120 viewBox.
  - `boardSvg(board, { size = 96, box = false } = {}): string` — `<svg width="${size}" height="${size * 0.75}"
    viewBox="0 0 160 120" role="img" aria-label="${describe(board)}">…</svg>`; with `box: true` it adds the AOI box
    as a dashed rect (`stroke-dasharray`) at `aoiBox(board)`.

Drawing (from the spec): green solder mask, silver pads and joints, dark part bodies, white silkscreen. Scene `chip`:
a two-terminal part on two pads; scene `leads`: a row of IC leads on pads with the body edge. Defects and look-alikes
drawn on top: bridge = silver blob joining two leads; missing = two bare pads with grey paste; tombstone = part on
its end on one pad, with a shadow (B21 barely lifted); dust = grey fibre or speck (B07 a fibre across two leads);
glare = soft white highlight (B09 between two leads; also over B15's bridge); shift = part offset a few px, still on
both pads; ink = white smudge near a pad. A seeded random function (`seed`) picks small variations (position,
rotation 0/90°, part type, tint) so the same board always draws the same picture. Compute the drawing and the AOI box
from one layout so the box always surrounds the flagged spot.

- [ ] **Step 1: Write the failing tests** (append)

```js
import { boardSvg, aoiBox, describe as describeBoard } from '../../demos/inspection/draw.js';
const WORDS = { bridge: /solder/, missing: /no part/, tombstone: /on its end/, dust: /dust|fibre/,
  glare: /glare|reflection/, shift: /shifted/, ink: /ink/ };

test('drawing is deterministic and every board looks different', () => {
  // for each board boardSvg(b) === boardSvg(b); new Set(BOARDS.map((b) => boardSvg(b))).size === 24
});
test('every board SVG has the viewBox, size, role and its description', () => {
  // starts with '<svg'; contains 'viewBox="0 0 160 120"', 'role="img"', `aria-label="${describeBoard(b)}"`,
  // 'width="96"' and 'height="72"'; boardSvg(b, { size: 320 }) contains 'width="320"' and 'height="240"'
});
test('board SVGs carry no id attributes and no NaN or undefined', () => {
  // for each board and both box settings: no /\sid=/, no 'NaN', no 'undefined'
});
test('the AOI box sits inside the picture and only shows when asked', () => {
  // aoiBox(b): 4 finite numbers, x >= 0, y >= 0, x + w <= 160, y + h <= 120, w >= 16, h >= 16;
  // boardSvg(b, { box: true }) includes 'stroke-dasharray' and the box's x and y; boardSvg(b) does not include 'stroke-dasharray'
});
test('descriptions name the board and what is drawn', () => {
  // starts with `Board ${b.id}: `; matches WORDS[b.kind]; has no '"', '<' or '&'
});
```

- [ ] **Step 2: Run to verify the new tests fail**

Run: `node --test scripts/lib/inspection-demo.test.mjs`
Expected: FAIL, cannot find module `demos/inspection/draw.js`.

- [ ] **Step 3: Implement `draw.js`** per the Interfaces and the drawing notes. Seeded random: mulberry32 or
similar, inside the module. Round coordinates to one decimal so strings stay stable.

- [ ] **Step 4: Run to verify all pass**

Run: `node --test scripts/lib/inspection-demo.test.mjs`
Expected: PASS, 14 tests.

- [ ] **Step 5: Commit** (the pictures are looked at in the browser in Task 3, Step 6)

```bash
git add demos/inspection/draw.js scripts/lib/inspection-demo.test.mjs
git commit -m "Inspection demo: boards drawn in code" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: The page and its wiring

**Files:**
- Create: `demos/inspection/index.html`, `demos/inspection/ui.js`, `scripts/lib/css-motion.mjs`
- Modify: `scripts/lib/motion-css.test.mjs` (import `splitNoPreference` from `css-motion.mjs` instead of its local
  copy), `site.config.mjs` (`unlisted`, `labelled`)
- Test: `scripts/lib/inspection-demo-page.test.mjs` (new; Task 4 appends to it)

**Interfaces:**
- Consumes: `BOARDS`, `truthLabel` (Task 1), `review`, `verdict`, `summary` (Task 1), `boardSvg` (Task 2).
- Produces: `splitNoPreference(css: string) → { noPref: string, outside: string }` in `scripts/lib/css-motion.mjs`
  (moved unchanged from `motion-css.test.mjs`). Page ids: `#threshold`, `#threshold-out`, `#with-ai`, `#missed`,
  `#cleared`, `#announce`, `#boards`, `#detail`, `#detail-title`, `#detail-body`, `#detail-close`, `#real-project`.

Page, top to bottom (spec "What the visitor sees"): banner; header "Kilang Contoh · Line 3 · AOI review" with one
line that the AOI machine flagged 24 boards today and most are fine, plus the honesty line that in a real project the
scores come from a model trained on that line's own images; the controls block (sticky on phones): "Today: people
re-check all 24", `#with-ai`, `#missed` (a warning style when above 0; the words already say it), `#cleared`, the
slider with its label and `#threshold-out`, and one short line under it that 50 keeps a safety margin and a real
line sets it with its quality team on images held out from training; the `<ol
id="boards">` list; `<dialog id="detail" aria-labelledby="detail-title">`; `#real-project` "How a real project works"
with the spec's four points and links "See the case study" (`../../index.html#work`) and "Talk about your line"
(`../../index.html#contact`); `<noscript>` saying the demo needs JavaScript; `<script type="module" src="ui.js">`.
The static HTML carries the default (50) summary text, so the page reads right before the script runs. Look: dark
grey page, light text, system sans, `ui-monospace` for numbers (spec "Look").

`ui.js`: render rows sorted by score, each a `<li>` with a `<button type="button" data-id>` holding
`boardSvg(board)`, the AOI call, the score (number and bar), `truthLabel`, and the verdict word ("To people",
"Cleared", "Missed"); an `aria-hidden` cut line between the last to-people row and the first cleared one. On slider
`input`: update `#threshold-out`, `aria-valuetext` ("50 percent"), the three summary lines and the rows; copy the
summary into `#announce` (`aria-live="polite"`, visually hidden) only after 400 ms without input. A row opens the
dialog with `showModal()`: `boardSvg(board, { size: 320, box: true })`, AOI call, score, truth, note; Esc and
`#detail-close` close it and focus returns to that row's button.

- [ ] **Step 1: Write the failing page tests** in `scripts/lib/inspection-demo-page.test.mjs` (pattern:
`whatsapp-demo-page.test.mjs`)

```js
const PAGE = 'demos/inspection/index.html';
test('noindex, and the banner says made-up business, made-up scores and no AI', () => {
  // robots meta 'noindex'; .demo-banner text includes 'made-up business', 'made-up scores', 'no AI runs in this page';
  // the banner link href is '../../index.html#work'; the banner is not position: sticky in the page CSS
});
test('the slider has a label and the spec range', () => {
  // label[for="threshold"]; #threshold type range, min "0", max "100", step "5", value "50"
});
test('the parts the UI wires up exist', () => {
  // all Produces ids above; #announce aria-live="polite"; dialog#detail aria-labelledby="detail-title";
  // script[type="module"][src="ui.js"]; <noscript> text includes 'needs JavaScript'
});
test('the static summary shows the default setting', () => {
  // #with-ai text 'With an AI re-check: people check 7'; #missed 'Real defects missed: 0 of 6'
});
test('the real-project section links to the case study and contact', () => {
  // #real-project has a[href="../../index.html#work"] and a[href="../../index.html#contact"]
});
test('nothing the demo must never have', () => {
  // findPhoneNumbers(html) is []; no 'mailto:', no '+15%', no 'Penang', no '<img', no 'fonts.googleapis', no 'http' in src attributes
});
test('motion only under prefers-reduced-motion: no-preference', () => {
  // splitNoPreference(page <style> text).outside has no /transition|animation|scroll-behavior:\s*smooth/
});
test('site.config lists the page as unlisted and labelled', () => {
  // site.unlisted includes PAGE; site.labelled[PAGE] deepEqual ['made-up business', 'made-up scores']
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test scripts/lib/inspection-demo-page.test.mjs`
Expected: FAIL, ENOENT on `demos/inspection/index.html` (and `css-motion.mjs` import).

- [ ] **Step 3: Move `splitNoPreference` into `scripts/lib/css-motion.mjs`** and import it in
`motion-css.test.mjs`. Run `node --test scripts/lib/motion-css.test.mjs`; Expected: PASS, unchanged count.

- [ ] **Step 4: Write `index.html`, `ui.js` and the two `site.config.mjs` entries.**

- [ ] **Step 5: Run the page tests and the full suite**

Run: `node --test scripts/lib/inspection-demo-page.test.mjs`; Expected: PASS, 8 tests.
Run: `npm test > <scratch>/t3.log 2>&1` (`<scratch>` = the session's scratchpad), read its tail; Expected: all tests
pass and the check passes with no new warnings.

- [ ] **Step 6: Check it in the browser pane** (check memory first: `sysctl -n vm.loadavg`,
`top -l 1 | grep PhysMem`). `preview_start {name: "preview"}`, open `/visionforge/demos/inspection/`:
  - at 320×640 and at desktop width: nothing overflows sideways; the controls stay in view while the list scrolls on
    the phone size;
  - slider to 65: "people check 5", "Real defects missed: 1 of 6", B15 says "Missed" and sits below the cut line;
    to 0 and 100: the summary reads as in Task 1;
  - the pictures: every defect and look-alike is recognisable at 96 px and in the dialog, and matches its truth
    label and description (fix `draw.js` and re-run Task 2's tests if not);
  - keyboard: Tab to a row, Enter opens the dialog with the boxed board, Esc closes it and focus is back on that row;
  - no console errors; no network requests other than the page's own files.
Fix what fails, re-run Step 5.

- [ ] **Step 7: Commit**

```bash
git add demos/inspection/index.html demos/inspection/ui.js demos/inspection/draw.js scripts/lib/css-motion.mjs scripts/lib/motion-css.test.mjs scripts/lib/inspection-demo-page.test.mjs site.config.mjs
git commit -m "Inspection demo: the page, slider, board list and detail view" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Home page links and the copy guard

**Files:**
- Modify: `index.html` (card 01 "Industrial Vision Systems", about line 378; the "Defect Classification
  Improvement" package card, about line 702), `site.config.mjs` (`overclaims`)
- Test: `scripts/lib/inspection-demo-page.test.mjs` (append)

**Interfaces:**
- Consumes: the page from Task 3; `site.overclaims`.

Link markup, the classes of card 02's "3D & 4D prices and real results →":
`<a href="demos/inspection/" target="_blank" rel="noopener noreferrer" class="mono-label mt-5 self-start underline
decoration-ember decoration-2 underline-offset-4 hover:decoration-ink">Try the inspection demo →</a>` — in card 01
right after its tags `div`; in the package card right after its `<ul>` (with `mt-6` instead of `mt-5`).

- [ ] **Step 1: Write the failing tests** (append)

```js
test('the home page links the demo from card 01 and the defect classification package', () => {
  // in index.html: the article whose h3 is 'Industrial Vision Systems' and the article whose h4 is
  // 'Defect Classification Improvement' each contain one a[href="demos/inspection/"] with text
  // 'Try the inspection demo →', target "_blank", rel "noopener noreferrer"; exactly 2 such links on the page;
  // the case-study article (h3 containing 'AOI Defect Classification') has none
});
test('the page and its scripts avoid the overclaims', () => {
  // site.overclaims[PAGE] deepEqual ['guaranteed', 'never misses', 'zero escapes', '100% accurate', '+15%',
  //   'production-ready', 'production ready'];
  // for index.html, boards.js, review.js, draw.js, ui.js of the demo: lower-cased text includes none of them
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test scripts/lib/inspection-demo-page.test.mjs`
Expected: FAIL on the home links and the missing `overclaims` entry; the 8 Task 3 tests still pass.

- [ ] **Step 3: Add the two links and the `overclaims` entry.**

- [ ] **Step 4: Run the tests, the copy check and the full suite**

Run: `node --test scripts/lib/inspection-demo-page.test.mjs`; Expected: PASS, 10 tests.
Run: `node scripts/copy-diff.mjs index.html`; Expected: `copy-diff: no missing text`.
Run: `git diff index.html`; Expected: only the two added links.
Run: `npm test > <scratch>/t4.log 2>&1` (`<scratch>` = the session's scratchpad, outside the repo), read its tail;
Expected: all tests pass, the check passes.

- [ ] **Step 5: Check the home page in the browser pane** at 320 px and desktop: both links show under their cards,
open the demo in a new tab, and card 01's tags and link don't crowd at 320 px.

- [ ] **Step 6: Commit**

```bash
git add index.html site.config.mjs scripts/lib/inspection-demo-page.test.mjs
git commit -m "Inspection demo: links from the home page and the copy guard" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
