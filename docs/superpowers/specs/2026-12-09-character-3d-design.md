# Abang Tapi in 3D: a rigged brand-character demo (design)

Date: 2026-12-09. Branch: `claude/3d-characters-66eab4`. Short design. The owner asked for the build to go ahead
without a separate sign-off, so the choices marked "(call)" are the builder's and can be changed before go-live.

## Why
The AI ads page sells a **Brand character** package. One of its four bullets is "A 3D model of the character", but no
demo shows one. Kopi Contoh's mascot, Abang Tapi the tapir barista, exists only as AI video stills and as a stiff
code-built figure inside the 3D café. This demo shows what that bullet means: the character as one smooth 3D model with
a skeleton, moves and festive outfits, plus a sticker the visitor can save. It is something a small business can picture
on its own social media.

## Goals
- A visitor on a phone understands in under a minute what "a 3D model of your character" gets them: turn him round,
  play a move, change the outfit, save a sticker.
- The model is **one skinned mesh with a skeleton** (not rigid parts), with **keyframed moves inside the model file**.
  That file is what a client would receive and could open in other 3D apps.
- **Secondary motion:** the ears and apron strings swing by themselves (a small spring simulation in the browser).
- The model file is built by **one repeatable script** (Blender, run headless), so a new character is a script edit,
  not hand work.

## Non-goals
- No AI image-to-3D, no paid service, no download beyond three.js (already used by the other 3D demos).
- No price on the demo page (the price lives on the AI ads page; one place, so they can't drift).
- No AR viewer, no sound, no voice.

## Anti-goals
- Pretending the model is AI-made, or that it is a real café's mascot.
- A heavy page: it must stay inside the site's phone budgets (below).

## Fit with the other offers
- **AI ads, Brand character (RM 4,500):** the main fit. The bullet "A 3D model of the character" links here.
- **Interactive 3D & games:** a sixth card in "Try them on your phone".
- **3D & 4D (`3d-4d.html`):** that page sells capture of real products, spaces and motion. A made-up mascot is not
  capture, so it gets no link there (call).

## Approaches
1. **Blender script → skinned GLB with moves; the page plays it with three.js (picked).** One script builds the
   body from soft shapes, remeshes it into clean quads, unwraps it, paints the tapir pattern, adds a skeleton with
   automatic weights, keyframes the moves, and exports one `.glb`. The page loads it and adds the spring motion. This is
   what a client actually receives, and the same script can later take a body from another source.
2. **Build everything in three.js code** (like the café's figure). No Blender needed, but the figure stays a set of
   rigid parts with no skin, the moves live in page code, and there is no file to hand over.
3. **A paid AI image-to-3D service with auto-rigging.** The most detailed look, but it needs an account and money,
   and its free plan does not allow commercial use. Kept for a real client who needs it.

## The design
**Page** `demos/character/` (made-up business banner, `noindex`, own `<style>` like the other demos):
- A 3D view (sticky on phones, left half on laptops) and a panel: kicker "Kopi Contoh · brand character", heading
  "Meet Abang Tapi in 3D", one line of intro.
- **Moves:** Wave, Dance, Bow; he idles in between (a breathing loop). Buttons with `aria-pressed`. A move plays once,
  then he goes back to idle; Dance loops until another button (call).
- **Outfit:** Everyday (green apron), Chinese New Year (red apron with a gold edge, a mandarin orange in each hand),
  Hari Raya (green apron with a gold edge and a black songkok). Radio buttons.
- **Save a sticker:** a 512 × 512 PNG with a transparent background of the current pose and outfit,
  `abang-tapi-sticker.png`. Nothing leaves the browser.
- **What a client gets:** the four Brand character bullets in plain words, and a link to the package on the AI ads
  page. An honest note: built by a script in code and Blender, no AI image tool; the moves are keyframed; the ears and
  apron strings are a small physics simulation running in the browser.
- **Without 3D** (no WebGL2 or no import maps, `?3d=off`, a failed load, or nothing drawn after 15 s): a poster image of
  Abang Tapi and a one-line note; the moves, outfit and sticker controls are disabled with a reason, and everything
  else still reads well.
- **Reduced motion:** no auto-turn, no intro wave; a chosen move still plays, because the visitor asked for it.

**Model file** `demos/character/abang-tapi.glb`, built by `scripts/character/build_tapir.py`:
- Body: one skinned mesh, clean quads (about 3,000–6,000 triangles), vertex colours for the tapir pattern (dark
  front and legs, a light band round the middle, a darker snout tip).
- Rigid parts skinned to one bone each: eyes, ears (with light rims), apron, apron trim, songkok, two oranges.
- Skeleton: root, hips, spine, chest, neck, head, snout, ear.L/R, upper and lower arm and hand L/R, upper and lower leg
  L/R, and two apron-string chains of three bones each (string.L.1–3, string.R.1–3).
- Clips: `idle` (loop), `wave`, `dance` (loop), `bow`. The spring bones (ears and strings) have no keyframes; the page
  drives them.
- Budgets: GLB ≤ 600 KB, ≤ 8 materials, one skin, ≤ 32 joints.

**Springs** (`demos/character/springs.js`, pure, unit-tested): each chain is a row of points. Each point is pulled
toward where the animation puts it, slowed by damping, pulled down by gravity, and kept at its bone's length. Bones are
then turned to point at their points. Fixed 1/60 s steps (at most 4 per frame), so a slow phone gets the same swing.

**Phone budgets** (as the other 3D demos): three.js pinned at 0.184.0 from jsDelivr with SRI; the shared tier picker
and pixel-ratio governor from `demos/cafe-3d/perf.js`; drawing pauses when the tab is hidden or the view is off screen;
own JS < 150 KB.

## Left to the builder
Exact proportions and colours (match the character sheet: dark grey body, white middle band, green apron with a bow at
the back), camera framing, button copy, the poster frame.
