# Abang Tapi, round 2: fur, cloth, real eyes and a real dance (design)

Date: 2026-12-09. Builds on `2026-12-09-character-3d-design.md` (live since 404bdff). Branch: `claude/3d-characters-66eab4`.
Choices marked "(call)" are the builder's and can change before go-live.

## Why
The owner looked at the live demo and said the dance is not good, and the character is not realistic or texture-rich
enough. He picked a **rich stylised** look: an animated-film plush toy, not a photo-real tapir. A throwaway look test
(fur, velvet sheen, cotton apron with a stitched badge, glossy eyes) was shown as a before-and-after picture. His answer:
go ahead **if we can see the fur and the textured sheen, the apron, and realistic eyes.**

Those four things are the success test, judged on a phone. **Full-body view:** a soft, fuzzy outline, the sheen moving
over the fur, the apron's cloth look with its badge and hems, and warm brown eyes with a catchlight that blink. **Close
up:** the fur strands, the cotton weave and stitches, and the iris fibres. Fine detail that small cannot show in a
full-body view on a phone, so the Close up button is part of the test (call). The new dance must read as a real dance,
not two poses rocking back and forth.

## Goals
1. **Fur you can see.** Close up, short strands and soft tufts are visible on the head, arms and body. In the full-body
   view his outline looks soft and fuzzy (fur shells, below), and the body reads as fur, not plastic.
2. **Textured sheen.** A velvet sheen moves over the fur as he turns and dances. A cool rim light from behind makes his
   edges glow.
3. **The apron is cloth.** A visible cotton weave, stitched hems at the top and bottom, and a stitched round
   "KOPI · CONTOH" badge with a coffee cup. Every outfit keeps this: green everyday apron, red Chinese New Year apron,
   green Hari Raya apron. The gold trim looks like braid, the songkok like black velvet, the oranges have dimpled peel.
4. **Realistic eyes.** New eyeballs: a warm brown iris with fine fibres and a darker outer ring, a black pupil, only a
   little white at the corners, and a wet clear surface that reflects the room and shows a catchlight that moves with
   the light. Upper eyelids blink at natural, uneven times and cast a soft shadow on the top of the eye. The eyes stay
   friendly: big and warm, never staring or creepy.
5. **A real dance.** A hand-keyed 8-count groove (below): weight shifts from foot to foot, feet stay planted without
   sliding, the body dips on the beat, the arms lead, and the head and ears follow a moment later.
6. **A "Close up" button** (call) so a visitor can see the fur, badge and eyes without pinching.

## Non-goals
- Photo-real fur, strand-by-strand hair simulation, or moving eyeballs (the head does the looking).
- Textures inside the model file. The page draws them (approach 1). Putting them in the file is a later job for a real
  client, done on ABCI.
- New moves, outfits or page sections beyond the Close up button.

## Anti-goals
- A page that stutters on a mid-range phone, or a big download.
- A washed-out or dirty grey look (the first look test had this; the second fixed it).
- Any AI image or texture tool: the page's note "built by a script in code and Blender, no AI image tool" stays true.

## Constraints
- Budgets stay as now: GLB ≤ 600 KB, ≤ 8 materials, one skin, ≤ 32 joints; own JS < 150 KB; **no texture
  downloads**: every texture is drawn in a canvas at load, from a fixed seed, so every visit looks the same.
- Phones: every tier gets fur shells, so the outline looks fuzzy on any phone, including the owner's (an iPhone can
  land in the low tier). Low gets a light pass of 3 layers with simpler shading (call). All tiers keep 30 fps or more
  with the existing pixel-ratio governor; if the low tier can't, its shells drop to 2.
- three.js stays pinned at 0.184.0. Blender on the Mac only runs the headless build script (`-t 2`, `nice -n 15`,
  `--factory-startup`): no render, no bake.

## Approaches
1. **The page draws the look (picked).** The look test's method: the page draws fur, weave, badge, peel and iris
   textures in code at load and wraps them on with a small shader change (wrapped from three sides in the model's rest
   pose, so there are no seams and nothing to unwrap). Fur shells on capable phones. Tuning is fast and the file stays
   small. Trade-off: the look lives in the page; a client's file would need a bake step later.
2. **Textures inside the model file.** The Blender script unwraps the body and packs texture images into the GLB, so it
   looks the same in other 3D apps. Trade-off: seams across the fur, +200–400 KB, slow tuning, and baking belongs on
   ABCI, which is down tonight. Kept for a real client delivery.
3. **An AI texture tool or scanned fur.** The richest look, but it breaks the "no AI image tool" note and needs an
   account. Not used.

## The design

### Look (page, approach 1)
Start from the look test's v3 values (`look-try/try.js` in the scratchpad, copied into the new modules):
- **Fur:** body and ears keep their tapir-pattern vertex colours. A fur height tile (512², ~15,000 strokes and ~70 soft
  tufts, wrapped at the edges) is sampled from three sides in rest-pose space: it bumps the surface (scale 2.6, bump
  1.3) and varies the colour (0.66–1.04 of the base). Roughness 0.95, sheen 1, sheen roughness 0.5, sheen colour
  #8e8880.
- **Fur shells** (low: 3, mid: 6, high: 12): the body and ears are drawn again as thin layers pushed out along the
  skinned normal, up to about 12 mm at the outermost layer (call: tune until the outline reads as fuzzy at the full-body
  view on a 390 px-wide phone). Each layer keeps only the strand pixels of the fur tile (alpha test, thinning toward the
  tips), sags slightly downward, and gets lighter toward the tips so the rim light catches them. Uses
  alpha-to-coverage when MSAA is on. Strands fade out around the eyes so they never cover them.
- **Apron:** plain-weave height tile (256², scale 21, bump 0.9, colour 0.78–1.08), roughness 0.9, sheen 0.6. The badge
  (512² canvas: dashed stitched ring, cup with steam, KOPI / CONTOH) sits on the front, centred; dashed hem stitches run
  along the top and bottom edges. Apron colour still comes from the outfit. Apron strings: weave only.
- **Trim:** a twisted-braid bump on the gold. **Songkok:** fine velvet bump, high sheen. **Oranges:** small dimple bump,
  slight gloss.
- **Eyes:** see below. **Lighting:** environment 0.8, warm key #fff1dc 1.3 from front-right-above, cool rim #eef2ff 1.5
  from behind-left (the look test's values). The key and rim lights turn with the camera, so the rim stays behind him
  from any side (call).

### Eyes (model script + page)
- **Model** (`build_tapir.py`): each eye becomes one UV sphere (about 4.5 cm across) with its pole facing forward and
  turned slightly outward, set into the head so about a third of it shows. The old white, pupil and shine shapes go.
  Each eye gets an **upper lid**: a skin-coloured part-shell just outside the eyeball, covering its top quarter when
  open. Both lids are skinned to one new bone, `lids` (parent `head`), whose rotation axis runs through both eye
  centres; turning it about that axis closes both lids. `lids` has no keyframes. The eyeballs also carry a simple
  brown iris and black pupil in vertex colours, so the file still has eyes in other 3D apps (call).
- **Page:** the eyes get their own physical material: an iris map drawn in a canvas (the sphere's UVs put the pupil at
  the pole, so rings and fibres are simple stripes): pupil black (about a third of the iris), iris warm brown #5a3520
  brightening to amber #9a6a34 near the pupil with ~90 fine fibres, a darker outer ring #24150d, then off-white with a
  hint of pink-grey; the top band darker, for the lid's shadow. Low roughness, full clear coat (roughness ~0.03), so
  the room and the key light reflect as a real catchlight.
- **Blinks** (`blink.js`, pure, unit-tested): from a fixed seed, a blink every 2–6 s, sometimes a quick double blink;
  each blink closes in ~70 ms and opens in ~110 ms. The page turns `lids` each frame after the animation (as the
  springs do). Reduced motion: still blinks (it is small and calm) (call).

### Dance (model script, `dance` clip, 4 s loop at 120 beats a minute)
- **Counts 1–4, step-touch:** step right, left, right, left. The hips move about 6 cm over the stepping foot and dip
  about 3 cm **on** each beat, rising between beats. The free foot taps beside the other, lifting 3–4 cm. A planted
  foot does not move: the script places both feet with a small two-bone leg solver.
- **Arms:** elbows bent, swinging against the step, forearms snapping on the beat. The chest twists about ±10°.
- **Follow-through:** the head nods on each beat a quarter-beat late; the snout wiggles after it; the springs swing
  the ears and apron strings for free.
- **Counts 5–6, hip roll:** the hips circle once while both arms rise in a wave over the head.
- **Counts 7–8, hop and point:** a small crouch on the "and" before 7, a hop (both feet up about 4 cm), land on 7
  pointing at the viewer, a shoulder shimmy on 8, ending in the count-1 pose so the loop is seamless.
- Keys every quarter beat, eased, so feet can't drift between keys. New `foot.L` and `foot.R` bones (call) keep planted
  feet flat on the floor while the legs bend (joints go from 25 to 28 with `lids`). The idle, wave and bow clips stay as
  they are.

### Page
- **Close up** button (`aria-pressed`) next to the moves: eases the camera to head-and-chest, and back. The sticker
  keeps its full-body framing.
- The honest note becomes: built by a script in code and Blender, no AI image tool; the fur, cloth and eyes are drawn
  by the page in code; the moves are keyframed by hand; the ears and apron strings swing with a small physics
  simulation.
- The poster is remade from the new page (640 × 400, ≤ 150 KB). The sticker picks up the new look by itself.
- The fallback (no 3D) is unchanged.

### Tests (TDD)
- **Model contract** (`character-glb.test.mjs`): eyes have UVs; a `lids` bone exists with no keyframes; the dance is
  4 s, moves the hips at least 8 cm side to side and 2 cm up and down; during each planted stretch a planted foot moves
  less than 1 cm; the hop lifts both feet. (Needs a small helper that poses the skeleton from the GLB's animation in
  plain JS.)
- **Blinks:** gaps 2–6 s, a double blink now and then, closed for under 200 ms, the same schedule from the same seed.
- **Textures:** the same seed draws the same tiles; tiles wrap at the edges (helpers, no canvas needed in tests).
- **Page:** Close up button and the new note text.
- **By eye**, in the app's browser at 390 × 844 and at laptop size: a before-and-after sheet (full body and close up)
  and an 8-frame strip of the dance, sent to the owner; frame rate on the mid tier.

### Order and going live
One branch, built look-and-eyes first (it carries the success test), then the dance. Then the pictures go to the owner
with one question, "go live?". Nothing goes to `main` without his yes.

## Left to the builder
Exact shell count and length, braid, velvet and peel patterns, the arm poses inside each count, the Close up framing
and button copy, the eye size within "big and warm", module names beyond `blink.js`.

## Change after the owner saw it (9 Dec, evening)

The owner found the realistic eyes scary. A look test of darker, bigger versions still felt scary, and he asked for the
round-1 cartoon eyes back. So goal 4 changes:

- The eyes are the round-1 cartoon eyes: a white, a dark pupil and a shine each, in the model's own colours. There are no
  eyelids and no iris drawn by the page.
- He still blinks on the same seeded timing (our call, so he does not look frozen). The eyes ride on the `lids` bone,
  which stands upright at eye height, and the page squashes them to a thin line.
- The honest note no longer says the page draws his eyes.
