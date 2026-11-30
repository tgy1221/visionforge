# Viewfinder Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild every page of the Vision Forge site in the approved "Viewfinder" look (C1) on one shared system of tokens, components and scripts, with all current copy kept.

**Architecture:** Design tokens live in one module that feeds Tailwind and a contrast test. Shared components and motion states live in `src/tailwind.css`. Two small browser modules (`assets/scene.js` for the point-cloud viewfinder, `assets/site.js` for reveals, bar, menu, statement and progress) sit on pure, unit-tested cores (`assets/scene-core.js`, `assets/site-core.js`). Pages are rebuilt one at a time on a branch, guarded by a copy-diff tool and the existing `check.mjs`, then a final legacy check and token removal lock the migration in.

**Tech Stack:** Static HTML, Tailwind CSS 3.4.17 (build-time), vanilla ES modules, canvas 2D, node:test, node-html-parser, @resvg/resvg-js, GitHub Pages via Actions.

**Spec:** `docs/superpowers/specs/2026-11-30-viewfinder-redesign-design.md`

## Global Constraints

- Work on branch `redesign-viewfinder`; nothing merges to `main` (which deploys) until every page is done, and the push to `main` waits for Yuan's go-ahead.
- `npm test` (unit tests + build + check) must pass at the end of every task.
- No copy rewrite: every current sentence, price, metric, link, anchor, FAQ answer, page title, meta description, OG/Twitter text and JSON-LD stays. Allowed differences are listed per task.
- Write all text in normal case in the HTML; uppercase looks come from CSS `text-transform` only. (`check.mjs` matches the labels "Research-grade" and "Illustrative example" case-sensitively, and screen readers spell out all-caps.)
- Colours: `ink #0B0B0C`, `ink-2 #141416`, `line #222225`, `paper #ECE9E2`, `bone #F2F0EB`, `mute #8D8A84`, `mute-paper #625D55`, `ember #FF5B1F`, `unlit #857F74`. Ember is never text on paper.
- Fonts: one stylesheet link on every page, exactly
  `https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..800&family=JetBrains+Mono:wght@400;500&display=swap`.
  Inter, Manrope and Newsreader are gone when the plan is done.
- Square corners (radius 0) and 1px hairlines; no gradient text, no glassy rounded cards, no emoji icons.
- The compiled `assets/tailwind.css` link stays the last element in `<head>`.
- Motion: ≤30 fps, stops off-screen and in hidden tabs, still frame / no motion under `prefers-reduced-motion`, DPR capped at 2, at most one scene canvas per page, ≤3,600 points.
- Public repo: the git hooks block private names; never name the reference site behind the physical-AI page or the AOI case-study company. Facts: PhD candidate (Monash), CMU AirLab visiting scholar, ECCV 2026 + AAAI 2026, Malaysia & USA, tguanyuan@gmail.com.
- Yuan's Mac is memory-starved: no headless Chrome. Visual checks use the app's built-in browser on `npm run preview` (http://localhost:4001/visionforge/). Check `sysctl -n vm.loadavg` before heavy steps.

## Review Focus

1. **Copy lost while rebuilding markup** (a price, a FAQ answer, a metric silently dropped) → every page task runs `node scripts/copy-diff.mjs <page>` and expects only that task's listed allowed differences.
2. **Content hidden without JavaScript or with reduced motion** (reveal and statement states stuck invisible) → Task 3's `motion-css.test.mjs` pins hidden states to `.js` + `prefers-reduced-motion: no-preference`; page tasks verify with the `js` class removed.
3. **Phones at 390px** (wide uppercase headlines forcing sideways scroll) → every page task checks `document.documentElement.scrollWidth <= innerWidth` at 390px.
4. **Animations burning CPU** (scene or the embedded 3D demo running off-screen or in a hidden tab) → Tasks 5 and 10 check `data-running` is `"0"` after scrolling away and after a `visibilitychange` to hidden.
5. **Keyboard use of the new menu** (focus lost, Esc not closing, menu link leaving it open) → Task 7 verifies open/Esc/link-click/focus-return in the browser; Task 15 repeats it on every page.

---

## Shared markup (referenced by page tasks)

Every page's body starts with this chrome; hrefs keep each page's current targets (home uses `#work`, other pages `index.html#work`, blog pages `../index.html#work`, and so on).

```html
<a href="#<main id>" class="skip-link">Skip to main content</a>
<nav class="bar" aria-label="Primary navigation" data-bar>
  <a href="<home>" class="bar-logo" aria-label="Vision Forge — home">
    <span class="logo-mark" aria-hidden="true"></span><span class="wide">Vision Forge</span>
  </a>
  <div class="bar-links mono-label"><!-- Work · Services · Physical AI · Process · Blog · FAQ (current hrefs) --></div>
  <a href="<home>#contact" class="btn btn-primary bar-cta">Book a call</a>
  <button type="button" class="bar-menu-btn mono-label" aria-expanded="false" aria-controls="site-menu">Menu</button>
  <div id="site-menu" class="menu" hidden><!-- same links + Book a call, large wide type --></div>
</nav>
```

Head, in this order: charset, viewport, title/meta (unchanged), `theme-color` `#0B0B0C`, icons, `<script>document.documentElement.classList.add('js')</script>`, the two font preconnects + the font link above, then `assets/tailwind.css` last. No `<style>` blocks. `<html>` loses the `scroll-smooth` class (CSS handles it). Scripts at the end of body: `<script type="module" src="assets/site.js"></script>` (path relative per page), plus `assets/scene.js` on pages with a scene. Each page keeps its current `<main id>` (home: `top`; others: `main`; 404 gets `id="main"`).

Data attributes used by the scripts: `data-bar` (top bar; add `data-bar="over-hero"` on home so it starts transparent), `data-reveal` (fades up once on entry), `data-statement` (paragraph whose words light up), `data-progress` (element that receives `--progress: 0..1`), `canvas[data-scene="home|physical|nosignal"]`.

---

### Task 1: Copy-diff tool and branch

**Files:**
- Create: `scripts/lib/copy-diff.mjs`, `scripts/lib/copy-diff.test.mjs`, `scripts/copy-diff.mjs`

**Interfaces:**
- Produces: `missingText(oldHtml: string, newHtml: string): string[]` — text chunks of the old page not found in the new page. CLI: `node scripts/copy-diff.mjs <path> [ref=main]` prints each missing chunk on its own line, prints `copy-diff: no missing text` when none, exits 0 either way.

- [ ] **Step 1: Create the branch and commit the spec**

```bash
git switch -c redesign-viewfinder
git add docs/superpowers/specs/2026-11-30-viewfinder-redesign-design.md docs/superpowers/plans/2026-11-30-viewfinder-redesign.md
git commit -m "docs: viewfinder redesign design and plan"
```

- [ ] **Step 2: Write the failing tests** in `scripts/lib/copy-diff.test.mjs`

```js
test('restructured markup with the same text is not missing', () => {
  const a = '<body><div><p>Two service lines.<br/>Honest pricing.</p></div></body>';
  const b = '<body><section><h2>Two service lines. <span>Honest pricing.</span></h2></section></body>';
  assert.deepEqual(missingText(a, b), []);
});
test('a dropped sentence is reported', () => {
  assert.deepEqual(missingText('<body><p>RM 4,500 per build</p><p>Kept</p></body>', '<body><p>Kept</p></body>'), ['RM 4,500 per build']);
});
test('ignores script/style text, emoji-only chunks and whitespace/entity differences', () => {
  const a = '<body><script>var x = 1</script><span>⚙️</span><p>Malaysia &amp; USA</p></body>';
  assert.deepEqual(missingText(a, '<body><p>Malaysia  &  USA</p></body>'), []);
});
test('text-transform is not a difference: case of the new text must match exactly', () => {
  assert.deepEqual(missingText('<body><p>Research-grade</p></body>', '<body><p>RESEARCH-GRADE</p></body>'), ['Research-grade']);
});
```

- [ ] **Step 3: Run** `node --test scripts/lib/copy-diff.test.mjs` — expected: FAIL (module not found).

- [ ] **Step 4: Implement `missingText`** with node-html-parser: collect text nodes under `<body>` (skip `script`, `style`, `noscript`), decode entities, collapse whitespace, drop chunks with fewer than 3 letters; a chunk is missing when it is not a substring of the new page's whole normalised body text. Implement the CLI with `git show <ref>:<path>` for the old version.

- [ ] **Step 5: Run** `node --test scripts/lib/copy-diff.test.mjs` — expected: 4 pass. Then `node scripts/copy-diff.mjs index.html` — expected: `copy-diff: no missing text`.

- [ ] **Step 6: Commit** — `git add scripts/copy-diff.mjs scripts/lib/copy-diff.*` · `feat: copy-diff tool to guard copy during the redesign`

---

### Task 2: Design tokens, contrast test, Tailwind config

**Files:**
- Create: `scripts/lib/tokens.mjs`, `scripts/lib/contrast.mjs`, `scripts/lib/contrast.test.mjs`
- Modify: `tailwind.config.js`

**Interfaces:**
- Produces: `colors` (object of the nine Global Constraints colours, keys `ink`, `ink-2`, `line`, `paper`, `bone`, `mute`, `mute-paper`, `ember`, `unlit`), `contrastPairs: Array<[fg: string, bg: string, min: number]>` from `scripts/lib/tokens.mjs`; `contrastRatio(a: string, b: string): number` from `scripts/lib/contrast.mjs`.
- Tailwind classes available afterwards: `bg-ink`, `bg-ink-2`, `border-line`, `bg-paper`, `text-bone`, `text-mute`, `text-mute-paper`, `bg-ember`, `text-ember`, `text-unlit`, `font-sans` (Archivo), `font-mono` (JetBrains Mono).

- [ ] **Step 1: Write the failing tests** in `scripts/lib/contrast.test.mjs`

```js
test('black on white is 21:1', () => assert.equal(Math.round(contrastRatio('#000000', '#FFFFFF') * 10) / 10, 21));
test('order does not matter', () => assert.equal(contrastRatio('#0B0B0C', '#FF5B1F'), contrastRatio('#FF5B1F', '#0B0B0C')));
test('every token pair meets its minimum', () => {
  for (const [fg, bg, min] of contrastPairs) assert.ok(contrastRatio(colors[fg], colors[bg]) >= min, `${fg} on ${bg}`);
});
test('ember on paper is below text contrast (stays a fill colour)', () => assert.ok(contrastRatio(colors.ember, colors.paper) < 4.5));
```

`contrastPairs` (min 4.5 unless noted): bone/ink, bone/ink-2, mute/ink, mute/ink-2, ink/paper, mute-paper/paper, ember/ink, ink/ember, unlit/paper (3).

- [ ] **Step 2: Run** `node --test scripts/lib/contrast.test.mjs` — expected: FAIL (modules not found).
- [ ] **Step 3: Implement** `contrastRatio` with the WCAG 2.x relative-luminance formula; write `tokens.mjs`.
- [ ] **Step 4: Run** the test — expected: 4 pass.
- [ ] **Step 5: Update `tailwind.config.js`**: import `colors` from `./scripts/lib/tokens.mjs`; `ink` becomes `{ DEFAULT, 2, 950, 900, 800, 700 }` (old steps kept until Task 14), other new tokens added, old `accent`/`amber` kept until Task 14; `fontFamily.sans` = `['Archivo', 'system-ui', 'sans-serif']`, `mono` unchanged, `display`/`serif` kept until Task 14; `content` adds `'./assets/**/*.js'`.
- [ ] **Step 6: Run** `npm test` — expected: pass (old pages still build).
- [ ] **Step 7: Commit** — `feat: viewfinder colour tokens with contrast test`

---

### Task 3: Shared components and motion CSS

**Files:**
- Modify: `src/tailwind.css`
- Create: `scripts/lib/motion-css.test.mjs`

**Interfaces:**
- Produces (component classes, all in `src/tailwind.css`): `.wide` (font-stretch 125%), `.semi-wide` (112%), `.mono-label` (JetBrains Mono 11–12px, uppercase via CSS, tracking .14em), `.btn`, `.btn-primary` (ember fill, ink text), `.btn-ghost` (1px bone outline → bone fill on hover; `.btn-ghost-ink` variant for paper), `.bar` + `.bar-logo` + `.logo-mark` + `.bar-links` + `.bar-cta` + `.bar-menu-btn` + `.menu`, `.is-solid` (bar state), `.section-index` (mono label with 1px hairline above), `.readout` (styles a `<dl>`), `.hairline-grid` (1px gaps over `line`/`ink`), `.brackets` (four ember corners via background gradients), `.brackets-hover` (corners on hover/focus-within), `.lockon` (brackets that animate in once revealed), `.viewfinder` (frame corners on a panel), `.statement`, `.prose-vf`, `.footer`, `.skip-link` (restyled: ember, square). State classes set by scripts: `.is-in` (revealed), `.is-lit` (statement word), `.is-solid`, `.menu-open` (on `<html>`).
- Base layer: body `bg-ink text-bone font-sans`, `::selection` ember/ink, `:focus-visible` 2px ember outline offset 2px, `html { scroll-padding-top: 4rem }`, smooth scroll only under `prefers-reduced-motion: no-preference`.

- [ ] **Step 1: Write the failing test** `scripts/lib/motion-css.test.mjs`: read `src/tailwind.css`, take the text of every `@media (prefers-reduced-motion: no-preference)` block, and assert:

```js
test('hidden reveal state exists only inside no-preference and under .js', () => {
  assert.match(noPref, /\.js \[data-reveal\]:not\(\.is-in\)\s*\{[^}]*opacity:\s*0/);
  assert.doesNotMatch(outside, /\[data-reveal\][^{]*\{[^}]*opacity:\s*0/);
});
test('unlit statement words are dimmed only inside no-preference and under .js', () => {
  assert.match(noPref, /\.js \[data-statement\] span:not\(\.is-lit\)\s*\{[^}]*color:/);
  assert.doesNotMatch(outside, /\[data-statement\] span[^{]*\{[^}]*color:/);
});
```

- [ ] **Step 2: Run** `node --test scripts/lib/motion-css.test.mjs` — expected: FAIL.
- [ ] **Step 3: Write the components** in `src/tailwind.css` (`@layer base` / `@layer components`; reveal/statement hidden states in a plain `@media (prefers-reduced-motion: no-preference)` block outside layers). Reveal = opacity 0 + translateY(24px) → visible over .8s; statement words unlit colour `unlit`, lit `ink`. Mockup values for sizes and spacing: `.superpowers/brainstorm/51109-1796056194/content/look-c-v2.html`, section C1.
- [ ] **Step 4: Run** the test — expected: 2 pass. Run `npm test` — expected: pass with no Tailwind warnings. (Rules in `@layer components` are only emitted once a page or script in `content` uses the class, which is why Task 2 added `./assets/**/*.js`; they show up in the compiled CSS from Task 7 on.)
- [ ] **Step 5: Commit** — `feat: viewfinder components and motion CSS`

---

### Task 4: Scene core (pure, tested)

**Files:**
- Create: `assets/scene-core.js`, `scripts/lib/scene-core.test.mjs`

**Interfaces:**
- Produces from `assets/scene-core.js`:
  - `rng(seed: number): () => number` (deterministic, e.g. mulberry32)
  - `sampleBottle(n, { x, z, scale }, rand)`, `sampleBox(n, { x, z, w, h }, rand)`, `sampleSphere(n, { x, z, r }, rand)`: `Array<[x, y, z]>`, objects stand on the floor at y = −1
  - `scanHeight(t: number): number` — sweeps −1.05 → 1.05 over 4.2 s, holds to 6 s, repeats (period 6 s)
  - `STILL_T = 4.6` (fully scanned)
  - `timecode(t: number): string` — `HH:MM:SS:FF` at 30 fps, e.g. `timecode(6.5) === '00:00:06:15'`
  - `projector({ width, height, yaw, pitch, dist, zoom, cx, cy }): ([x, y, z]) => [sx, sy]`
  - `bounds(points2d): [x0, y0, x1, y1]`
  - `isDetected(group: { top: number }, scanY: number): boolean` — `scanY > top + 0.02`
  - `PRESETS`: `home` (bottle `BOTTLE 0.98`, box `BOX 0.96`, ball `BALL 0.93`; detections on; viewfinder on), `physical` (bottle only, contact markers on, no detections, viewfinder on), `nosignal` (no objects, viewfinder on, label `NO SIGNAL`). Each preset: `{ groups: Array<{ label, sample }>, detections, contacts, viewfinder, layout: { cxF, cyF, zoom, dist } }` where `sample(rand)` returns that group's points.

- [ ] **Step 1: Write the failing tests**

```js
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`);
test('scan sweeps, holds, repeats', () => {
  near(scanHeight(0), -1.05); near(scanHeight(4.2), 1.05);
  near(scanHeight(5.5), 1.05); near(scanHeight(6), -1.05);
});
test('still frame is fully scanned', () => near(scanHeight(STILL_T), 1.05));
test('timecode', () => { assert.equal(timecode(0), '00:00:00:00'); assert.equal(timecode(6.5), '00:00:06:15'); assert.equal(timecode(3661), '01:01:01:00'); });
test('samplers are deterministic and stand on the floor', () => {
  const a = sampleBottle(500, { x: 0, z: 0, scale: 1 }, rng(1)), b = sampleBottle(500, { x: 0, z: 0, scale: 1 }, rng(1));
  assert.deepEqual(a, b); assert.ok(a.every(([, y]) => y >= -1 && y <= 1));
});
test('presets stay within the point budget', () => {
  for (const [name, p] of Object.entries(PRESETS)) {
    const n = p.groups.reduce((s, g) => s + g.sample(rng(7)).length, 0);
    assert.ok(n <= 3600, `${name} has ${n}`);
  }
});
test('nosignal has no objects; home has three labelled detections', () => {
  assert.equal(PRESETS.nosignal.groups.length, 0);
  assert.deepEqual(PRESETS.home.groups.map((g) => g.label), ['BOTTLE 0.98', 'BOX 0.96', 'BALL 0.93']);
});
test('detection appears only once the band passes the top', () => {
  assert.equal(isDetected({ top: 0.4 }, 0.41), false); assert.equal(isDetected({ top: 0.4 }, 0.43), true);
});
```

- [ ] **Step 2: Run** `node --test scripts/lib/scene-core.test.mjs` — expected: FAIL.
- [ ] **Step 3: Implement** `assets/scene-core.js` (no DOM access). Sampling maths may follow `assets/physical-ai.js` and the mockup's `bottle/box/sphere`.
- [ ] **Step 4: Run** — expected: 7 pass.
- [ ] **Step 5: Commit** — `feat: tested scene core for the viewfinder animation`

---

### Task 5: Scene module, live on the physical-AI hero

**Files:**
- Create: `assets/scene.js`
- Modify: `physical-ai.html` (hero canvas + script tag only)
- Delete: `assets/physical-ai.js`

**Interfaces:**
- Consumes: everything from Task 4.
- Produces: `mountScene(canvas: HTMLCanvasElement, presetName: string): void`; on import, mounts every `canvas[data-scene]`. Sets `canvas.dataset.running` to `"1"`/`"0"`.

- [ ] **Step 1: Implement `assets/scene.js`**, keeping every guarantee of `assets/physical-ai.js`: 30 fps cap (`FRAME_MS = 1000/30`), IntersectionObserver using the newest entry, `visibilitychange`, reduced motion → one frame at `STILL_T`, ResizeObserver, pixel-density re-arm, DPR ≤ 2, batched fills. Draws: floor dot grid, pending/captured/band points (pending `rgba(120,116,108,.45)`, captured bone at .85, band ember), detections (ember corner brackets 12px, padded 10px, mono 10px label on an ember tag), viewfinder (bone corners inset 24px, `REC  <timecode>`, ember dot blinking at 1 Hz — solid under reduced motion, `CAM 01 · 4D · 30 FPS` right-aligned), contact markers in ember for `physical`, centred mono `NO SIGNAL` for `nosignal`. Canvas text uses `"JetBrains Mono"`.
- [ ] **Step 2: Swap the physical-AI hero**: canvas gets `data-scene="physical"` (keep `id="pai-hero"`, `aria-hidden="true"`), script tag → `assets/scene.js`; delete `assets/physical-ai.js`.
- [ ] **Step 3: Run** `npm test` — expected: pass.
- [ ] **Step 4: Verify in the built-in browser** (`npm run preview`, open `/visionforge/physical-ai.html`): scan sweeps, contact markers show after the band passes, viewfinder text renders in mono; `document.getElementById('pai-hero').dataset.running` is `"1"` on screen, `"0"` after `scrollTo(0, 99999)`; after `Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))` it is `"0"`.
- [ ] **Step 5: Commit** — `feat: shared viewfinder scene module; physical-AI hero uses it`

---

### Task 6: Site core (pure, tested)

**Files:**
- Create: `assets/site-core.js`, `scripts/lib/site-core.test.mjs`

**Interfaces:**
- Produces: `splitWords(text: string): string[]` (whitespace-separated, no empties); `litCount(progress: number, total: number): number` (`round(clamp01(progress) * total)`); `statementProgress(top: number, height: number, vh: number): number` (`clamp01((0.8*vh - top) / (height + 0.3*vh))`); `sectionProgress(top: number, height: number, vh: number): number` (`clamp01((vh - top) / (height + vh))`).

- [ ] **Step 1: Write the failing tests**

```js
test('splitWords', () => assert.deepEqual(splitWords('  Two  lines.\nHonest pricing. '), ['Two', 'lines.', 'Honest', 'pricing.']));
test('litCount clamps', () => { assert.equal(litCount(-1, 10), 0); assert.equal(litCount(0.55, 10), 6); assert.equal(litCount(2, 10), 10); });
test('statement starts unlit below the fold and ends lit above it', () => {
  assert.equal(statementProgress(1000, 300, 800), 0); assert.equal(statementProgress(-400, 300, 800), 1);
});
test('section progress runs 0 → 1 across the viewport', () => {
  assert.equal(sectionProgress(800, 400, 800), 0); assert.equal(sectionProgress(-400, 400, 800), 1);
});
```

- [ ] **Step 2: Run** `node --test scripts/lib/site-core.test.mjs` — expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — expected: 4 pass.
- [ ] **Step 5: Commit** — `feat: tested helpers for statement and section progress`

---

### Task 7: Site module (reveal, bar, menu, statement, progress)

**Files:**
- Create: `assets/site.js`
- Modify: `physical-ai.html` (add the shared chrome from "Shared markup" and the `site.js` script tag, nothing else yet)

**Interfaces:**
- Consumes: Task 6 helpers; data attributes from "Shared markup".
- Behaviour:
  - `[data-reveal]` gets `.is-in` once 20% visible (IntersectionObserver, then unobserve).
  - `[data-bar]` gets `.is-solid` when `scrollY > 8`; a bar with `data-bar="over-hero"` is transparent until then, any other is always solid.
  - Menu button toggles `#site-menu[hidden]`, `aria-expanded` and `<html>.menu-open` (locks scroll). Opening focuses the first menu link. Esc or a menu link click closes it, and focus returns to the button. Resizing to ≥768px closes it.
  - `[data-statement]` text is replaced by one `<span>` per `splitWords` word (joined by spaces), and `.is-lit` is set on the first `litCount(statementProgress(...))` spans on scroll (rAF-throttled, passive listener).
  - `[data-progress]` gets `style.setProperty('--progress', sectionProgress(...))`.
  - Under reduced motion all words get `.is-lit`, `--progress` is set to 1, and no scroll listener is attached.

- [ ] **Step 1: Implement `assets/site.js`.**
- [ ] **Step 2: Add the shared chrome to `physical-ai.html`** (replace its current nav; keep all link targets).
- [ ] **Step 3: Run** `npm test` — expected: pass. Run `node scripts/copy-diff.mjs physical-ai.html` — expected: no missing text.
- [ ] **Step 4: Verify in the built-in browser** at 390px (`resize_window` mobile, then reset to desktop): Menu opens and focuses its first link; Esc closes and focus is back on Menu; clicking a menu link closes it; at desktop width the links show inline and Menu is hidden; the bar turns solid after scrolling.
- [ ] **Step 5: Commit** — `feat: site module with sticky bar, mobile menu and reveals`

---

### Task 8: Home, part 1 — head, chrome, hero, spec strip, credentials

**Files:**
- Modify: `index.html` (head; nav; hero section; stats; credentials section; remove its `<style>` block, moving anything still needed into `src/tailwind.css`; replace the inline bottom script with `assets/site.js` + `assets/scene.js`)

- [ ] **Step 1: Rebuild** per the spec's Home table rows 1–3:
  - **Hero:** ink, full width, `canvas[data-scene="home"]` (aria-hidden), bar with `data-bar="over-hero"`.
  - **Bottom-left:** mono kicker, then the h1 with today's exact words, "Computer vision and AI engineering, built by researchers.", with "built by researchers." wrapped in `<span class="text-ember">`. Then the two hero paragraphs (unchanged), then the buttons "Book a Discovery Call →" and "View Selected Work".
  - **Bottom-right:** `<dl class="readout">` with Available / Q1 2027 · Malaysia & USA, Published / ECCV · AAAI 2026, Based / Selangor · Pittsburgh.
  - **Spec strip:** the four stats.
  - **Credentials:** a mono row; keep its sr-only `h2`.
  - The scene's `layout` must keep objects clear of the copy at 390px: on narrow canvases, raise `cyF` and stack the copy below.
- [ ] **Step 2: Run** `npm test` — expected: pass (check enforces skip link, nav label, section headings, anchors).
- [ ] **Step 3: Run** `node scripts/copy-diff.mjs index.html` — expected missing chunks: exactly one, the old badge line "Now accepting Q1 2027 engagements · Malaysia & USA" (its facts now sit in the readout).
- [ ] **Step 4: Verify in the built-in browser** at desktop and 390px:
  - Detection boxes lock on after the scan.
  - No object sits under the h1.
  - `scrollWidth <= innerWidth`.
  - With `document.documentElement.classList.remove('js')`, all content is visible.
- [ ] **Step 5: Commit** — `feat(home): viewfinder hero, spec strip and credentials`

---

### Task 9: Home, part 2 — What we solve, Selected work, founder card

**Files:**
- Modify: `index.html` ("What we solve" section; `#work` section)
- Create: `assets/founder.jpg`

- [ ] **Step 1: What we solve** (paper):
  - Section index `01 / What we solve`, then the h2 (wide).
  - The intro paragraph becomes `<p class="statement" data-statement>`.
  - The three classes go in a 3-cell hairline grid with mono indices `01`–`03` replacing the emoji.
  - Chips become mono tags; the "Physical AI data pilots →" link stays.
- [ ] **Step 2: Selected work** (ink):
  - Section index `02 / Selected work` with a `04 items` readout.
  - Three project panels, each with: mono venue line, wide title, metrics as a 4-cell `.hairline-grid` readout.
  - The AAAI panel keeps its iframe (`assets/flag4d-demo.html`, same title/loading/allow) inside a `.viewfinder` frame; keep its caption line.
  - The AOI panel stays anonymised.
- [ ] **Step 3: Founder card** (fourth item, after the three projects):
  - Make the photo with `curl -s https://tgy1221.github.io/images/own2.png -o /tmp/own2.png && sips -Z 800 -s format jpeg -s formatOptions 70 /tmp/own2.png --out assets/founder.jpg`. Expected: `stat -f%z assets/founder.jpg` < 200000.
  - Image markup: `<img src="assets/founder.jpg" alt="Portrait of Tan Guan Yuan, founder of Vision Forge" width height loading="lazy">`, shown greyscale via CSS, with a `.lockon` box labelled `Founder` (mono, uppercase via CSS).
  - Text: "PhD candidate, Monash. Visiting scholar, CMU." plus a mono link "tgy1221.github.io →" to `https://tgy1221.github.io/`.
- [ ] **Step 4: Run** `npm test` and `node scripts/copy-diff.mjs index.html` — expected: no new missing chunks beyond Task 8's; emoji are ignored by the tool.
- [ ] **Step 5: Verify in the built-in browser:**
  - Statement words light as you scroll.
  - The demo still loads and orbits.
  - The founder lock-on animates once.
  - 390px: no sideways scroll.
- [ ] **Step 6: Commit** — `feat(home): what-we-solve statement, selected work, founder card`

---

### Task 10: Embedded 3D demo — restyle and pause

**Files:**
- Modify: `assets/flag4d-demo.html`

- [ ] **Step 1: Restyle:**
  - Page background `#0B0B0C`.
  - Overlay text bone/mute in `'JetBrains Mono', ui-monospace, monospace`; no Inter.
  - Accent (`#60A5FA` uses and the `rgba(96,165,250,…)` borders) → ember `#FF5B1F`.
  - Square corners.
- [ ] **Step 2: Pause rules:**
  - Track `onScreen` with an IntersectionObserver on the renderer canvas (implicit root reports the top-level viewport for same-origin iframes), plus `document.hidden` and `prefers-reduced-motion`.
  - When not running, stop scheduling `requestAnimationFrame`. Under reduced motion, render one frame.
  - Drag-to-orbit still renders while dragging.
  - Expose `data-running` on the renderer canvas.
- [ ] **Step 3: Verify in the built-in browser** on the home page:
  - `document.querySelector('iframe[src*="flag4d"]').contentDocument.querySelector('canvas').dataset.running` is `"1"` in view and `"0"` after scrolling away.
  - Orbiting still works.
- [ ] **Step 4: Commit** — `feat: viewfinder styling and pause rules for the embedded 3D demo`

---

### Task 11: Home, part 3 — Services, Process, Why us, FAQ, CTA, Contact, footer

**Files:**
- Modify: `index.html` (sections `#services`, `#process`, why-us, `#faq`, CTA, `#contact`, footer)

- [ ] **Step 1: Rebuild:**
  - **Services** (paper): `03 / Services & pricing`; tier headers as mono labels; cards in hairline grids; prices wide; `.brackets-hover`; every price, inclusion and note unchanged.
  - **Process** (ink): `04 / Process`; four cells with `Step 01`–`04`; an ember line driven by `data-progress` (`width: calc(var(--progress) * 100%)`).
  - **Why us** (paper): 3×2 hairline grid.
  - **FAQ** (ink): same `<details>`/`<summary>`; square; a mono `+` that becomes `−` when `[open]`.
  - **CTA:** ink panel with `.viewfinder` corners.
  - **Contact** (paper): cal.com embed in a hairline frame, changed to `Cal("ui", { theme: "light", cssVarsPerTheme: { light: { "cal-brand": "#FF5B1F" } }, hideEventTypeDetails: false, layout: "month_view" })`; inline config gets `theme: "light"`.
  - **Footer:** ink, mono, hairline top.
- [ ] **Step 2: Run** `npm test` and `node scripts/copy-diff.mjs index.html` — expected: same allowed list as Task 8, nothing more.
- [ ] **Step 3: Verify in the built-in browser:**
  - The calendar loads with an ember accent.
  - FAQ opens and closes with the keyboard.
  - The anchors `#work #services #process #faq #contact` land below the bar.
  - 390px: no sideways scroll.
- [ ] **Step 4: Commit** — `feat(home): services, process, FAQ, contact and footer in the viewfinder look`

---

### Task 12: Physical-AI page

**Files:**
- Modify: `physical-ai.html` (all sections; remove its `<style>` block and the reduced-motion `!important` hack)

- [ ] **Step 1: Rebuild every section per the spec's Physical AI paragraph.** Requirements:
  - Ticker: a mono strip that wraps without motion under reduced motion.
  - Status: marks instead of colour (ready = filled bone square, research-grade = ember outline square, not offered = mute dash), words unchanged.
  - The `bottle_07` record becomes a `.readout` panel that still carries the text "Illustrative example".
  - "Published · ECCV & AAAI 2026" and "Research-grade · pilot" stay verbatim.
  - The sr-only h2s stay.
- [ ] **Step 2: Run** `npm test` — expected: pass, including the labels and overclaims rules. Run `node scripts/copy-diff.mjs physical-ai.html` — expected: no missing text.
- [ ] **Step 3: Verify in the built-in browser** at desktop and 390px (scene, ticker, no sideways scroll, js-removed visibility).
- [ ] **Step 4: Commit** — `feat(physical-ai): viewfinder layout`

---

### Task 13: Blog index, three posts, 404

**Files:**
- Modify: `blog/index.html`, `blog/ai-agency-2026.html`, `blog/aoi-defect-classification-methodology.html`, `blog/gaussian-splatting-property-showroom.html`, `404.html`
- Modify: `src/tailwind.css` (`.prose-vf` moves here from the posts' `<style>` blocks, rewritten for paper)

- [ ] **Step 1: Blog index:**
  - Ink bar, then paper.
  - A log list: hairline rows with mono date and read time, wide title, the existing summary, and `.brackets-hover`.
- [ ] **Step 2: Posts:**
  - Paper.
  - Mono category tag and date; wide h1; lede in Archivo 22px (drop `font-serif italic`).
  - `.prose-vf` body: Archivo 18px/1.7, ink links underlined, JetBrains Mono code.
  - "← Back to blog" becomes a mono link.
- [ ] **Step 3: 404:**
  - Ink; `canvas[data-scene="nosignal"]` behind the text; mono `404 · No signal` (uppercase via CSS).
  - The same h1, paragraph and three links.
  - Keep `<base href="/visionforge/">` and `noindex`. Add the skip link, `main#main` and the shared chrome.
- [ ] **Step 4: Run** `npm test`, and `node scripts/copy-diff.mjs <each page>` — expected: no missing text on all five (404's "404 · page not found" may become "404 · No signal": the only allowed difference).
- [ ] **Step 5: Verify in the built-in browser:** each page at desktop and 390px, plus a 404 by opening `/visionforge/nope` on the preview server.
- [ ] **Step 6: Commit** — `feat(blog, 404): viewfinder layouts`

---

### Task 14: Remove legacy tokens and lock the migration

**Files:**
- Create: `scripts/lib/legacy.mjs`, `scripts/lib/legacy.test.mjs`
- Modify: `scripts/check.mjs`, `tailwind.config.js`, `src/tailwind.css` (drop anything only old pages used)

**Interfaces:**
- Produces: `findLegacy(html: string): string[]` — human-readable findings.

- [ ] **Step 1: Write the failing tests**

```js
test('old font families are flagged', () => {
  assert.deepEqual(findLegacy('<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400">'), ['loads old font Inter']);
  assert.ok(findLegacy("<style>body{font-family:'Newsreader'}</style>").some((f) => f.includes('Newsreader')));
});
test('old colour classes are flagged, new ones are not', () => {
  assert.deepEqual(findLegacy('<div class="bg-ink-950 text-accent-400 hover:text-slate-300 bg-emerald-500/15 text-amber-400">'),
    ['old colour class bg-ink-950', 'old colour class text-accent-400', 'old colour class hover:text-slate-300', 'old colour class bg-emerald-500/15', 'old colour class text-amber-400']);
  assert.deepEqual(findLegacy('<div class="bg-ink bg-ink-2 text-bone border-line text-ember">'), []);
});
test('page <style> blocks are flagged', () => assert.deepEqual(findLegacy('<head><style>p{}</style></head>'), ['has a <style> block']));
```

- [ ] **Step 2: Run** `node --test scripts/lib/legacy.test.mjs` — expected: FAIL.
- [ ] **Step 3: Implement `findLegacy`:**
  - Old fonts: `Inter`, `Manrope`, `Newsreader` in font URLs or `font-family`.
  - Old colour classes: tokens matching `(^|:)(bg|text|border|from|via|to|ring|shadow|fill|stroke)-(ink-\d+|accent-\d+|amber-\d+|slate-\d+|emerald-\d+)` with an optional `/opacity`.
  - `<style>` elements.
- [ ] **Step 4: Wire into `check.mjs`:**
  - Every built HTML page except `assets/flag4d-demo.html` gets the full `findLegacy` check, as errors.
  - `assets/flag4d-demo.html` gets the font checks only, since it legitimately keeps its own `<style>`.
- [ ] **Step 5: Run** `node --test scripts/lib/legacy.test.mjs` — expected: 3 pass.
- [ ] **Step 6: Remove legacy from `tailwind.config.js`:**
  - Delete `ink` 950/900/800/700, `accent`, `amber`, `display`, `serif`.
  - Set `theme-color` to `#0B0B0C` on every page if any were missed.
- [ ] **Step 7: Run** `npm test` — expected: pass with zero legacy findings. If anything is flagged, fix the page, not the check.
- [ ] **Step 8: Commit** — `feat: check blocks legacy fonts, colours and page styles; old tokens removed`

---

### Task 15: Share image, icons, and final verification

**Files:**
- Modify: `assets/og.svg`, `assets/favicon.svg`, `scripts/render-images.mjs`
- Regenerate: `assets/og.png`, `assets/apple-touch-icon.png`

- [ ] **Step 1: Fonts for the renderer:**
  - `FONT_CSS` → `https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100,500;125,800&family=JetBrains+Mono:wght@400;500`.
  - Expect 4 faces; make cached file names unique per width/weight.
  - `defaultFontFamily: 'Archivo'`.
- [ ] **Step 2: `og.svg`** (1200×630):
  - Ink background with viewfinder corners in bone.
  - Logo mark, wide uppercase "Computer vision and AI engineering, built by researchers." with the last three words in ember.
  - Mono readout: `ECCV · AAAI 2026`, `Monash · CMU`, `Malaysia & USA`, `tgy1221.github.io/visionforge`.
  - No gradients.
- [ ] **Step 3: `favicon.svg`** (64×64): the logo mark: an ember square inside an ember bracket square on ink.
- [ ] **Step 4: Run** `npm run render:images -- --force`, then open `assets/og.png` with the Read tool. Expected: wide letterforms. If the text renders at normal width, remove `font-stretch` from the SVG and use Archivo 800 at normal width with the same layout.
- [ ] **Step 5: Run** `npm test` — expected: pass (stale-image check matches).
- [ ] **Step 6: Final pass in the built-in browser** on every page at desktop and 390px:
  - Keyboard: skip link, menu open/Esc/link/focus return, FAQ, focus rings visible on ink and paper.
  - `data-running` off-screen = `"0"` for the scene and the demo.
  - No sideways scroll.
  - Load average checked before and after.
- [ ] **Step 7: Whole-branch review:** dispatch a fresh reviewer (superpowers:requesting-code-review) over `main..redesign-viewfinder`; fix what it confirms.
- [ ] **Step 8: Commit** — `feat: viewfinder share image and icons`
- [ ] **Step 9: Ask Yuan before going live.** On a yes:
  - Merge `redesign-viewfinder` into `main` and push.
  - Watch the Actions run.
  - Confirm https://tgy1221.github.io/visionforge/ shows the new design.
  - Update the project memory note (look, tokens, where the scene/site modules live).
