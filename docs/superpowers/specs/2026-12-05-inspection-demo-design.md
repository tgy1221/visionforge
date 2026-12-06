# AOI inspection demo — design (2026-12-05)

Size: a project (one new demo page, pure logic modules with tests, two links on the home page). Builder calls are
marked "(call)".

## Why
**01 Industrial Vision Systems** on the home page (defect classification, AOI optimisation, false-escape reduction)
has no interactive demo yet. Its only evidence is the anonymised case study: an AOI line flagged too many good boards, so people had to
re-inspect them by hand, and a learned classifier cut those false calls.

The people this is for are process, test and quality engineers at semiconductor and electronics factories, opening
the page on a phone. In under a minute they should get: "the AOI machine flags lots of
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
- Works on a 320 px phone, with the keyboard and with a screen reader. Fast: the page itself needs no libraries, no
  image files and no network calls. The 3D sorting scene (last section) adds three.js once the page already works,
  and the page falls back to the plain version when 3D can't run.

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
   get synthetic examples; the threshold is set with your quality team, and checked
   against your limit on images held out from training; it runs next to your existing AOI, not instead of it. Then two links: "See the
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

## 3D sorting scene (added 2026-12-05, before go-live)

Size: a project (one new 3D view on the existing page, a pure layout module with tests, a loader with a fallback).
Builder calls are marked "(call)".

### Why
The page works, but its first screen is text and numbers. A small 3D scene at the top makes the sorting physical: the
AOI machine's 24 flagged boards land in two trays, and moving the slider moves boards from one tray to the other. It
tells the same story as the list in a picture an engineer gets at a glance, and it shows the kind of real-time 3D
Vision Forge builds.

### Goals
- A 3D scene at the top of the page: an AOI machine, a short conveyor, and two trays, **"To people"** and
  **"Cleared"**.
- On first load the boards come out of the machine along the conveyor and drop into their trays (about 3 s; a tap or
  a slider move finishes it at once).
- Moving the slider moves only the boards whose verdict changes, each in an arc to the other tray.
- A real defect in the Cleared tray is marked in amber **and** with a raised marker above it, so a missed defect can't
  be overlooked and doesn't rely on colour alone.
- Tapping a board in the scene opens the same detail dialog as its row in the list. (Call, after the builder check:
  on a phone the boards are only about 16–20 px wide, too small to hit one exactly with a finger, so the phone scene
  is mainly for looking. A tap there opens the board nearest the finger, and the dialog's heading says which board it
  is; the list is the precise way in. On wide screens, where boards are about 40 px, a tap opens the board under the
  pointer.)
- Each board's top shows the same drawing as its row (`boardSvg` from `draw.js`), so the scene and the list match.
- The page stays usable while the 3D loads, and is exactly today's page when 3D can't run.

### Non-goals
Dragging, orbiting or zooming the camera; a 3D close-up in the dialog; richer 2D drawings; sound; per-board text in
the scene; any new claims in the copy.

### Anti-goals (fail even if it works)
- **The 3D hides the point.** On load a phone must still show the headline, the scene, "With an AI re-check: people
  check 7" and the whole slider: its label, value and track; the hint line may fall below (checked at 320×640,
  375×667, 390×844, and the short phones 375×548 and 360×560, where the slider track must end at least 8 px above
  the fold). Short portrait phones (under 600 px tall) get a lower tier: a 110 px scene, no kicker line, tighter gaps.
- **A scroll trap.** A finger dragged over the scene scrolls the page.
- **A busy phone.** No endless render loop: frames are drawn only while something moves, and never while the scene is
  off screen or the tab is hidden.
- **A layout jump.** Space for the scene is reserved before first paint, and only on devices that can run it. If the
  3D fails after that, the space is removed once.
- **An AOI machine that looks like a real vendor's.** A plain grey box: no logo, no name, no text on it.

### Approaches (Yuan picked 1)
1. **3D sorting scene at the top (picked).** Boards on a conveyor into two trays that follow the slider; the list stays
   below. The most eye-catching, and the 3D sits on the first screen. Costs the biggest build and a three.js download
   (loaded after the page works, with a fallback).
2. A 3D close-up in the detail dialog: tilt a board to see the tombstone stand up or the bridge's height. The first
   screen stays text, so the 3D shows only after a tap.
3. No 3D: richer drawings (copper, solder shine, silkscreen), a scan line on load, counters counting down. The
   smallest and fastest, but the least eye-catching.

### How (calls)

#### Loading (call: copied from `demos/configurator/`)
- three.js **0.184.0** from jsDelivr through an import map with an `integrity` (SRI) entry for every file it maps,
  plus `modulepreload` links with the same hashes: the version and hashes the café and configurator already use, so a
  visitor who saw those has them cached. The head script below adds the three.js `modulepreload` links only when it
  sets `has-3d`, so a browser that can't run 3D never downloads three.js (call). Only `three` (and `three.core`, which it loads) are needed; add another addon
  only with its hash.
- A small inline script in `<head>` adds the class `has-3d` to `<html>` when the browser has WebGL2 and import-map
  support and the URL has no `?3d=off`. The scene's space exists only under `html.has-3d`.
- `start3d.js` (like `configurator/main.js`): reads the test switches `?3d=off`, `?quality=low|mid|high` and
  `?motion=reduce`, then dynamically imports `scene3d.js`. Any failure (download fails, a script error, the WebGL
  context is lost and doesn't come back within about 2 s, or no first frame within 15 s) removes `has-3d` and the
  scene, leaving today's page, with `console.warn` saying why. The first frame is drawn even when the scene starts off
  screen, so the 15 s watchdog can't remove a working scene (call).
- Device tier from `pickTier` and `wantsAntialias` in `../cafe-3d/perf.js` (as the configurator does). Low tier: no
  shadows, pixel ratio at most 1.5 (call), the board pictures at half size.

#### Files (call)
- `demos/inspection/layout.js`: pure (no DOM, no three.js), unit-tested. Where each board sits for a threshold, and
  which boards move between two thresholds.
- `demos/inspection/motion.js`: pure (no DOM, no three.js, no clock of its own), unit-tested in
  `scripts/lib/inspection-motion.test.mjs`. The board motion: where each board is and where it is heading at a given
  scene time, the intro, moves and turns, and when the missed marks show and pulse.
- `demos/inspection/scene3d.js`: three.js. Builds the scene and the board picture atlas, runs the frames and the scene
  clock, puts each board where `motion.js` says, handles taps. Checked in the browser (node has no WebGL).
- `demos/inspection/start3d.js`: the checks, the import and the fallback.
- `ui.js` gains a small hook: every `update(t)` also tells the scene the new threshold, and a tap in the scene calls
  the same `show(board)` as a row click.

#### Where boards sit (call)
- Every board has a fixed **slot** equal to its rank in score order (0 = highest score, 23 = lowest). Each tray is a
  6 × 4 grid of 24 slots laid out the same way. A board sits in slot *rank* of the "To people" tray or slot *rank* of
  the "Cleared" tray. So at 50 the people tray fills slots 0–6 and the cleared tray slots 7–23, the two trays together
  read like the list, and a slider move makes only the boards that change verdict hop straight across; nothing else
  shuffles.
- `layout.js` exports (names are the builder's):
  - `placement(boards, t)` → for each board `{ id, rank, tray: 'people' | 'cleared', missed }`;
  - `slotXZ(rank)` → the slot's position inside a tray, in tray units;
  - `moves(boards, from, to)` → the boards that change tray, in score order, each with a start delay.

#### The scene (call; exact shapes, colours and camera are the builder's)
- A fixed camera looking down at the front at about 40–50°. No orbit or zoom. On tall phone screens the camera moves
  back with the aspect ratio so both trays fit across.
- Back: the AOI machine, a plain grey box with a dark opening and a small green status light.
- Middle: a short belt from the machine towards the camera, splitting left and right into two shallow trays: left
  **To people** (green edge), right **Cleared** (grey edge). Each tray has a small sign with its count ("To people ·
  7", "Cleared · 17") that redraws on every change.
- Boards: thin slabs with the 4:3 shape of the 160×120 drawings and green edges. Their tops come from one atlas canvas
  drawn once at load from `boardSvg(b)` for all 24.
- A missed real defect: amber outline plus a small amber marker standing above the board. Under motion it pulses twice
  when it first becomes missed, then stays still.
- Light: one side key light so the boards and trays show depth, plus a soft fill. Shadows on mid and high tiers only,
  and the shadow map is redrawn only after something moves. Background the page colour (`#16181b`), so the scene sits
  in the page rather than in a box.

#### Motion (call)
- **Intro, first load:** boards leave the machine one at a time along the belt and drop into their slots, about 3 s for
  all 24. Any tap on the scene or any slider move finishes it at once.
- **Slider change:** each board that changes tray arcs to the same slot in the other tray (about 0.45 s), staggered in
  score order (about 30 ms apart). A new change mid-flight retargets from where boards are; nothing queues.
- **Where it lives:** the board motion is in `demos/inspection/motion.js`, pure and tested in
  `scripts/lib/inspection-motion.test.mjs`; `scene3d.js` only draws it. A board that turns mid-air never flies above
  the top of a normal move from one tray to the other, however fast the slider is moved back and forth. The amber
  missed marks show only on a real defect lying in the Cleared tray while the slider says Cleared: they come on, with
  the pulse, when it lands there (or straight away if the slider returns before it has left the tray), and go off at
  once when the slider sends it back to people, even mid-flight. A board never carries its marks through the air.
- **Reduced motion** (`prefers-reduced-motion: reduce` or `?motion=reduce`): the 3D still shows, but there is no intro,
  no arcs and no pulse; boards jump to their places. (Call: a still 3D picture is no motion risk, and it keeps the
  scene for those visitors.)
- **Render on demand:** a frame is drawn only while something moves, after a resize or after a tier change. The loop
  stops when idle, when the tab is hidden, and when the scene is off screen (IntersectionObserver). A pixel-ratio
  governor (as in `cafe-3d/perf.js`) runs only while frames are being drawn.

#### Page layout (call)
- **Phones (under 900 px wide):** banner, kicker and headline, the scene, the controls (still sticky), the list. The
  scene is not part of the sticky block: it scrolls away with the page while the controls stay. Scene height about
  `clamp(150px, 28svh, 240px)`. The intro copy may be trimmed or moved on phones (e.g. the lede dropped, the honesty
  line as a caption under the scene) to keep the first-screen rule above, but the honesty line stays on the page.
- **Wide screens (900 px and up):** the header becomes two columns: the intro text on the left, the scene on the right
  (about 16:9, up to about 560 px wide). The review area below is unchanged.
- Until the first frame, the reserved box shows a quiet placeholder (panel colour, small muted "Loading the 3D view…").
  The canvas fades in on its first frame (instantly under reduced motion).

#### Taps, scrolling and accessibility
- The canvas has `touch-action: pan-y pinch-zoom`, so the page scrolls through it and a pinch still zooms. A tap is one pointer moving under 6 px; it
  ray-casts to the boards and opens that board's dialog; on touch, when the ray hits no board, the nearest board
  within about 24 px of the finger counts (call). On a mouse, hovering a board shows a pointer cursor and lifts
  the board a little (call).
- The canvas is `aria-hidden="true"` and not focusable (call): everything it shows is also in the summary, the live
  region and the list, which keyboard and screen-reader users already use.
- When a dialog opened from the scene closes, focus goes to that board's row button with `preventScroll`, so the page
  doesn't jump.
- The only new words are the tray signs, the placeholder and the trimmed intro. No new claims; the page's overclaim
  list covers the new JS files too.

#### What the tests pin
- `layout.js`: every board has exactly one tray and a rank 0–23; a board's rank never changes with the threshold; at 50
  the people tray holds ranks 0–6 and the cleared tray 7–23; `missed` is true exactly for real defects in the cleared
  tray (none at 50, B15 at 65, B15 and B21 at 75); `moves(50, 65)` is B15 then B09 and nothing else; `moves(t, t)` is
  empty; slot positions are all different and inside the tray.
- `motion.js`: random slider moves at random times (fixed seeds, 16 ms frames and frames 0–60 ms apart) keep, after
  every step, each board's tray equal to the slider's, a waiting move exactly when a board is heading elsewhere, the
  marks only where the page says "Missed", no board above a normal move's peak and no jumps between frames; every board
  ends in its slot. Fixed cases cover changes undone before a board leaves, turns mid-flight, landing just before a
  turn back, the pulse, the intro, reduced motion, and the scene clock after a long pause.
- Page: the import map has an `integrity` entry for every URL it maps, and every three.js `modulepreload` link the
  head script adds carries the same hash; the head script that sets `has-3d`; the canvas is `aria-hidden`; the overclaim scan also reads `layout.js`,
  `motion.js`, `scene3d.js` and `start3d.js`.
- Browser check (controller, on the built `_site`): the first-screen rule at 320×640, 375×667, 390×844, 375×548 and 360×560 (phone
  emulation) and the layout at 1280×800; the intro plays; slider 50 → 65 → 75 moves only the changed boards, with B15
  and then B21 amber and marked; a tap on a board opens its dialog (at 1280×800 the board under the pointer; on a phone the nearest one) and Esc closes it with no page jump; a finger drag
  over the scene scrolls the page; `?3d=off` gives today's page; `?motion=reduce` gives a still scene; `?quality=low`
  works; no console errors; the frame counter stops growing once nothing moves.

#### Left to the builder
Exact shapes, colours, camera angle and distance, timings, the grid's spacing, the sign style, the placeholder's look,
whether to use an environment map, and how the intro copy is trimmed on phones within the first-screen rule.
