# Real districts in 3D at night, with a free street sample: design

Date: 2026-12-08 · Status: for Yuan's approval (open questions answered 2026-12-08) · Branch: `districts-3d`

## Why

Visitors should see a place they know, such as KLCC or George Town, rise out of the ground in 3D and light up at night,
then drag it around on their phone. The aim is to impress them enough to email us. What they ask for is a **free
sample**: they send a place and we send it back in 3D. This is the same kind of offer as the free listing check on the
small-business page. Yuan's choice (2026-12-08): the free sample, not a new priced package.

The demo also shows the 3D-4D page's promise, "put the real world in 3D", with something visitors can touch, and we
can keep adding places over time.

A private trial (8 Dec, outside this repo) built five places from OpenStreetMap and showed that the idea works:

| Place | Buildings | Heights guessed | Notes |
|---|---|---|---|
| KLCC, Kuala Lumpur | 982 | 69% | best: the twin towers come out right, from 25 map parts, 452 m |
| Merdeka 118, Kuala Lumpur | 1,240 | 69% | strong: 679 m tower with its spire |
| George Town, Penang | 1,537 | 70% | good: one tall tower over low shophouses (which really are low) |
| Mont Kiara, Kuala Lumpur | 449 | 90% | condo towers; flatter, because most heights are guessed |
| Downtown Pittsburgh | 597 | 65% | fine with a higher camera; rivers are hard to see at night |

## Goals

1. **The demo page** `demos/districts/`: one real place at a time, in 3D at night, with five places at launch.
2. **The free sample** is the page's main call to action. It's a mailto in the same shape as the free listing check.
3. **A way in from the 3D-4D page:** a strip after "Three ways to put the real world in 3D", with a picture and two
   buttons, "See it in 3D" and "Get your street free".
4. **Honesty:** the page says these are real places drawn from open map data, that most heights are guessed, and how
   the guessed heights look. It never sounds like a survey.
5. **Adding a place is cheap:** two scripts, run by hand, plus one line in a list. Tests catch a place that is
   missing its data or has a bad label.

## Non-goals

- **No live lookups.** A visitor can't type an address and see it straight away. The map servers' usage rules and
  their throttling (they refused requests sent close together in the trial) make it unsafe on a public site. Every
  place shown is built in advance.
- **No price, package card or Tier 1 change.** `interactive-3d.html` keeps its five priced packages. Its demo section
  says every demo is for a made-up café, so the district demo is not added there.
- **No home page link** for now: the home bar has only 8 px to spare at 1024 px.
- **Not a walk-through, a textured model or a property listing:** buildings are plain shapes with windows drawn by the
  shader.
- **Other kinds of example** (an exploded product, a floor plan turned into a 3D flat) get their own specs later.
- **Samples made for people who email never go into this repo.** They would show who asked.

## Anti-goals (a failure even if it works)

- It reads as accurate or survey-grade, or invites "is my building's height right?" disputes.
- It names a company or brand. Map data names some buildings after companies, so the page only ever shows labels we
  wrote by hand, never names taken from the map.
- It slows the 3D-4D page. three.js and the map data load only on the demo page, never on 3d-4d.html.
- It stutters or runs hot on a mid-range Android phone.

## What the visitor sees

```
┌──────────────────────────────────────────────────────────────┐
│ Demo by Vision Forge · real places, open map data      [← Back]│
│                                                              │
│           (full-screen 3D: the district at night,           │
│            buildings rising from the centre outwards)        │
│                                                              │
│ ┌ Merdeka 118, Kuala Lumpur: the district at night ┐         │
│ │ 1,240 buildings · 69% of heights guessed          │         │
│ │ Merdeka 118: 679 m on the map, 9 parts + spire    │         │
│ │ [Show guessed heights] [Replay]                   │         │
│ └───────────────────────────────────────────────────┘         │
│  Merdeka 118 · KLCC · George Town · Mont Kiara · Pittsburgh   │
│                                                              │
│  Your street, in 3D at night.  [Get your street free →]      │
│  Map data © OpenStreetMap contributors                       │
└──────────────────────────────────────────────────────────────┘
```

- **First second:** the ground and the street lines are there, and the buildings rise from the landmark outwards
  over about 4 s. Dusk turns to night by about 10 s, then the windows light up. The camera makes one slow half orbit
  and stops at about 22 s. (Same timeline as the trial.)
- **Drag, wheel and pinch** work at any time. Touching the view stops the intro camera move.
- **"Show guessed heights"** (aria-pressed) colours guessed buildings orange, so visitors can see which heights were
  guessed.
- **The place switcher** is plain links (`?place=<slug>`), so each place can be linked to directly. Default: `merdeka118`.
  KLCC is in the switcher but is never the first view or the poster (Yuan, 2026-12-08). Some stock photo sites only
  allow pictures of the twin towers for editorial use, so their owner may restrict commercial use of the likeness.
- **Numbers on the panel** come from the place's data file, never typed by hand.
- **The free sample block** (copy is draft, Yuan to check):
  - "Your street, in 3D at night. Email us a place in Malaysia or the US, such as your shop, hotel, mall or project
    site. We'll email back a link to that area, about 1.5 km across, in 3D. Free, one place per business. Heights come
    from open map data and are partly guessed, so quieter areas look flatter."
  - Button "Get your street free →": `mailto:tguanyuan@gmail.com`, subject `Enquiry: Free 3D street sample`, body
    `Hi Vision Forge,` / blank line / `Business name:` / `Place or address:` / `What it's for:` / `By when:` / blank
    line / `Thanks!`. Line breaks are `%0D%0A`, as in the other mailtos.
  - A second, quieter link: "Email us about 3D →", the existing 3D-4D enquiry mailto.
- **Credit:** "Map data © OpenStreetMap contributors", linking to openstreetmap.org/copyright. It's always visible
  and never covered by the panel.

### On the 3D-4D page

A full-width strip after the three package cards, in Viewfinder components. It has:

- a poster image of the Merdeka 118 night view (`demos/districts/poster.webp`, 640 × 400, like the other demo
  posters), with descriptive alt text
- the heading "See a real district in 3D"
- one line: "Real places from open map data, drawn in 3D at night. Heights are partly guessed."
- the buttons "See it in 3D →" (opens the demo in a new tab, like the interactive-3d demo cards) and "Get your street
  free →" (the same mailto as above)

## Constraints

- **Demo page rules** apply, because the page is in `demos/`:
  - `noindex`
  - listed in `unlisted` in `site.config.mjs`
  - no phone numbers
  - its own `<style>` allowed
- It is not a made-up business, so it has no "made-up business" banner. Its honesty labels in `site.config.mjs`
  instead:
  - `labelled`: "real places", "Map data © OpenStreetMap contributors", "guessed"
  - `overclaims`: "accurate", "exact height", "survey", "digital twin", "to the metre"
- **Look:** our own work, so the UI uses the Viewfinder tokens (ink, bone, ember for marks, never ember text on paper)
  and Space Grotesk + Inter. The scene keeps the trial's night palette.
- **three.js 0.184.0** from jsDelivr through an import map with SRI hashes, exactly as `demos/inspection/` does. No new
  npm dependency.
- **Phones:**
  - one place loaded per visit
  - each data file at most 300 KB
  - about 5 draw calls
  - device pixel ratio capped at 2 (1.5 on phones)
  - rendering pauses while the tab is hidden
- **No WebGL2:** a plain page with the poster, the same text and the same buttons, as `demos/inspection/` does.
  There is one poster, and it has a visible caption naming its place. The fallback doesn't download a data file and
  shows no numbers, so `?place=georgetown` never puts George Town's title over another place's picture. (Builder-check
  call.)
- **Reduced motion:** no rise, no orbit, no window flicker. It opens on the finished night view; drag still works.
- **Accessibility:**
  - the canvas has an aria-label naming the place and what is shown
  - controls are real buttons and links
  - a polite live region says when the place has loaded or failed
- **Licences:**
  - The data files are derived from OpenStreetMap, so they are under the ODbL. The page credits OSM and links the
    licence, and `demos/districts/data/` carries a short note saying the files are ODbL.
  - three.js is MIT.
  - The ODbL note is `demos/districts/data/LICENSE-data.txt`, the same way as `demos/teh-tarik/LICENSE-engine.txt`.
- **Publishing JSON:** `scripts/check.mjs` fails on any published `.json` or `.md`, on purpose. This branch adds one
  narrow exception: `.json` files under `demos/districts/` only, with a check test that a `.json` anywhere else still
  fails. (Builder-check call.)
- **Leak guard in a worktree:** `.forbidden-terms` is git-ignored, so a new worktree doesn't have it, and without it
  the guard skips silently. Copy it in before the first commit, and never stage it.
- **The 3D-4D page test** expects every mailto there to have the "Enquiry: 3D & 4D" subject. Change it to allow the
  strip's free-sample mailto, and only that one.
- **Privacy page:** add one line in English and Bahasa Malaysia. It says that when someone asks for a free sample, we
  look up the place they send on OpenStreetMap's public servers (Nominatim and Overpass), and that the sample link is
  hosted with Anthropic (Claude), outside this site. Update `privacy.test.mjs`
  to match. (Builder-check call.)
- **Labels:** every place title and landmark label is hand-written in the place list. A label names a place or a
  building ("Merdeka 118", "the tallest tower in view"), never a company. The repo's leak guard checks them like any
  other text.

## Data and tools

- `scripts/districts/fetch.mjs "<place>" <radius m> <slug>`: one Nominatim request and one Overpass request. A
  generic User-Agent; nothing personal goes in it. Results are cached in a git-ignored `.cache/districts/`, so a
  place is never fetched twice. It runs by hand only, never in `npm test` or CI. Wait 20 to 30 s between places.
- `scripts/districts/build-data.mjs <slug> …`: cache → `demos/districts/data/<slug>.json` in local metres. A data
  file never carries the search query or any name taken from the map, only numbers, outlines and our own labels. The
  trial's files did carry the query, and one query named a company. The rules, as proven in the trial:
  - a building's height is its height tag, else levels × 3.4 m (plus roof levels), else 10 m, marked guessed
    (6.8 m for a house or detached house)
  - an outline that has 3D parts inside it is drawn by its parts only
  - relation rings are joined, and outer rings are wound one way
  - the landmark is a named area, else the tallest building with a mapped height near the centre
- The pure parts (height rule, part-replaces-outline, ring joining and winding, landmark choice) live in
  `scripts/lib/districts.mjs` with unit tests. The two scripts are thin wrappers around it.
- `demos/districts/places.json` lists the places in switcher order:
  - slug
  - title (e.g. "Merdeka 118, Kuala Lumpur")
  - short switcher name
  - landmark label
  - landmark search radius
- A test checks that every listed place has a data file under 300 KB with a credit and the expected fields, and that
  no data file is left out of the list.

### Adding a place later

1. Run `fetch.mjs`, then `build-data.mjs`.
2. Open `?place=<slug>` in the preview and check it in the browser pane: the landmark is centred and not blocked,
   and it looks good.
3. Add one line to `places.json`.
4. `npm test`, then commit on a small branch. It goes live on Yuan's yes, as always.

A place is only added if its landmark is recognisable and the view holds up at night. The guessed share is shown
whatever it is.

## Tests

- Unit tests for `scripts/lib/districts.mjs`, covering the rules above.
- `places.json` and the data files, as above.
- A page test like the other demos:
  - `noindex`
  - the honesty labels
  - the credit link
  - the mailto subject and body, with `%0D%0A`
  - no phone numbers
  - a switcher link for every place
  - an import map pinned with SRI
  - the no-WebGL2 fallback holds the same buttons
- The 3D-4D strip: it links the demo and the mailto, has its poster alt text, and loads no three.js.
- The viewer is self-contained: no import or fetch leaves `demos/districts/` except three.js from jsDelivr, and the
  default place is `merdeka118`.
- `npm test` passes: unit, build, check.
- A visual check in the built-in browser pane (one tab, desktop and the mobile preset):
  - the intro runs and stops
  - drag and pinch work
  - the guessed toggle shows up at night
  - the credit is visible
  - the reduced-motion view is right

## Approaches considered

- **A. Its own demo page, plus a strip on the 3D-4D page (chosen).** The 3D only costs visitors who open it, a new
  place is a data file and a list line, and it follows the existing demo pattern.
- **B. Live 3D inside the 3D-4D page.** More people would see it, but every visitor to a page with prices would load
  three.js and the map data, and it would have to meet the full design-system checks.
- **C. Pictures or a video only.** The lightest option, but visitors lose the "drag it yourself" moment that does the
  impressing.

## How a free sample reaches them (Yuan, 2026-12-08)

- **A private link** to the same viewer, with their place in it. It's hosted outside this site and this repo (today
  as a Claude artifact, the way the trial was), and Yuan shares the link and sends the email. Not pictures: the link
  keeps the drag-it-yourself moment.
- **So the viewer must also run outside the site:**
  - from `index.html`, its script and one data file side by side, with `?place=` optional when there is one file
  - with no imports from other demos or site assets
  - from a copy of the folder that runs anywhere
  A test loads the viewer's files and fails on any import or fetch that leaves `demos/districts/`, except three.js
  from jsDelivr.
- Making a sample (fetch, build, copy the viewer and the one data file into a private folder, publish) is a private
  how-to, kept with the business notes, not in this repo.

## Left to the builder

- Exact layout and breakpoints of the panel and switcher.
- Rounding coordinates to shrink the data files.
- How the poster is made: a browser-pane screenshot of the Merdeka 118 night view, converted to WebP like the other
  posters.
- Where the "how to add a place" note lives (a header comment or a README under `scripts/districts/`, not in the
  published folder).
- How the viewer stays self-contained: its own small helpers (pixel-ratio cap, phone test) inside
  `demos/districts/`, not imports from other demos, so a copy of the folder runs anywhere.
