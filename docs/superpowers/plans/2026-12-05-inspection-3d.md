# Inspection demo 3D sorting scene Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 3D scene at the top of `demos/inspection/`: an AOI machine, a belt and two trays, "To people" and
"Cleared", where the 24 boards land on load and hop between trays as the slider moves. The page keeps working, and is
exactly today's page, when 3D can't run.

**Architecture:** `layout.js` is pure maths with no DOM and no three.js: board ranks, trays, slot positions, moves,
the intro schedule, sign text, tap picking and the camera fit. It is unit-tested. `scene3d.js` builds and draws the
three.js scene from it. `start3d.js` loads `scene3d.js` and falls back to the plain page. An inline head script decides
before first paint whether the scene gets space (`html.has-3d`). `ui.js` gains two small exports so the scene follows
the slider and opens the same dialog.

**Tech Stack:** Plain ES modules, three.js 0.184.0 from jsDelivr via an import map with SRI, `node:test`,
`node-html-parser` (already a dev dependency), the site's `npm test`.

**Spec:** `docs/superpowers/specs/2026-12-05-inspection-demo-design.md`, last section "3D sorting scene". Everything
above that section is built and stays true.

## Global Constraints
- Everything the page already promises stays: the banner text, `noindex`, `unlisted` + `labelled` + `overclaims` in
  `site.config.mjs`, no phone numbers / `tel:` / `sms:` / WhatsApp / `mailto:`, no image files, no web fonts.
- three.js exactly **0.184.0**, only these two files, no addons, no other network request:
  - `https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.module.min.js`
    `sha384-35WaVqXNGvw49+RCXk67Ci9ebo55/5+CfirDbAVSG21KV8/7gO4xwIkhA5ZRcUHc`
  - `https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.core.min.js`
    `sha384-/2vXInuUL2LKgd3n86c5RIzG+YC7vk3zYPTknaEkF2H2sauHtaOrS8swZ+MURxU6`
- Without 3D (`?3d=off`, no WebGL2, no import maps, any failure) the page is exactly today's page.
- First screen on a phone at 320×640, 375×667 and 390×844: the headline, the scene, "With an AI re-check: people
  check 7" and the slider's label, value and track all visible on load (the hint line may fall below).
- No endless render loop: frames only while something moves, after a resize or a pixel-ratio change; none while the
  scene is off screen or the tab is hidden.
- Motion only under `prefers-reduced-motion: no-preference` (CSS) and only when `reduceMotion` is false (JS: the media
  query or `?motion=reduce`).
- The AOI machine carries no text, logo or name. The only new words: tray signs "To people · N" / "Cleared · N" and the
  placeholder "Loading the 3D view…".
- The canvas is `aria-hidden="true"`, has no `tabindex`, and has `touch-action: pan-y`.
- Commit messages start "Inspection demo: " and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  never `--no-verify`. Nothing private in the repo (repo `CLAUDE.md` rule 1, `.forbidden-terms`).
- The Mac is short on memory: implementers never start a browser or headless Chrome. Each task's browser check is run
  by the controller in the built-in browser pane on the production build (`npm run preview`, port 4001).

## Review Focus
1. **A fast slider drag** (0 → 100 → 0 → 50 in a second, reversing while boards still fly). Expected: every board ends
   in the tray the final value says, none stuck mid-air or shown twice. Tests: Task 1 (applying `moves(a, b)` to
   `placement(a)` gives `placement(b)` for every pair), Task 3 browser check (`__inspect3d.trays()` after the drag).
2. **The slider hands over a string** ("65"). Expected: the same placement and moves as 65. Test in Task 1.
3. **A reload with a moved slider** (the browser restores 75). Expected: the scene starts with 4 boards to people, not
   the default 7. Test: Task 2 browser check (`onThreshold` calls back at once with the current value).
4. **Turning a phone, or crossing 900 px.** Expected: the canvas resizes, both trays still fit across, nothing
   stretched. Tests: Task 1 (`fitDistance`), Task 2 browser check at 375×667 ↔ 667×375 and 899 ↔ 900 px.
5. **The tab hidden, or the scene scrolled off, mid-animation; the slider moved while the scene is off screen (common
   on phones, where the controls stay sticky).** Expected: no frames while hidden or off screen; back in view, the
   boards finish their moves from where they were, with no jump; once idle the frame counter stops. Test: Task 3
   browser check.

---

### Task 1: Scene maths (`layout.js`)

**Files:**
- Create: `demos/inspection/layout.js`
- Test: `scripts/lib/inspection-scene.test.mjs` (new)

**Interfaces:**
- Consumes: `BOARDS` from `demos/inspection/boards.js` (each `{ id, score, truth, … }`).
- Produces (all exported from `layout.js`, pure, no DOM, no three.js):
  - Constants: `COLS = 6`, `ROWS = 4`, `PITCH = { x: 1, z: 0.8 }`, `BOARD = { w: 0.8, d: 0.6, h: 0.06 }`,
    `TRAY_X = { people: -3.7, cleared: 3.7 }`, `TRAY_Z = 1.2`, `MOVE_MS = 450`, `MOVE_STAGGER_MS = 30`,
    `INTRO_STEP_MS = 90`, `INTRO_RIDE_MS = 1000`, `TAP_RADIUS_PX = 24`.
  - `placement(boards, threshold) → { id, rank, tray: 'people' | 'cleared', missed: boolean }[]`, in rank order.
    `rank` is the board's place in score order (0 = highest), the same at every threshold; `tray` is `'people'`
    when `score >= Number(threshold)`; `missed` is `tray === 'cleared' && truth === 'real'`.
  - `slotXZ(rank) → { x, z }`: the slot's centre inside a tray. `col = rank % COLS`, `row = Math.floor(rank / COLS)`;
    `x = (col - (COLS - 1) / 2) * PITCH.x`, `z = (row - (ROWS - 1) / 2) * PITCH.z` (row 0 at the back, nearest the
    machine).
  - `boardXZ(tray, rank) → { x, z }`: world position, `TRAY_X[tray] + slot.x`, `TRAY_Z + slot.z`.
  - `moves(boards, from, to) → { id, rank, from: tray, to: tray, delay }[]`: only boards whose tray differs between
    the two thresholds, in rank order, `delay = i * MOVE_STAGGER_MS`.
  - `introSchedule(boards) → { id, delay }[]`: in `boards` order (B01 first, the order the machine flagged them),
    `delay = i * INTRO_STEP_MS`.
  - `signText(tray, n) → string`: `'To people · 7'`, `'Cleared · 17'` (a middle dot with a space each side).
  - `pickNearest(points, x, y, radius) → id | null`: `points` is `{ id, x, y }[]` in screen pixels; the nearest point
    within `radius`, the first one on a tie, `null` if none.
  - `arcPoint(a, b, p, height) → { x, y, z }`: `p` clamped to 0–1 and eased (smoothstep); x and z interpolate, y adds
    `height * 4 * e * (1 - e)` to the straight line, so it peaks at `height` halfway.
  - `fitDistance(aspect, halfWidth, fovDeg) → number`: the camera distance at which a width of `2 * halfWidth` just
    fits across a view `aspect` wide with vertical field of view `fovDeg`:
    `halfWidth / (Math.tan(fovDeg * Math.PI / 360) * aspect)`.

- [ ] **Step 1: Write the failing tests** in `scripts/lib/inspection-scene.test.mjs`

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS } from '../../demos/inspection/boards.js';
import { COLS, ROWS, PITCH, BOARD, TRAY_X, MOVE_STAGGER_MS, INTRO_STEP_MS, INTRO_RIDE_MS, placement, slotXZ, boardXZ,
  moves, introSchedule, signText, pickNearest, arcPoint, fitDistance } from '../../demos/inspection/layout.js';

const T = Array.from({ length: 21 }, (_, i) => i * 5);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const ranksIn = (t, tray) => placement(BOARDS, t).filter((p) => p.tray === tray).map((p) => p.rank);
const close = (a, b) => ['x', 'y', 'z'].every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 1e-9);

test('every board has one tray and a fixed rank in score order', () => {
  const at50 = placement(BOARDS, 50);
  assert.deepEqual(at50.map((p) => p.rank), range(0, 23));
  const rank = Object.fromEntries(at50.map((p) => [p.id, p.rank]));
  assert.equal(rank.B06, 0); // score 99
  assert.equal(rank.B15, 5); // 62
  assert.equal(rank.B09, 6); // 56
  for (const t of T) for (const p of placement(BOARDS, t)) assert.equal(p.rank, rank[p.id], `${p.id} at ${t}`);
});
test('at 50 the people tray holds ranks 0-6 and the cleared tray 7-23', () => {
  assert.deepEqual(ranksIn(50, 'people'), range(0, 6));
  assert.deepEqual(ranksIn(50, 'cleared'), range(7, 23));
  assert.deepEqual(ranksIn(0, 'cleared'), []);
  assert.deepEqual(ranksIn(100, 'people'), []);
});
test('missed is true exactly for real defects in the cleared tray', () => {
  const missed = (t) => placement(BOARDS, t).filter((p) => p.missed).map((p) => p.id).sort();
  assert.deepEqual(missed(50), []);
  assert.deepEqual(missed(65), ['B15']);
  assert.deepEqual(missed(75), ['B15', 'B21']);
  const real = new Set(BOARDS.filter((b) => b.truth === 'real').map((b) => b.id));
  for (const t of T) for (const p of placement(BOARDS, t)) assert.equal(p.missed, p.tray === 'cleared' && real.has(p.id));
});
test('moves: only boards that change tray, in rank order, staggered', () => {
  const m = moves(BOARDS, 50, 65);
  assert.deepEqual(m.map((x) => x.id), ['B15', 'B09']);
  assert.deepEqual(m.map((x) => [x.from, x.to]), [['people', 'cleared'], ['people', 'cleared']]);
  assert.deepEqual(m.map((x) => x.delay), [0, MOVE_STAGGER_MS]);
  assert.deepEqual(moves(BOARDS, 65, 50).map((x) => [x.id, x.to]), [['B15', 'people'], ['B09', 'people']]);
  for (const t of T) assert.deepEqual(moves(BOARDS, t, t), []);
});
test('review focus 1: moves(a, b) applied to placement(a) gives placement(b), for every pair', () => {
  for (const a of T) for (const b of T) {
    const trays = Object.fromEntries(placement(BOARDS, a).map((p) => [p.id, p.tray]));
    for (const m of moves(BOARDS, a, b)) { assert.equal(trays[m.id], m.from); trays[m.id] = m.to; }
    assert.deepEqual(trays, Object.fromEntries(placement(BOARDS, b).map((p) => [p.id, p.tray])), `${a} → ${b}`);
  }
});
test('review focus 2: a threshold given as a string works like the number', () => {
  assert.deepEqual(placement(BOARDS, '65'), placement(BOARDS, 65));
  assert.deepEqual(moves(BOARDS, '50', '65'), moves(BOARDS, 50, 65));
});
test('slots are all different, inside the tray, rank 0 at the back; the trays do not overlap', () => {
  const pts = range(0, 23).map(slotXZ);
  assert.equal(new Set(pts.map((p) => `${p.x},${p.z}`)).size, 24);
  for (const p of pts) {
    assert.ok(Math.abs(p.x) + BOARD.w / 2 <= (COLS * PITCH.x) / 2);
    assert.ok(Math.abs(p.z) + BOARD.d / 2 <= (ROWS * PITCH.z) / 2);
  }
  assert.ok(slotXZ(0).z < slotXZ(23).z);
  assert.ok(TRAY_X.cleared - TRAY_X.people > COLS * PITCH.x);
  assert.ok(Math.abs(boardXZ('cleared', 7).x - boardXZ('people', 7).x - (TRAY_X.cleared - TRAY_X.people)) < 1e-9);
});
test('intro: boards leave in id order and all land in about 3 s', () => {
  const s = introSchedule(BOARDS);
  assert.deepEqual(s.map((x) => x.id), BOARDS.map((b) => b.id));
  assert.deepEqual(s.slice(0, 3).map((x) => x.delay), [0, INTRO_STEP_MS, 2 * INTRO_STEP_MS]);
  const end = s.at(-1).delay + INTRO_RIDE_MS;
  assert.ok(end >= 2800 && end <= 3400, String(end));
});
test('tray signs', () => {
  assert.equal(signText('people', 7), 'To people · 7');
  assert.equal(signText('cleared', 17), 'Cleared · 17');
  assert.equal(signText('people', 0), 'To people · 0');
});
test('tap picking takes the nearest board within the radius', () => {
  const pts = [{ id: 'B01', x: 10, y: 10 }, { id: 'B02', x: 40, y: 10 }];
  assert.equal(pickNearest(pts, 12, 11, 24), 'B01');
  assert.equal(pickNearest(pts, 30, 10, 24), 'B02');
  assert.equal(pickNearest(pts, 25, 10, 24), 'B01'); // a tie goes to the first
  assert.equal(pickNearest(pts, 100, 100, 24), null);
  assert.equal(pickNearest([], 0, 0, 24), null);
});
test('arcPoint starts at a, ends at b, peaks halfway, and clamps', () => {
  const a = { x: -3, y: 0, z: 0 }, b = { x: 3, y: 0, z: 1 };
  assert.ok(close(arcPoint(a, b, 0, 1), a));
  assert.ok(close(arcPoint(a, b, 1, 1), b));
  assert.ok(close(arcPoint(a, b, -0.5, 1), a));
  assert.ok(close(arcPoint(a, b, 2, 1), b));
  assert.ok(Math.abs(arcPoint(a, b, 0.5, 1).y - 1) < 1e-9);
});
test('review focus 4: fitDistance fits the width at every phone and desktop aspect', () => {
  for (const aspect of [1.2, 1.6, 1.78, 2.4]) {
    const d = fitDistance(aspect, 8, 35);
    assert.ok(d * Math.tan((35 * Math.PI) / 360) * aspect >= 8 - 1e-9, String(aspect));
  }
  assert.ok(fitDistance(1.2, 8, 35) > fitDistance(2.4, 8, 35));
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `node --test scripts/lib/inspection-scene.test.mjs`
Expected: FAIL, cannot find module `demos/inspection/layout.js`.

- [ ] **Step 3: Write `demos/inspection/layout.js`** with the constants and functions in the Interfaces block. A
  one-line header comment says it is pure and what uses it. Sort for `rank` with `b.score - a.score` (scores are
  distinct).

- [ ] **Step 4: Run the tests and the whole suite**

Run: `node --test scripts/lib/inspection-scene.test.mjs && npm test`
Expected: all pass; `npm test` ends with the check reporting 0 errors.

- [ ] **Step 5: Commit**

```bash
git add demos/inspection/layout.js scripts/lib/inspection-scene.test.mjs
git commit -m "Inspection demo: scene maths for the 3D trays"
```

---

### Task 2: The page makes room for the scene, and the still 3D view loads

**Files:**
- Modify: `demos/inspection/index.html` (head: import map + head script; header markup; CSS; loader script tag)
- Modify: `demos/inspection/ui.js` (export `onThreshold`)
- Create: `demos/inspection/start3d.js`, `demos/inspection/scene3d.js`
- Test: `scripts/lib/inspection-demo-page.test.mjs` (add tests; change two existing ones as below)

**Interfaces:**
- Consumes: everything in Task 1's Produces; `boardSvg(board, { size })` from `draw.js` (returns SVG text with
  `xmlns`, `size` wide and `0.75 * size` tall); `BOARDS` from `boards.js`; `pickTier`, `wantsAntialias`,
  `createGovernor` from `../cafe-3d/perf.js`.
- Produces:
  - `ui.js`: `export function onThreshold(fn) → () => void`. It calls `fn(t)` at once with the slider's current value
    (a number) and again after every `update(t)`; the return value unsubscribes.
  - Head script globals: `window.__gl = { maxTextureSize }` when 3D is on; `window.__noScene(reason, err?)`, which
    removes `has-3d` and the `.ready` class once, sets `window.__scene3d = 'off'` and `console.warn`s the reason
    (`'none' | 'broken' | 'slow' | 'lost'`); later calls do nothing.
  - `scene3d.js`: `export function createSortScene({ canvas, boards, threshold, gpu, quality, reduceMotion,
    onFirstFrame, onError, onPick }) → { setThreshold(t), finishIntro(), stats, dispose() }`, where `stats` is a
    getter returning `{ tier, frames, dpr, moving }`. In this task `setThreshold` places boards at once, `finishIntro`
    does nothing and `moving` is always `false`; Task 3 adds motion and taps behind the same names.
  - `start3d.js` sets `window.__scene3d = 'on'` on the first frame and exposes
    `window.__inspect3d = { get stats() {…}, trays() }`, where `trays()` returns `{ people: id[], cleared: id[] }`
    read from where the board meshes actually are (by the sign of their x), for browser checks.

- [ ] **Step 1: Write the failing page tests** (append to `scripts/lib/inspection-demo-page.test.mjs`)

```js
const THREE_FILES = {
  'https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.module.min.js': 'sha384-35WaVqXNGvw49+RCXk67Ci9ebo55/5+CfirDbAVSG21KV8/7gO4xwIkhA5ZRcUHc',
  'https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.core.min.js': 'sha384-/2vXInuUL2LKgd3n86c5RIzG+YC7vk3zYPTknaEkF2H2sauHtaOrS8swZ+MURxU6',
};
const headScript = () => root.querySelectorAll('head script').find((s) => !s.getAttribute('type') && s.text.includes('has-3d'));

test('three.js 0.184.0 comes only through the import map, with SRI for both files', () => {
  const map = JSON.parse(root.querySelector('script[type="importmap"]').text);
  assert.deepEqual(map.imports, { three: 'https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.module.min.js' });
  assert.deepEqual(map.integrity, THREE_FILES);
  assert.equal(root.querySelectorAll('link[rel="modulepreload"]').length, 0); // added by the head script only
});
test('the head script turns 3D on only when it can run, and preloads three.js with the same hashes', () => {
  const s = headScript()?.text ?? '';
  for (const k of ['webgl2', 'importmap', '3d=off', 'modulepreload', '__noScene', '__gl', '15000']) assert.ok(s.includes(k), k);
  for (const [url, hash] of Object.entries(THREE_FILES)) { assert.ok(s.includes(url), url); assert.ok(s.includes(hash), hash); }
  assert.ok(html.indexOf('type="importmap"') < html.indexOf('has-3d'), 'the import map comes first');
});
test('the scene box: a hidden, unfocusable canvas that lets the page scroll, a placeholder and the loader', () => {
  const scene = root.querySelector('header #scene');
  assert.equal(scene.getAttribute('aria-hidden'), 'true');
  const canvas = scene.querySelector('canvas#scene-canvas');
  assert.ok(canvas);
  assert.equal(canvas.getAttribute('tabindex'), undefined);
  assert.ok(scene.text.includes('Loading the 3D view'));
  assert.match(css, /#scene-canvas\s*\{[^}]*touch-action:\s*pan-y/);
  assert.ok(css.includes('html.has-3d #scene'));
  assert.equal(root.querySelector('script[type="module"][src="start3d.js"]')?.getAttribute('onerror'), "__noScene('broken')");
});
test('ui.js lets the scene follow the slider', () => {
  assert.match(read('demos/inspection/ui.js'), /export function onThreshold\(/);
});
```

Change two existing tests:
- "the page and its scripts avoid the overclaims": the file list becomes
  `['index.html', 'boards.js', 'review.js', 'draw.js', 'ui.js', 'layout.js', 'scene3d.js', 'start3d.js']`.
- "review finding 5": select `.intro-text` instead of `.intro` (the scene box now sits in the header too); the
  assertions stay the same.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test scripts/lib/inspection-demo-page.test.mjs`
Expected: the new tests fail (no import map, no `#scene`, no `onThreshold`); the overclaims test fails because
`scene3d.js` and `start3d.js` don't exist yet.

- [ ] **Step 3: The head of `index.html`.** Right after the existing `<meta>` / `<link rel="icon">` lines and before
  `<style>`, in this order:
  1. `<script type="importmap">` with `imports` and `integrity` exactly as the test pins.
  2. An inline classic script (ES5, no modules) that:
     - returns at once if `location.search` has `3d=off`, `HTMLScriptElement.supports` is missing or
       `supports('importmap')` is false;
     - tries `document.createElement('canvas').getContext('webgl2')`; no context → return. Otherwise stores
       `window.__gl = { maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) }` and releases the context with
       `WEBGL_lose_context`;
     - adds `has-3d` to `<html>` and appends a `<link rel="modulepreload" crossorigin="anonymous">` for each of the
       two three.js files with its `integrity`;
     - defines `window.__noScene` as in Interfaces;
     - sets a 15 s timer: if `window.__scene3d !== 'on'`, call `__noScene('slow')`.
  Without `has-3d` the page loads no three.js at all.

- [ ] **Step 4: The header markup.** Wrap the four existing intro paragraphs (kicker, `h1`, `.lede`, `.honest`) in
  `<div class="intro-text">`, unchanged. After it, still inside `<header class="intro wrap">`:

```html
<div id="scene" class="scene" aria-hidden="true">
  <canvas id="scene-canvas"></canvas>
  <p class="scene-wait">Loading the 3D view…</p>
</div>
```

  At the end of `<body>`, after the `ui.js` script: `<script type="module" src="start3d.js" onerror="__noScene('broken')"></script>`.

- [ ] **Step 5: The CSS** (in the page's own `<style>`):
  - `#scene { display: none; }`; `html.has-3d #scene { display: block; position: relative; }`, canvas filling it
    (`display: block; width: 100%; height: 100%`), `#scene-canvas { touch-action: pan-y; opacity: 0; }`,
    `#scene.ready #scene-canvas { opacity: 1; }` and `#scene.ready .scene-wait { display: none; }`. The placeholder is
    centred, 12.5px, `var(--mute)`, on `var(--panel)` with the box's corners rounded 8px.
  - Phones (`max-width: 899px`): `html.has-3d #scene { height: clamp(150px, 28svh, 240px); margin: 10px -16px 0; }`
    and `html.has-3d .lede { display: none; }`. The scene is outside `.controls`, so it scrolls away while the
    controls stay sticky.
  - Wide (`min-width: 900px`): `html.has-3d .intro` becomes a two-column grid (text left, `minmax(0, 560px)` right,
    gap 32px, items centred); `#scene` takes `aspect-ratio: 16 / 9; height: auto`.
  - The canvas fade (`transition: opacity 0.4s`) goes inside the existing `prefers-reduced-motion: no-preference`
    block, so reduced motion shows the canvas at once.

- [ ] **Step 6: `ui.js`: export `onThreshold(fn)`** as in Interfaces. Keep a `Set` of listeners; `update(t)` calls
  each with the number `t` after it has updated the page.

- [ ] **Step 7: `scene3d.js`: the still scene.** `createSortScene` as in Interfaces. What it builds:
  - Tier from `pickTier({ isMobile, deviceMemory, cores, maxTextureSize: gpu.maxTextureSize, override: quality })`
    (`isMobile` as in `configurator/view3d.js`); `MAX_DPR = { low: 1.5, mid: 2, high: 2 }`; `WebGLRenderer({ canvas,
    antialias: wantsAntialias(devicePixelRatio, MAX_DPR[tier]), alpha: false })`; `outputColorSpace = SRGBColorSpace`;
    background `#16181b`. No environment map (no addon is loaded).
  - Light: a `HemisphereLight` fill and one `DirectionalLight` key from the side (positive x, high y). On mid and high
    tiers the key casts shadows: `shadowMap.type = PCFShadowMap`, `shadowMap.autoUpdate = false`, and
    `shadowMap.needsUpdate = true` whenever boards move. Low tier: no shadows.
  - The machine: a plain grey box behind the trays (around `z = -3.5`) with a dark opening facing the camera and a
    small emissive amber sphere as its status light. No text.
  - The belt: a dark strip from the opening towards the camera that ends between the two trays (around `z = 0`).
  - Two shallow trays at `TRAY_X.people` and `TRAY_X.cleared`, `TRAY_Z`, inner size `COLS * PITCH.x` by
    `ROWS * PITCH.z`. People tray rim green (`#62cc86`), cleared tray rim grey (`#5b6068`).
  - A sign in front of each tray: a plane with a `CanvasTexture` (512×128, low 256×64) showing `signText(tray, n)`
    in bold `system-ui`, green text for people and light grey for cleared, on `#1f2226`. Redrawn only when its count
    changes.
  - The board atlas: one canvas of 6 × 4 tiles, each tile `boardSvg(b, { size: 256 })` (low tier `size: 128`) drawn
    from `new Image()` with `src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)` after
    `await img.decode()`, all 24 decoded in parallel. The first frame waits for the atlas.
  - Each board: a thin box `BOARD.w × BOARD.h × BOARD.d` with a green edge material (`#1f6b3a`), plus a plane on top
    whose UVs pick its tile in the atlas. Its position is `boardXZ(tray, rank)` at the tray floor height.
  - A missed board (`placement(...).missed`): an amber (`#ffb020`) flat frame just larger than the board under it, and
    a raised marker above it (a thin amber stick with a small sphere, about one board-width tall) so it shows even
    over its neighbours. Both hidden when not missed.
  - Camera: `PerspectiveCamera` with fov 35, looking at about `(0, 0, 0.6)` from about 45° above the front. Its
    distance is `Math.max(fitDistance(aspect, 8, 35), 9)` so both trays fit across at every aspect.
  - `requestRender()`: one `requestAnimationFrame` that draws a frame and counts it in `stats.frames`. Call it after
    setup, `setThreshold` and a resize. Draw the first frame even if the canvas is off screen, then call
    `onFirstFrame()`.
  - A `ResizeObserver` on the canvas's parent: set the renderer size from its client size, pixel ratio
    `Math.min(devicePixelRatio, MAX_DPR[tier])`, camera aspect and distance, then `requestRender()`.
  - `webglcontextlost`: `preventDefault()`, then wait 2 s for `webglcontextrestored` (on restore:
    `requestRender()`). Still lost after 2 s: `onError(new Error('WebGL context lost'))`.
  - Any error while building, the atlas decode included, goes to `onError(err)` (an async step catches its own).
  - `dispose()` releases the renderer, geometries, materials, textures and observers.

- [ ] **Step 8: `start3d.js`.** Top-level module code:
  - If `<html>` doesn't have `has-3d`, do nothing.
  - Read `?quality=low|mid|high` and `?motion=reduce`; `reduceMotion` = that switch or
    `matchMedia('(prefers-reduced-motion: reduce)').matches`.
  - `await import('./scene3d.js')` inside `try`. Any throw → `__noScene('none', err)`.
  - Create the scene with `canvas: #scene-canvas`, `boards: BOARDS`, `gpu: window.__gl`, the current slider value;
    `onFirstFrame` adds `ready` to `#scene` and sets `window.__scene3d = 'on'`, unless the 15 s watchdog already set
    it to `'off'`, in which case it calls `dispose()` instead; `onError` → `__noScene('lost', err)`
    then `dispose()`.
  - `onThreshold((t) => scene.setThreshold(t))`.
  - Expose `window.__inspect3d` as in Interfaces.

- [ ] **Step 9: Run the tests and the whole suite**

Run: `node --test scripts/lib/inspection-demo-page.test.mjs && npm test`
Expected: all pass; the check reports 0 errors.

- [ ] **Step 10: Commit**

```bash
git add demos/inspection/index.html demos/inspection/ui.js demos/inspection/start3d.js demos/inspection/scene3d.js scripts/lib/inspection-demo-page.test.mjs
git commit -m "Inspection demo: room for the 3D scene, and the still scene"
```

- [ ] **Step 11: Browser check (controller, production build on port 4001)**
  - 320×640, 375×667, 390×844 (phone emulation): the scene shows both trays with 7 and 17 boards and their signs, and
    the first-screen rule in Global Constraints holds (measure the slider track's bottom against the viewport).
  - 1280×800: intro text left, scene right; the review area unchanged.
  - Slider to 65, then 75: B15, then B21 jump to Cleared with the amber frame and marker; signs read 5/19, then 4/20.
  - Review focus 3: set the slider to 75 and reload. If the browser keeps the value, the scene starts with 4 boards in
    To people.
  - Review focus 4: resize 375×667 → 667×375 → back, and 899 → 900 px wide: both trays fit, nothing stretched.
  - `?3d=off`: no `has-3d`, no request to jsdelivr (network list), and the page looks as before this task.
  - A lost context: in the console, `document.querySelector('#scene-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`
    → after about 2 s the scene is gone, `__scene3d === 'off'` and the page is the plain one.
  - `?quality=low` draws, with no shadows. No console errors on any load.

---

### Task 3: Motion, taps and the idle loop

**Files:**
- Modify: `demos/inspection/scene3d.js`, `demos/inspection/start3d.js`, `demos/inspection/ui.js`
- Test: `scripts/lib/inspection-demo-page.test.mjs` (one source test)

**Interfaces:**
- Consumes: Task 1's `moves`, `introSchedule`, `arcPoint`, `pickNearest`, `MOVE_MS`, `INTRO_RIDE_MS`,
  `TAP_RADIUS_PX`; Task 2's `createSortScene` shape, `onThreshold`, `__inspect3d`.
- Produces:
  - `ui.js`: `export function openBoard(id, { fromScene = false } = {})`. It opens the same dialog as a row click,
    with that board's row button as the opener. When the dialog closes after `fromScene`, focus goes to the row
    button with `{ preventScroll: true }`.
  - `createSortScene`: same signature. `onPick(id)` is now called on a tap; `stats.moving` is true while any board is
    in flight or the intro runs.

- [ ] **Step 1: Write the failing test** (append)

```js
test('ui.js opens a board from the scene without scrolling the page', () => {
  const ui = read('demos/inspection/ui.js');
  assert.match(ui, /export function openBoard\(/);
  assert.match(ui, /preventScroll:\s*true/);
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `node --test scripts/lib/inspection-demo-page.test.mjs`
Expected: FAIL on `openBoard`.

- [ ] **Step 3: `ui.js`: `openBoard`** as in Interfaces. The list's click handler and `openBoard` share one path, so
  the dialog is built in one place.

- [ ] **Step 4: `scene3d.js`: a scene clock and the loop.**
  - `sceneTime` advances by `Math.min(dt, 1 / 30)` seconds on each drawn frame only, so a hidden tab or an
    off-screen scene never causes a jump. All animations run on `sceneTime`.
  - A `requestAnimationFrame` loop runs only while `stats.moving` or a render is requested. It stops when neither is
    true, when `document.hidden`, or when an `IntersectionObserver` says the scene is off screen. It starts again when
    the tab or the scene comes back and there is still motion due.
  - `createGovernor({ minDpr: 0.75, maxDpr: Math.min(devicePixelRatio, MAX_DPR[tier]) })`: `sample(dt)` on every drawn
    frame; a new pixel ratio → `renderer.setPixelRatio` and a resize.

- [ ] **Step 5: The intro** (skipped when `reduceMotion`: boards start in their slots). Boards start hidden inside the
  machine. Each one appears at the opening at its `introSchedule` delay, slides along the belt to its end, then
  follows `arcPoint` up into its slot, `INTRO_RIDE_MS` in all. `finishIntro()` puts every board in its slot at once.
  Any `setThreshold` or tap during the intro calls `finishIntro()` first. A tap that finishes the intro opens nothing.

- [ ] **Step 6: Moves.** `setThreshold(t)` (after `finishIntro()`) takes `moves(boards, previous, t)`. Each moving
  board flies from wherever it is now (mid-flight included) to `boardXZ(to, rank)` along `arcPoint(…, height 1.2)`
  over `MOVE_MS`, starting after its `delay`. A board that gets a new target mid-flight starts again from its current
  position; nothing queues. When `reduceMotion`, boards jump. Signs, frames and markers update when the board lands,
  or at once when it jumps. When a board becomes missed, its marker pulses twice (scale 1 → 1.35 → 1, about 800 ms
  in all, not when `reduceMotion`).

- [ ] **Step 7: Taps and hover.**
  - `pointerdown` / `pointerup` on the canvas. A tap is one pointer, moving under 6 px. Never call `preventDefault`
    on touch moves; `touch-action: pan-y` lets the page scroll.
  - On a tap, a `Raycaster` against the board meshes gives the board. On `pointerType` touch or pen with no hit,
    project each board's centre to canvas pixels and use `pickNearest(points, x, y, TAP_RADIUS_PX)`. A board found →
    `onPick(id)`.
  - Mouse hover (`pointerType === 'mouse'`): the board under the pointer rises by `BOARD.h * 2`, the canvas cursor
    becomes `pointer`, and one frame is drawn. Leaving it puts it back.
  - `start3d.js`: `onPick: (id) => openBoard(id, { fromScene: true })`.

- [ ] **Step 8: Run the tests and the whole suite**

Run: `node --test scripts/lib/inspection-demo-page.test.mjs scripts/lib/inspection-scene.test.mjs && npm test`
Expected: all pass; the check reports 0 errors.

- [ ] **Step 9: Commit**

```bash
git add demos/inspection/scene3d.js demos/inspection/start3d.js demos/inspection/ui.js scripts/lib/inspection-demo-page.test.mjs
git commit -m "Inspection demo: boards fly between the trays, taps open a board"
```

- [ ] **Step 10: Browser check (controller, production build on port 4001)**
  - The intro plays on load at 375×667 and 1280×800 (about 3 s), boards in B01…B24 order, and every board ends in
    its slot. A tap during the intro finishes it and opens nothing.
  - Slider 50 → 65 → 75: only B15 and B09, then B21, fly; B15 and B21 pulse once they're missed.
  - Review focus 1: drag 0 → 100 → 0 → 50 quickly. When `__inspect3d.stats.moving` is false,
    `__inspect3d.trays().people` is exactly B06, B03, B10, B18, B21, B15, B09 (7) and `cleared` the other 17.
  - Review focus 5: once idle, `stats.frames` doesn't grow over 3 s. Scroll the scene off screen, move the slider to
    75 and wait 3 s: `frames` doesn't grow. Scroll back: B21 finishes its flight and the frames stop again.
  - 1280×800: hovering a board lifts it and shows the pointer cursor; clicking opens its dialog; Esc closes it and the
    page doesn't scroll.
  - Phone emulation 375×667: a tap opens the nearest board's dialog; a finger drag over the scene scrolls the page.
  - `?motion=reduce`: no intro, boards jump, no pulse, and the canvas shows without a fade.
  - No console errors.
