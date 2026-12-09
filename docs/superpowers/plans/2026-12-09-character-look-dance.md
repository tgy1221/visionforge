# Abang Tapi round 2 (fur, cloth, real eyes, a real dance) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the live Abang Tapi demo show visible fur with a velvet sheen, a cloth apron with a stitched badge, realistic blinking eyes and a hand-keyed 8-count dance with planted feet.

**Architecture:** The model script gains new eyes (UV spheres plus lids on a `lids` bone), foot bones and a procedurally keyed dance with a two-bone leg solver. The page draws every texture in canvas at load and patches three.js materials (three-sided wrap, bump, sheen, fur shells); pure helpers (blinks, texture maths, iris colour, fur-length mask, framing) are unit-tested in node.

**Tech Stack:** three.js 0.184.0 (import map, SRI), Blender 4.3 headless Python, node:test, the repo's `scripts/lib/glb-read.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-09-character-look-dance-design.md`

## Global Constraints

- GLB ≤ 600 KB, ≤ 8 materials, one skin, ≤ 32 joints (28 after this plan); own JS < 150 KB; no texture downloads.
- Every texture drawn in canvas at load from a fixed seed: every visit looks the same.
- Fur shells per tier: low 3, mid 6, high 12; all tiers ≥ 30 fps with the governor, else low drops to 2.
- three.js pinned at 0.184.0. Blender on the Mac: `nice -n 15 … -b --factory-startup -t 2 --python …` only; no render, no bake.
- `npm test` once at a time; never `--no-verify`; never stage `.forbidden-terms`; commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No push to `main` without the owner's yes. Made-up business only; never name inspiration sources in the repo.
- The page keeps "no AI image tool" true (`site.labelled` stays `['made-up business', 'no AI image tool']`).

## Review Focus

1. **A phone GPU fails to compile a patched shader** → he must still appear with plain materials, not black or the poster. Pinned in Task 4 (shader-error fallback, page test).
2. **Outfit switch after the look patch** → the red CNY and Raya aprons keep weave, badge and hems, and the trim turns gold. Pinned in Task 4 (look.js returns the apron and trim materials; browser check in Task 7).
3. **Sticker with fur shells on a see-through canvas** → no holes or grey halo inside his outline. Pinned in Task 7 (alpha check on the sticker).
4. **Reduced motion** → he still blinks, but the render loop sleeps between blinks. Pinned in Task 1 (`nextBlink`) and Task 5.
5. **Close up while dancing, after a drag, or on resize** → the camera eases without snapping the visitor's angle; full view fits him again. Pinned in Task 5 (`framing` tests).

---

### Task 1: Blinks

**Files:**
- Create: `demos/character/blink.js`
- Test: `scripts/lib/character-blink.test.mjs`

**Interfaces:**
- Produces: `blinks(seed: number, until: number) -> number[]` (start times in s, ascending; a double blink is two starts 0.25 s apart); `closure(t: number, starts: number[]) -> number` (0 open … 1 closed; closes linearly over 0.07 s, opens over 0.11 s, eased); `nextBlink(t: number, starts: number[]) -> number | null`; `BLINK = { close: 0.07, open: 0.11, double: 0.25 }`.

- [ ] **Step 1: Write the failing tests**
  - `same seed, same blinks; another seed, other blinks`: `deepEqual(blinks(7, 120), blinks(7, 120))`, `notDeepEqual(blinks(7, 120), blinks(8, 120))`.
  - `blinks come every 2–6 s`: after merging each double's second start into its first, every gap is in [2, 6] for seeds 1..20.
  - `a double blink now and then`: across seeds 1..20 over 120 s, doubles exist and are < 40 % of blinks.
  - `a blink is shut for under 200 ms`: `closure(s, starts) === 0` for s just before a start, `closure(s + 0.07) === 1`, `closure(s + 0.18) === 0`; time with closure > 0.5 per single blink < 0.2 s.
  - `nextBlink finds the next start, or null after the last`.
- [ ] **Step 2: Run** `node --test scripts/lib/character-blink.test.mjs` → FAIL (module missing).
- [ ] **Step 3: Implement** `blink.js` with a small seeded generator (same LCG as textures, `textures.js` (Task 2) exports `rng(seed)` and `blink.js` imports it, so build Task 2's `rng` first).
- [ ] **Step 4: Run** the test → PASS.
- [ ] **Step 5: Commit** "Character: seeded natural blinks, with tests".

### Task 2: Texture maths and the iris

**Files:**
- Create: `demos/character/textures.js`
- Test: `scripts/lib/character-textures.test.mjs`

**Interfaces:**
- Produces (pure): `rng(seed) -> () => number` in [0, 1); `wrapCopies(x, y, r, size) -> [ox, oy][]` (the offsets a mark of radius r at (x, y) needs so the tile wraps; `[[0,0]]` away from edges); `weaveHeight(x, y, size, threads) -> number` in [0, 1] (no noise term; noise is added by the drawer); `irisColor(r: number) -> [r, g, b]` 0..255, where r = 0 at the pupil centre and 1 at the back of the eye; `IRIS = { pupil: 0.11, iris: 0.34, ring: 0.37 }` in that r scale (call: tune by eye).
- Produces (canvas, need a `document`): `furTile(rand, size = 512, strokes = 15000)`, `weaveTile(rand, size = 256, threads = 16)`, `badgeTile(size = 512)`, `braidTile(rand, size = 256)`, `velvetTile(rand, size = 256)`, `peelTile(rand, size = 256)`, `irisStrip(width = 512, height = 256, topShade = 0.25)` each returning a canvas; the look test's v3 drawing is the starting point for fur, weave and badge.

- [ ] **Step 1: Write the failing tests**
  - `rng repeats from a seed and stays in [0, 1)`.
  - `wrapCopies adds the far-side copies near an edge`: `(5, 300, 10, 512)` includes `[512, 0]`; `(5, 5, 10, 512)` includes `[512, 512]`; `(256, 256, 10, 512)` is `[[0, 0]]`.
  - `weave tiles seamlessly`: `weaveHeight(x, y, 256, 16) ≈ weaveHeight(x + 256, y, 256, 16)` and the same in y for sampled points; values in [0, 1].
  - `iris colours`: `irisColor(0.05)` all channels < 30 (pupil); `irisColor(0.22)` brown (r > g > b, r in 60..170); `irisColor(0.355)` darker than `irisColor(0.3)` (outer ring); `irisColor(0.6)` light (all > 180).
- [ ] **Step 2: Run** `node --test scripts/lib/character-textures.test.mjs` → FAIL.
- [ ] **Step 3: Implement** the pure helpers, then the canvas drawers (they use the helpers; drawers are checked by eye in Task 7).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** "Character: texture maths and the iris colours, with tests".

### Task 3: Model: real eyes, lids, foot bones

**Files:**
- Modify: `scripts/character/build_tapir.py` (eyes section ~L185–197, skeleton ~L325–345, export)
- Modify: `demos/character/character.js` (add `EYES = { frontV: 0 | 1, lidsClosedDeg: number }`, `PARTS_FUR`-style lists only if Task 5 needs them)
- Modify: `demos/character/abang-tapi.glb` (rebuilt)
- Test: `scripts/lib/character-glb.test.mjs`

**Interfaces:**
- Produces: mesh node `eyes` (two UV spheres, TEXCOORD_0, vertex-colour iris), mesh node `lids` (skin coloured, rigid to bone `lids`), bones `lids` (parent `head`, rotation axis = local X through both eye centres, no keyframes), `foot.L`, `foot.R` (parent `lower_leg.L/R`). `EYES.frontV`: the TEXCOORD_0 v value at each eye's front pole (as three.js reads it).

- [ ] **Step 1: Write the failing tests** in `character-glb.test.mjs`:
  - `eyes carry UVs, with the pupil pole at the front`: `eyes` primitives have TEXCOORD_0; for each eye (split by x sign), the vertex with the largest z has `|v − EYES.frontV| < 0.05`.
  - `lids are their own rigid part on a lids bone that no clip keys`: node `lids` mesh exists; every vertex weight 1 to joint `lids`; no animation channel targets `lids`.
  - `feet have their own bones`: joints include `foot.L`, `foot.R`, `lids`; joint count is 28.
  - Update `skeleton has every bone the page needs` to include `lids`.
- [ ] **Step 2: Run** `node --test scripts/lib/character-glb.test.mjs` → the new tests FAIL.
- [ ] **Step 3: Implement** in `build_tapir.py`:
  - Eyes: per side, `bmesh.ops.create_uvsphere(..., calc_uvs=True)` radius 0.03–0.035 (call: "big and warm"), pole turned to face forward (−Y) and ~15° outward, centre placed so ~40 % shows out of the head surface at x = ±0.105, z = 1.345. Vertex colours from the same ring rule as `irisColor` (pupil, brown, dark ring, off-white) by angle from the front pole. Remove the old white/pupil/shine shapes.
  - Lids: per side, a part-shell of radius 1.06 × eye radius around the same centre, from ~35° above the forward axis over the top to ~200°, ±80° across; one mesh `lids` coloured `DARK`; parts entry `('lids', 'lids')`.
  - Bones: `lids` from the midpoint of the eye centres, tail +0.05 Z, roll 0, parent `head`, `use_deform` False before auto weights (like ears). Move `lower_leg` tails to the ankle (z ≈ 0.10) and add `foot.{side}` from the ankle to the toe ((0.16 s, −0.17, 0.04)), deforming, so automatic weights give the feet to them. Find `EYES.lidsClosedDeg` and its sign by posing `lids` in the script and checking the lid edge passes below the eye centre; print it in RESULT.
- [ ] **Step 4: Rebuild** `nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -t 2 --python scripts/character/build_tapir.py -- demos/character/abang-tapi.glb`; set `EYES` in `character.js` from RESULT; run the GLB tests → PASS (all, including the old ones).
- [ ] **Step 5: Commit** "Character model: real eyes with lids, foot bones".

### Task 4: The look in the page

**Files:**
- Create: `demos/character/look.js` (three.js: textures → materials, shader patches, fur shells, eye material, camera-following lights)
- Modify: `demos/character/view3d.js` (use look.js after load; tier → shells; lights; shader-error fallback)
- Modify: `demos/character/character.js` (`FUR_SHELLS = { low: 3, mid: 6, high: 12 }`, `furLength(p, eyes, eyeRadius, apron) -> number`)
- Modify: `demos/character/index.html` (modulepreload for new modules)
- Test: `scripts/lib/character-logic.test.mjs`, `scripts/lib/character-page.test.mjs`

**Interfaces:**
- Consumes: Task 2 drawers and `rng`; Task 3 `EYES`, node names `body`, `ear_shape.L/R`, `lids`, `eyes`, `apron`, `strings`, `trim`, `songkok`, `orange.L/R`.
- Produces: `dressUp(model, { shells: number, renderer }) -> { apron: Material, trim: Material, plain(): void }` (`plain()` swaps every patched material back to a plain one with the same colours); `addLights(camera) -> void`. `furLength(p: [x,y,z], eyes: [[x,y,z],[x,y,z]], eyeRadius: number, apron: { min, max }) -> number` in [0, 1]: 0 within 1.6 eye radii of an eye centre, 0.35 inside the apron's box on its front, 1 elsewhere.

- [ ] **Step 1: Write the failing tests**
  - `character-logic.test.mjs`: `FUR_SHELLS` is `{ low: 3, mid: 6, high: 12 }`; `furLength` is 0 at an eye centre, 0.35 on the apron front, 1 on the back of the head, and rises smoothly (no jump > 0.5 between points 5 mm apart).
  - `character-page.test.mjs`: `look.js` and `textures.js` and `blink.js` are modulepreloaded; `view3d.js` sets `renderer.debug.onShaderError` and calls `plain()` from it; own JS still < 150 KB (existing test).
- [ ] **Step 2: Run** `node --test scripts/lib/character-logic.test.mjs scripts/lib/character-page.test.mjs` → FAIL.
- [ ] **Step 3: Implement**:
  - `look.js`: the look test's `patch()` generalised (uniforms per material, `customProgramCacheKey`), v3 values from the spec; fur on `body`, `ear_shape*`, `lids` (lids without shells); weave + badge + hems on `apron` (badge rect from the apron's bind-pose box as in the test), weave on `strings`, braid on `trim`, velvet on `songkok`, peel on `orange*`; eyes: `MeshPhysicalMaterial` with the iris strip as `map` (v mapped by `EYES.frontV`), roughness 0.15, clearcoat 1, clearcoat roughness 0.03. Shells: per layer i of N, a `SkinnedMesh` sharing the geometry, skeleton and bind matrix, added beside the original; vertex patch after `#include <skinning_vertex>` pushes `transformed` out along the skinned `objectNormal` by `uLen · furLen · (i + 1) / N` (uLen ≈ 0.012, call) with a sag of `0.3 · uLen · f²` down; fragment discards where the wrapped fur height < 0.25 + 0.6 · f; colour lightens toward tips; `alphaToCoverage` when the renderer has MSAA. `furLen` is a vertex attribute filled from `furLength` (eye centres from the `eyes` geometry split by x; apron box from `apron`).
  - `addLights`: key `#fff1dc` 1.3 and rim `#eef2ff` 1.5 as camera children at the test's offsets relative to the default view; camera added to the scene; environment 0.8; the old `sun` goes.
  - `view3d.js`: after the GLB loads, `const look = dressUp(model, { shells: FUR_SHELLS[tier], renderer })`; `mats.apron = look.apron`, `mats.trim = look.trim`; `renderer.debug.onShaderError = (...) => { look.plain(); }` and log once.
- [ ] **Step 4: Run** the tests → PASS; then the full `npm test` → PASS.
- [ ] **Step 5: Commit** "Character page: fur, sheen, cloth and real eyes drawn in code".

### Task 5: Blinks, Close up and the note

**Files:**
- Modify: `demos/character/view3d.js` (lids each frame; reduced-motion wake timer; `setCloseUp`)
- Modify: `demos/character/character.js` (`framing(closeUp: boolean, aspect: number) -> { target: [x,y,z], distance: number }`)
- Modify: `demos/character/ui.js`, `demos/character/main.js`, `demos/character/index.html`
- Test: `scripts/lib/character-logic.test.mjs`, `scripts/lib/character-page.test.mjs`

**Interfaces:**
- Consumes: `blinks`, `closure`, `nextBlink` (Task 1); `EYES.lidsClosedDeg` (Task 3).
- Produces: view API `setCloseUp(on: boolean) -> void`; controls callback `onCloseUp(on)`; `framing` (full: target (0, 0.8, 0), distance = today's `fitDistance(aspect)`; close: target (0, 1.05, 0.05), distance fitting half-height 0.5 m).

- [ ] **Step 1: Write the failing tests**
  - `framing`: close distance < full distance for aspects 0.4, 1, 2; full distance fits ±0.95 m vertically and ±0.62 m sideways at FOV 30 (same maths as today); targets as above.
  - Page: `button#closeup[type="button"][aria-pressed="false"]` inside `#controls` with text "Close up"; the honest note matches `/fur, cloth and eyes are drawn by the page in code/` and `/moves are keyframed by hand/` and still `/no AI image tool/`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**: `framing` in `character.js` and `fitDistance`/`home` in view3d use it; `setCloseUp` eases `controls.target` and the camera distance over 0.6 s (instant under reduced motion), keeping the visitor's azimuth and polar angle; resize keeps the current framing. Each frame after `swing`, set the `lids` bone to its rest quaternion turned about local X by `closure(time, starts) · EYES.lidsClosedDeg`; `starts = blinks(1221, 3600)` with time wrapping at 3600 s; under reduced motion, a timer wakes the loop at `nextBlink` for 0.3 s. `ui.js` toggles `aria-pressed` and calls `onCloseUp`; `main.js` passes it to `tapir.setCloseUp`. Note copy (exact): "Abang Tapi belongs to Kopi Contoh, a made-up café. He was built by a script in code and Blender, with no AI image tool. His fur, cloth and eyes are drawn by the page in code, his moves are keyframed by hand in that script, and his ears and apron strings swing by a small physics simulation that runs in your browser."
- [ ] **Step 4: Run** the tests → PASS; full `npm test` → PASS.
- [ ] **Step 5: Commit** "Character page: blinks, a Close up button and the new note".

### Task 6: The dance

**Files:**
- Create: `scripts/lib/glb-pose.mjs` (test helper: pose the skeleton from a GLB clip)
- Modify: `scripts/character/build_tapir.py` (dance section ~L486–498)
- Modify: `demos/character/abang-tapi.glb`
- Test: `scripts/lib/glb-pose.test.mjs`, `scripts/lib/character-glb.test.mjs`

**Interfaces:**
- Produces: `poseAt(glb, clipName: string | null, t: number) -> Map<nodeName, Float64Array(16)>` world matrices (column-major), handling node TRS, LINEAR, STEP and CUBICSPLINE samplers, clamped to the clip's range; `pointOf(matrix, [x, y, z]) -> [x, y, z]`.

- [ ] **Step 1: Write the failing helper tests** (`glb-pose.test.mjs`): `with no clip, each joint sits where its inverse bind matrix says` (world · inverseBind ≈ identity within 1e-4 for all 28 joints); `a clip at t = 0 and the same clip at its end pose a looping clip alike` for `idle`.
- [ ] **Step 2: Run** → FAIL; **implement** `glb-pose.mjs`; **run** → PASS.
- [ ] **Step 3: Write the failing dance tests** (`character-glb.test.mjs`), sampling `dance` at 120 Hz over its length; a foot's sole points are the `foot.*` joint origin (heel) and `pointOf(footMatrix, [0, footLength, 0])` (toe); the floor is each sole point's lowest y over the clip:
  - `the dance lasts 4 s and loops`: length 4 ± 0.05; hips and both foot joints at t = 0 and t = 4 within 5 mm.
  - `the hips sway and bounce`: hips x range ≥ 0.08 m, hips y range ≥ 0.02 m.
  - `a planted foot does not slide`: for each foot, every run of frames with both sole points < floor + 5 mm moves < 10 mm horizontally from the run's first frame.
  - `the free foot taps and the hop lifts both feet`: some frame has one foot ≥ 25 mm up while the other is planted; some frame has both feet ≥ 20 mm up.
- [ ] **Step 4: Run** → FAIL on the old dance.
- [ ] **Step 5: Implement** the dance in `build_tapir.py` as functions of beat `b = 2t` (120 bpm), keyed on every frame (30 fps, 121 keys) with LINEAR interpolation (set the action's keyframe interpolation before export, so the file stays small):
  - Hips: x = 0.05 · sway(b) toward the weight foot (counts 1–4), a 4 cm circle in x/z (5–6), centre (7–8); y = −0.03 dip on each integer beat, rising between; crouch −0.06 at b ≈ 5.5, up and airborne 5.6–6.0, land with a dip at 6.0.
  - Feet: home at (±0.16, floor); the free foot lifts 3–4 cm at each half beat in 1–4; both lift ~4 cm in the hop. Legs posed by a two-bone solver (hip joint world position from the posed hips, known bone lengths, knee bending forward), then `foot.*` aimed to keep its rest direction (flat).
  - Arms, chest, head, snout as the spec says (bent elbows swinging against the step with a snap on the beat, chest ±10°, head nod a quarter beat late, snout after; arms rise and wave overhead in 5–6; point at the viewer on 7, shimmy on 8, back to the count-1 pose).
  - Rebuild the GLB (Task 3 command).
- [ ] **Step 6: Run** `node --test scripts/lib/character-glb.test.mjs scripts/lib/glb-pose.test.mjs` → PASS; check the GLB is ≤ 600 KB.
- [ ] **Step 7: Commit** "Character: an 8-count dance with planted feet, with a pose helper and tests".

### Task 7: Check by eye, tune, poster

**Files:**
- Modify: tuning values in `look.js` / `textures.js` / `build_tapir.py` as needed; `demos/character/poster.webp`

- [ ] **Step 1:** Open the page in the app's browser (`preview_start` source server, `/visionforge/demos/character/?debug`) at 390 × 844 and at laptop size, tiers `?quality=low|mid|high`. Capture a sheet (full body and Close up, each tier) and an 8-frame dance strip (one frame per count, via `__tapir.advance`). Look for: fuzzy outline at full body, strands, sheen, weave, badge, hems, iris, catchlight, a blink, no strands over the eyes or through the apron.
- [ ] **Step 2:** Switch outfits (Everyday, CNY, Raya) and confirm weave/badge/hems on each apron, gold braid on the trim, velvet songkok, peeled oranges.
- [ ] **Step 3:** Save a sticker and check its alpha: inside his outline, < 1 % of pixels have alpha between 10 and 245.
- [ ] **Step 4:** Read `__tapir.stats` frame times per tier on the Mac (under 16 ms at mid); `?motion=reduce`: frames stop climbing between blinks.
- [ ] **Step 5:** Tune, re-run `npm test`, remake `poster.webp` (640 × 400, ≤ 150 KB) from the page; commit "Character: tuned look, new poster".

### Task 8: Review and fix pass

- [ ] **Step 1:** One fresh whole-branch review on the most capable model (`superpowers:requesting-code-review`, base 404bdff).
- [ ] **Step 2:** One fix pass (`superpowers:receiving-code-review`), each fix test-first; `npm test` → PASS; commit.
- [ ] **Step 3:** Send the owner the sheet and the dance strip and ask "go live?". Push `main` only on his yes.
