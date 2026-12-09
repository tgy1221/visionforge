# Abang Tapi in 3D Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A demo page `demos/character/` where Kopi Contoh's tapir mascot is one rigged 3D model with moves, outfits,
spring-driven ears and apron strings, and a sticker download; linked from the AI ads and interactive 3D pages.

**Architecture:** A headless Blender script writes one skinned `.glb` with the moves inside it. The page loads it with
three.js (pinned CDN, SRI), plays clips with `AnimationMixer`, and drives the spring bones from a pure `springs.js`.
Page data (moves, outfits, spring chains) lives in a pure `character.js`, cross-checked against the GLB by node tests.

**Tech Stack:** Blender 4.3 Python (headless, run by hand, not in CI), three.js 0.184.0, plain ES modules, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-09-character-3d-design.md`

## Global Constraints
- Demo rules: banner "made-up business", `<meta name="robots" content="noindex">`, listed in `site.config.mjs`
  `unlisted` and `labelled`, contact only `hello@example.com`, no phone links, own `<style>` allowed.
- GLB ≤ 600 KB, ≤ 8 materials, exactly one skin, ≤ 32 joints, body 3,000–6,000 triangles.
- Clips named exactly `idle`, `wave`, `dance`, `bow`. Spring bones `ear.L`, `ear.R`, `string.L.1`–`3`,
  `string.R.1`–`3` carry no keyframes.
- Accessory nodes named exactly `apron`, `trim`, `songkok`, `orange.L`, `orange.R`.
- three.js `0.184.0` from jsDelivr through an import map with `integrity`, plus `modulepreload` links with the same
  hashes; reuse `demos/cafe-3d/perf.js`.
- No price on the demo page. Sticker file name `abang-tapi-sticker.png`, 512 × 512, transparent background.
- Motion only when the visitor asks or under `prefers-reduced-motion: no-preference`.
- Mac rule: Blender runs only with `nice -n 15`, `-t 2`, `--factory-startup`, export only (no render, no bake).
- Never name inspiration sources or outside authors in the repo.

## Review Focus
1. Rapid taps on moves (Wave, then Bow before Wave ends): the new move cross-fades in, idle resumes after; no T-pose
   frame. Browser check (Task 3 step 7).
2. A tab hidden for minutes, then shown: one huge `dt` must not explode the springs. Test in Task 2
   (`stays finite after a 10 s step`).
3. Outfit changed mid-move: accessories stay on their bones. Test in Task 1 (each accessory is skinned to one bone,
   weights 1.0) + browser check.
4. Sticker where `canvas.toBlob` is missing: fall back to `toDataURL`. Code step in Task 3; browser check.
5. 320 px wide and a landscape phone: view and controls fit, buttons at least 44 px high. Test in Task 3
   (CSS min-height on `.chip`), browser check at 320 and 375.

---

### Task 1: The model file and its contract

**Files:**
- Create: `scripts/lib/glb-read.mjs`, `scripts/lib/glb-read.test.mjs`
- Create: `scripts/character/build_tapir.py`, `scripts/character/README.md`
- Create: `demos/character/abang-tapi.glb` (script output, committed)
- Create: `demos/character/character.js` (page data, pure)
- Test: `scripts/lib/character-glb.test.mjs`

**Interfaces:**
- Produces: `readGlb(buf: Buffer) -> { json, bin: Buffer }`; `accessor(glb, index) -> { array: TypedArray,
  count: number, size: number }` (size = components per element; normalised integer data returned as floats 0–1).
- Produces (`character.js`): `CLIPS = ['idle','wave','dance','bow']`; `MOVES` = array of
  `{ id: 'wave'|'dance'|'bow', label: string, loop: boolean }`; `OUTFITS` = array of
  `{ id: 'everyday'|'cny'|'raya', label: string, show: string[], apron: string /* hex */, trim: string|null }`;
  `ACCESSORIES = ['apron','trim','songkok','orange.L','orange.R']`; `SPRING_CHAINS` = array of bone-name arrays
  (`[['ear.L'],['ear.R'],['string.L.1','string.L.2','string.L.3'],['string.R.1','string.R.2','string.R.3']]`);
  `STICKER = { name: 'abang-tapi-sticker.png', size: 512 }`.

- [ ] **Step 1: Write the failing tests**
  - `glb-read.test.mjs`: round-trips `latheGlb` from `glb.mjs` (`readGlb` returns the JSON; `accessor` of POSITION has
    `count` 27 and `size` 3); throws `/not a GLB/` on a buffer that does not start with `glTF`.
  - `character-glb.test.mjs` (reads `demos/character/abang-tapi.glb`):
    - `file is at most 600 KB`; `has exactly one skin with at most 32 joints`; `materials ≤ 8`.
    - `skeleton has every bone the page needs`: every name in `SPRING_CHAINS.flat()` plus `head`, `hand.L`, `hand.R`
      is a joint node name.
    - `clips are exactly CLIPS` (set equality of `animations[].name`) and `idle` and `dance` last 2–6 s, `wave` and
      `bow` 1–4 s (max of each clip's input accessor `max`).
    - `spring bones have no keyframes`: no channel targets a node named in `SPRING_CHAINS`.
    - `every accessory node exists`: each `ACCESSORIES` name is a node with a mesh; and every name in every
      `OUTFITS[].show` is in `ACCESSORIES`.
    - `body has 3,000–6,000 triangles and vertex colours`: the mesh named `body` has `COLOR_0`; index count / 3 in range.
    - `skin weights sum to 1`: for every skinned primitive, each vertex's `WEIGHTS_0` sums to 1 ± 0.01.
    - `accessories are rigid`: for `apron`, `trim`, `songkok`, `orange.L`, `orange.R`, every vertex has one weight of
      1 ± 0.01 on the same joint.
    - `stands about 1.6 m tall`: the body POSITION accessor's `max[1] - min[1]` is between 1.4 and 1.9.

- [ ] **Step 2: Run and see them fail**
  Run: `node --test scripts/lib/glb-read.test.mjs scripts/lib/character-glb.test.mjs`
  Expected: FAIL (module and file missing).

- [ ] **Step 3: Implement `glb-read.mjs` and `character.js`**
  `accessor` handles `componentType` 5126/5125/5123/5121, `normalized`, and `byteStride` on its buffer view.

- [ ] **Step 4: Write `build_tapir.py` and build the GLB**
  Metaball body (ellipsoids and capsules for torso, head, snout, limbs) → mesh → merge by distance 0.001 →
  QuadriFlow (target ~2,400 quads) → smooth shading → Smart UV → vertex colours (dark `#2b2a2e`, light band
  `#ecebe6` round the torso between hip and chest, snout tip `#3a3034`) → separate meshes for eyes, ears, apron, trim,
  songkok, oranges → armature (bones in the Interfaces list plus root, hips, spine, chest, neck, snout, upper/lower
  arm and leg L/R) → body parented with automatic weights → each rigid part skinned 1.0 to one bone (ears to `ear.*`,
  eyes and songkok to `head`, apron and trim to `hips`, oranges to `hand.*`, strings to `string.*`) → limit 4 weights
  and normalise → actions `idle`, `wave`, `dance`, `bow` pushed to NLA tracks → export GLB (`export_animation_mode =
  'NLA_TRACKS'` or ACTIONS, vertex colours on, no cameras or lights).
  Run: `nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -t 2 --python scripts/character/build_tapir.py -- demos/character/abang-tapi.glb`
  Expected: prints `RESULT` with triangle count and size; under 2 GB, seconds.

- [ ] **Step 5: Run the tests until they pass**
  Run: `node --test scripts/lib/glb-read.test.mjs scripts/lib/character-glb.test.mjs` → PASS.

- [ ] **Step 6: Commit** `scripts/lib/glb-read*.mjs scripts/lib/character-glb.test.mjs scripts/character/ demos/character/abang-tapi.glb demos/character/character.js`

### Task 2: Spring chains

**Files:**
- Create: `demos/character/springs.js`
- Test: `scripts/lib/character-springs.test.mjs`

**Interfaces:**
- Produces: `createChain({ points: Vec3[], stiffness = 0.12, damping = 0.86, gravity = [0,-9.8,0] }) -> chain`,
  `step(chain, targets: Vec3[], dt: number) -> void`, `positions(chain) -> Vec3[]`. `Vec3` = `[x, y, z]`.
  `points[0]` is the anchor (it follows `targets[0]` exactly); each later point is pulled toward its target, kept at
  its rest distance from the point before it. `step` runs fixed 1/60 s sub-steps, at most 4 per call (extra time
  dropped).

- [ ] **Step 1: Write the failing tests** (`character-springs.test.mjs`)
  - `at rest it stays at rest`: targets = start points, 120 steps of 1/60 → every point within 1e-3 of its target
    when gravity is 0; with gravity, the tail sags but every segment keeps its rest length ± 1 %.
  - `follows a moved anchor, lags, then settles`: move all targets +0.2 m in x at once; after one step the tail is
    still nearer its old place than its new one; after 3 s every point is within 0.01 of its target (gravity 0).
  - `keeps segment lengths`: after 200 random-target steps, every segment length within 1 % of rest.
  - `stays finite after a 10 s step`: `step(chain, targets, 10)` → all numbers finite, and it moved at most 4 sub-steps
    (tail displacement ≤ what 4 sub-steps allow: compare with 4 calls of 1/60).
  - `dt 0 changes nothing`.

- [ ] **Step 2: Run and see them fail.** `node --test scripts/lib/character-springs.test.mjs` → FAIL.

- [ ] **Step 3: Implement `springs.js`** (Verlet: `p += (p - prev) * damping + (target - p) * stiffness + g * h²`,
  then length constraint pass from root to tail).

- [ ] **Step 4: Run until PASS.**

- [ ] **Step 5: Commit** `demos/character/springs.js scripts/lib/character-springs.test.mjs`

### Task 3: The page

**Files:**
- Create: `demos/character/index.html`, `demos/character/main.js`, `demos/character/ui.js`,
  `demos/character/view3d.js`, `demos/character/poster.webp`
- Modify: `site.config.mjs` (`unlisted` + `labelled` for `demos/character/index.html`)
- Test: `scripts/lib/character-page.test.mjs`

**Interfaces:**
- Consumes: `character.js` (Task 1), `springs.js` (Task 2), `pickTier`, `createGovernor`, `wantsAntialias` from
  `../cafe-3d/perf.js`.
- Produces: `createCharacterView({ canvas, gpu, reduceMotion, quality, onFirstFrame, onError }) -> { play(moveId),
  setOutfit(outfitId), sticker() -> Promise<Blob>, stats }`; `window.__tapir3d` = `'on'|'off'` and `window.__tapir`
  (debug: `{ state, stats, advance(dt) }` behind `?debug`).

- [ ] **Step 1: Write the failing test** (`character-page.test.mjs`, parse the HTML with `node-html-parser`)
  - `is a labelled, unindexed demo`: banner text contains "made-up business"; robots `noindex`; `site.config.mjs`
    lists it in `unlisted` and `labelled` with `['made-up business', 'no AI image tool']`.
  - `has one button per move and one radio per outfit`: `[data-move]` values equal `MOVES.map(m => m.id)`;
    `input[name=outfit]` values equal `OUTFITS.map(o => o.id)`; the first outfit is checked.
  - `has a sticker button and a poster fallback`: `#sticker` button; `img#poster` with non-empty `alt` and
    `src="poster.webp"`; `canvas` has `role="img"` and an `aria-label`.
  - `pins three.js with SRI`: every jsDelivr URL in the import map has an `integrity` entry and a matching
    `modulepreload` link with the same hash; version `0.184.0`.
  - `links to the package, not a price`: an `a[href="../../ai-ads.html#packages"]`; the page text has no `RM `.
  - `buttons are big enough`: the `<style>` gives `.chip` a `min-height` of at least 44px.
  - `no contact but example.com`: every `mailto:` is `hello@example.com`.
  - `own JS stays small`: the files in `demos/character/*.js` add up to under 150 KB.

- [ ] **Step 2: Run and see it fail.**

- [ ] **Step 3: Build the page** (copy the configurator's shape: sticky view on phones, two columns from 880 px, inline
  fallback script with notes `none | lost | slow | broken`, 15 s watchdog, `main.js` probes WebGL2 + import maps and
  dynamically imports `view3d.js`). `view3d.js`: `GLTFLoader` → `AnimationMixer`; `play()` cross-fades 0.25 s from the
  current action, one-shot moves `clampWhenFinished` then fade back to `idle`; after `mixer.update(dt)` and
  `scene.updateMatrixWorld()`, each spring chain's targets are the animated bone heads (world), `step()`, then each
  bone is turned (in its parent's space) so its own axis points at its next point; outfits set node `visible` and the
  apron/trim material colours; `sticker()` renders once to a 512 × 512 transparent offscreen target (renderer alpha,
  clear alpha 0), `toBlob('image/png')`, or `toDataURL` when `toBlob` is missing; pauses when hidden or off screen;
  disposes on context loss.

- [ ] **Step 4: Make the poster** (`poster.webp`, 640 × 400, ≤ 150 KB) from the running page in the app's browser
  pane, everyday outfit, three-quarter view.

- [ ] **Step 5: Run `npm test` until green.**

- [ ] **Step 6: Commit.**

- [ ] **Step 7: Browser check** in the built-in pane on `npm run preview`: 1280 × 800, 375 × 812, 320 × 640;
  Review Focus 1, 3, 4, 5; `?3d=off`; `?motion=reduce`; console errors = 0.

### Task 4: Links from the sales pages

**Files:**
- Modify: `ai-ads.html` (Brand character bullet "A 3D model of the character" becomes a link to
  `demos/character/`, opens in a new tab with the sr-only note), `interactive-3d.html` (sixth card in "Try them on
  your phone": poster, "Meet a 3D mascot ↗", one line, "Shows: a brand character in 3D").
- Test: `scripts/lib/character-links.test.mjs`

- [ ] **Step 1: Failing test**: `ai-ads.html` has `a[href="demos/character/"]` inside the Brand character article;
  `interactive-3d.html` `#demos` list has 6 items and one links to `demos/character/` with an `img` of
  `demos/character/poster.webp` with alt text.
- [ ] **Step 2: Run, see FAIL. Step 3: Edit both pages. Step 4: `npm test` green. Step 5: Commit.**
