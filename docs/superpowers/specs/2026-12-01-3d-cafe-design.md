# Kopi Contoh in 3D: a shop interior to play with — design

Date: 2026-12-01 · Status: approved (updated 2026-12-02) · New demo

## Intent

Vision Forge wants a demo for interactive 3D spaces: a shop's interior that visitors can turn, zoom and
tap, built so it runs in the browser on an ordinary phone. Shops could put one on their website and social
links, and the same kind of scene can later become one shop inside a bigger 3D space.

The demo is the made-up café that already has a demo site, Kopi Contoh, and the scene links to the café
site. (A link back from the café site is part of "Placing it", Yuan's call.) It has to look rich enough that a visitor stops and plays. A plain 3D box with labels would
work against the point of the demo.

## Decided by Yuan

- What it's for: shop interiors people can play with (and, later, larger spaces with many shops).
- The first demo is the café interior. A larger multi-shop demo comes later and is a separate design.
- **Dollhouse style:** the whole shop is a miniature with its front open. The visitor turns it and zooms in,
  and taps things to explore.
- **More texture:** surfaces should look textured and worn, not flat.
- **"Both"** for textures: textures drawn by code *and* photo textures (see Approaches).
- He approved the scene description below ("looks right").
- **Abang Tapi stays in the scene** (2026-12-02, after judging the trial screenshots).
- **Creative media too** (2026-12-02): real-time 3D is also a creative-media line, not only shop interiors.
  The same scene can be a brand's interactive post or campaign page, and it can be filmed into short clips
  for social media. This demo shows that with a film mode (see "What the visitor does").
- Standing rules: demos are made-up "Contoh" businesses with a "made-up business" banner and `noindex`;
  contact goes to `hello@example.com`; no phone numbers; nothing goes live without Yuan's "go live".

## What the visitor sees

A two-storey shophouse at dusk in monsoon rain, seen from slightly above and in front, like a model on a
table.

- **Building.** The ground floor is the kopitiam, open at the front. Upstairs there are tall windows with
  green louvred shutters and a clay-tile roof. A red lantern hangs at the corner, and a strip of wet street
  runs in front with a kerb and a drain.
- **Inside.** Round marble-top tables with bentwood chairs, a patterned floor in an original design, and a
  long wooden counter with kopi urns, cups and a toaster. There's a chalk menu board, two ceiling fans
  turning, a hanging lamp, and steam rising from the cups.
- **Abang Tapi**, the café's tapir barista, stands behind the counter. He's built from simple rounded
  shapes: black head, legs and rear, a white band around the middle, small round ears, a short soft snout,
  kind eyes, and a short dark-green half-apron with a plain cup icon. He idles: breathes, blinks, twitches
  an ear. *My call:* he is built first, as a trial, and Yuan judges him from a screenshot before the rest of
  the scene is built around him. If he doesn't make it, he appears only on the shop sign, and the kopi pull
  becomes a long-spouted kettle pouring on its own, so the tap spot still works.
- **Texture everywhere it shows:** worn plaster with paint flaking near the floor, grime and water stains,
  floor tiles, wood grain, marble veins, roof tiles, a wet sheen on the road and on the walkway tiles, and
  rain streaks.
- **Wet street.** The lights smear into long reflections on the wet road, as they do on real wet tarmac.
  Rain falls, and puddles ripple. Now and then a motorbike's headlight passes along the street.

## What the visitor does

- **Opening:** a 3–4 s camera glide from street level up to the dollhouse view. Any touch skips it.
  With reduced motion turned on, it starts in the dollhouse view.
- **Turn and zoom:** drag to turn, pinch or scroll to zoom. Limits stop the camera from going behind the
  building, under the street or through walls. The camera eases to a stop.
- **Tap spots**, each marked by a soft ring:
  - Menu board: the camera moves in and a menu card slides up with the same items and prices as the café
    demo site.
  - A cup on the counter: Abang Tapi pulls a kopi, lifting the mugs while a stream arcs between them.
  - The door sign: opening hours, the same as the café demo site.
  - A close button (and Esc) returns the camera to where it was.
- **Mood switch:** rainy dusk (the default), sunny morning, night.
  - Morning: a low warm sun, crisp shadows, a dry road and dust drifting in the sunbeams.
  - Night: the café is closing. Chairs are up on the tables, one light is still on over the counter where
    Abang Tapi wipes down, the street lamp glows, and a stray cat sleeps on a chair on the walkway.
    *My call:* no shutters across the front, since they would block the open dollhouse front. Every tap
    spot works in every mood; at night the kopi pull is one last cup for himself.
- **Sound:** rain, the street and the fan's hum, plus a pour sound during the kopi pull. It's off until the
  visitor turns it on and is made by code (no audio files).
- **The same things without the 3D:** a row of plain buttons (Menu · Pull a kopi · Opening hours) does
  what the tap spots do, so keyboards and screen readers can use the page.
- **Film** (*my call*, from the creative-media line): a "Play film" button hides the controls and runs a
  scripted camera pass of about 25 s through the three moods, with Abang Tapi pulling a kopi on the way.
  Any touch, Esc or the button stops it and gives the controls back. `?film` starts it on load, so a clip
  can be screen-recorded (a phone held upright records a vertical clip for Reels or TikTok). With reduced
  motion turned on, the button is hidden.
- **Links:** "Visit the café site" (the café demo) and "Back to Vision Forge".

Phone layout: the scene fills the screen under the banner, the mood switch sits at the top, and a hint
("Drag to turn · tap to explore") plus the café link sit at the bottom. The cards slide up from the bottom.

## Goals

- It looks rich and handmade, like a fine miniature: textured, warmly lit, alive (rain, steam, fans).
- It runs smoothly on an ordinary phone: at least 30 fps on a mid-range phone from the last 2–3 years,
  and 60 fps on a laptop.
- Something is on screen fast: the code-textured scene appears within about 2 s on a 4G phone, and photo
  textures fade in when they arrive.
- Everything in the scene is original: its own shapes, its own tile pattern, its own character.

## Non-goals (this version)

- No walking around inside at eye level, and no free flight.
- No real business, real tiles, real signage or real brand names.
- No AR, no VR, no multiplayer, no editing tools.
- No link from the live pages yet. Where it goes on the site is decided later (see "Placing it").

## Anti-goals

- Looking like a cheap game: flat colours, plastic surfaces, jagged edges, harsh lighting.
- A slow or hot phone, a long blank loading screen, or a page that crashes when memory runs low.
- Camera angles that show gaps, the underside or the back of the model.
- Imitating any real café, any real shophouse facade, or any scene or site that inspired it.

## Approaches (how the textures and lighting are made)

All three are pure Three.js in the browser, with no modelling app and no AI images.

1. **All drawn by code:** shapes and textures (plaster, tiles, wood, roof, rain) are generated as the page
   loads. Small and fast, fully original, and the moods are just lighting. Softer than photoreal.
2. **Code shapes with photo textures:** free scanned textures (public-domain) on the same shapes. More real
   up close, but 2–4 MB of images, and photo surfaces on simple shapes can look half real, half toy.
3. **Code, with lighting baked ahead of time:** the softest corner shadows, but three moods need three sets
   of baked files and moving things don't get the baked light.

**Yuan chose "both", which I read as 1 + 2 together:** the scene is built and textured by code first, so it
appears quickly and works on every phone. Photo textures then load for the surfaces where real material
shows most (marble, wood, plaster, roof tiles, road), and they fade in over the code versions. Code still
draws everything that must be original or must change with the mood: the floor pattern, grime and flaking
paint, rain streaks, wet sheen and puddles. Phones get smaller photo textures than laptops. If the photo
textures don't arrive, the scene stays fully usable on the code versions.

## Constraints

- **Three.js** from a pinned release on cdn.jsdelivr.net through an import map. No build step and no new
  npm dependency for the page.
- **Photo textures** come only from public-domain (CC0) libraries, are converted to WebP with `cwebp`, and
  are stored in the repo. Before anything is downloaded, Yuan gets the exact list (file, source, size) to
  approve. Budget: about 2.5 MB of textures for laptops and about 1 MB for phones; own code (excluding
  Three.js) under 150 KB. *My call:* every texture file stays under 150 KB, so the media-size check on
  the unmerged ads branch passes without an exception when both branches are merged.
- **Branch:** `3d-cafe`, cut from `main`, built independently of the ads branch. If both touch
  `site.config.mjs`, the second to merge resolves the small conflict.
- **Performance:** merge static shapes and repeat chairs, tables and raindrops as instances (about 150 draw
  calls at most); one shadow-casting light, with shadows redrawn only when the mood changes; pixel ratio
  capped (1.5 on phones, 2 on laptops) and lowered automatically if the frame rate drops. Rendering pauses
  when the tab is hidden. Memory is freed on mood switches, never leaked.
- **No WebGL:** a still illustration with a line saying 3D isn't available on this browser, plus the café
  link.
- **Site rules:** the page lives at `demos/cafe-3d/index.html` with its own style (demos are exempt from
  the design-system checks). It is `noindex`, listed in `site.config.mjs` as unlisted with the label
  "made-up business", carries the fixed banner "Demo by Vision Forge — a made-up business, not a real one ·
  Back to Vision Forge", and contains no phone numbers and no forbidden words. `npm test` must pass.
- **Built for reuse:** the shop is built as one self-contained part (its shapes, tap spots and moods), so
  it can later be placed inside a larger scene without a rewrite.
- **Machine:** keep development light: a tiny static server and a browser pane for visual checks, no
  headless browser.

## Testing

- Unit tests (`node --test`) cover the parts that can be checked without a screen: the menu and hours in
  the scene match the café demo page, the camera limits, the mood settings, the texture list and its size
  budget, and the site rules for the new page.
- Visual and frame-rate checks happen in the built-in browser pane, at laptop size and at phone size, in
  all three moods, with reduced motion on and off. A built-in frame-rate readout appears behind `?debug`.
- **Real phone (a mid-range Android, Chrome):** the page is opened on a phone on the local network from
  a small server, and the `?debug` frame rate is read in each mood. The server shares only the built
  `_site/` folder and runs only during the test. Quality tiers are tuned for Android Chrome first; iPhone
  Safari stays a later check.

## Placing it on the site (decided later, by Yuan)

This branch adds the page only, unlisted. A short separate note lists the options for linking it from the
site; nothing links to it until Yuan says so.

## Left to the builder

The exact shapes and proportions, the code texture methods, how the wet reflections are done within the
performance budget, the pour animation, the sound synthesis, the Three.js release (a recent one at least
two weeks old), file layout under `demos/cafe-3d/`, and which CC0 textures to propose.
