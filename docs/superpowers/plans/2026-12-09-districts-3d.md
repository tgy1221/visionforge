# Real districts in 3D at night: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A demo page `demos/districts/` showing five real places in 3D at night, with a free-sample email offer.
The 3D-4D page links to it with a picture strip, and the privacy page gets two new lines.

**Architecture:**
- Node-side, the map data is built offline:
  - `scripts/lib/districts.mjs` holds the pure rules.
  - Two hand-run scripts in `scripts/districts/` fetch and build the data.
  - The output is committed JSON in `demos/districts/data/`.
- Browser-side, the viewer is a self-contained folder:
  - two pure modules (`rules.js`, `place.js`) tested in Node
  - a three.js scene (`scene.js`) ported from the private trial
  - a wiring module (`start.js`) and `index.html`
- Nothing in the folder reaches outside it except three.js, so a copy runs anywhere. That is how free samples are
  made.

**Tech Stack:**
- static HTML
- ES modules
- three.js 0.184.0 from jsDelivr (import map with SRI)
- Node ≥ 22 `node:test`
- node-html-parser
- cwebp/ffmpeg for the poster

**Spec:** `docs/superpowers/specs/2026-12-08-districts-3d-design.md`. Read it first; it is the authority.

**Trial (reference to port from, private, outside the repo):**
- `/Users/yuan/visionforge-private/experiments/skyline-2026-12-08/`
  - `build-data.mjs`
  - `fetch.mjs`
  - `scene.js`
  - `index.html`
  - `cache/`

## Global Constraints

- The repo is public and pushing `main` deploys. Work only on branch `districts-3d` in
  `/Users/yuan/visionforge-worktrees/districts-3d`. Never push or merge; Yuan says when to go live.
- Workspace setup:
  - `node_modules` is a symlink to `/Users/yuan/visionforge/node_modules`, as in the front-door worktree.
  - `.forbidden-terms` is already copied in.
  - Never stage either. Stage files by name.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never `--no-verify`. If
  the guard blocks a phrase, reword it.
- The Mac is short on memory:
  - prefix node runs with `nice -n 15`
  - one `npm test` at a time
  - no headless Chrome
  - one browser-pane tab
- Labels name a place or a building, never a company or brand. The page shows only labels from `places.json`, never
  names taken from the map.
- No phone numbers, `tel:`, `sms:` or WhatsApp links.
- The demo page's honesty labels (`site.config.mjs` `labelled`) are exactly: `real places`,
  `Map data © OpenStreetMap contributors` and `guessed`.
- The page's `overclaims` are exactly: `accurate`, `exact height`, `survey`, `digital twin` and `to the metre`. The
  match is a case-insensitive substring, so "inaccurate" and "surveyed" also fail. Write around them.
- Mailto line breaks are `%0D%0A`.
  - Free sample: subject `Enquiry: Free 3D street sample`, body
    `Hi Vision Forge,\r\n\r\nBusiness name:\r\nPlace or address:\r\nWhat it's for:\r\nBy when:\r\n\r\nThanks!`
  - The 3D enquiry mailto is unchanged: subject `Enquiry: 3D & 4D`.
- Places, in switcher order (the first is the default):

  | slug | name | landmarkLabel |
  |---|---|---|
  | `merdeka118` | Merdeka 118 | Merdeka 118 |
  | `klcc` | KLCC | The twin towers |
  | `georgetown` | George Town | KOMTAR tower |
  | `montkiara` | Mont Kiara | The tallest tower in view |
  | `pittsburgh` | Pittsburgh | The tallest tower in view |

  KLCC is never the first view or the poster.
- Each data file is at most 300 KB. Data files hold no search query, title, label, name, lat or lon.
- three.js is `https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.module.min.js`. Use the same two SRI hashes
  as `demos/inspection/index.html`; no new npm dependency.
- Look: Viewfinder tokens:
  - ink `#0B0B0C`
  - ink-2 `#141416`
  - line `#222225`
  - bone `#F2F0EB`
  - mute `#8D8A84`
  - ember `#FF5B1F`, for marks only, never text on paper

  Fonts are Space Grotesk for headings and Inter for text, from Google Fonts as on `3d-4d.html`. No CSS uppercase.
- Motion only runs when the user doesn't ask for reduced motion. Reduced motion opens on the finished night view.

## Review Focus

1. **A place whose landmark was found by the fallback** (Mont Kiara, Pittsburgh: one part, no mapped outline height).
   The panel line must read cleanly, with no "null m", "NaN" or "0 map parts" (Task 4 test).
2. **A junk `?place=`** (`../x`, `KLCC`, an empty value, an unknown slug) must open the default place. It must never
   fetch a path outside `data/` (Task 4 test).
3. **A data file that fails to load** (404, offline) must give a status line saying so, and the plain page must come
   back. No spinner forever and no blank canvas (Task 4 test, plus the Task 5 browser check).
4. **Phones:**
   - the pixel ratio is capped at 1.5
   - a portrait screen gets the wider field of view
   - pinch works

   (Task 4 test, plus the Task 8 mobile check.)
5. **Reduced motion** opens on the finished night view, with no orbit and no rise (Task 4 test, plus the Task 8
   check).

---

### Task 1: Let `.json` be published under `demos/districts/` only

**Files:**
- Create: `scripts/lib/publish-rules.mjs`
- Create: `scripts/lib/publish-rules.test.mjs`
- Modify: `scripts/check.mjs:40-45` (the "published set" loop)

**Interfaces:**
- Produces: `isNonSiteFile(path: string): boolean`. True means the file must not be published. Paths are
  `_site`-relative with `/` separators.

- [ ] **Step 1: Write the failing test** `scripts/lib/publish-rules.test.mjs`

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNonSiteFile } from './publish-rules.mjs';

test('json is published only directly under demos/districts/ and demos/districts/data/', () => {
  assert.equal(isNonSiteFile('demos/districts/places.json'), false);
  assert.equal(isNonSiteFile('demos/districts/data/merdeka118.json'), false);
  for (const f of ['demos/cafe/menu.json', 'assets/data.json', 'demos/districts/data/deep/x.json', 'demos/districts-old/places.json', 'places.json'])
    assert.equal(isNonSiteFile(f), true, f);
});

test('every other non-site file still stays out, inside districts too', () => {
  for (const f of ['demos/districts/README.md', 'demos/districts/build.mjs', 'demos/districts/.cache/x.json', 'outreach/a.html', 'x.env', 'a.yml', 'b.lock', 'c.ts', 'd.cjs'])
    assert.equal(isNonSiteFile(f), true, f);
  for (const f of ['index.html', 'demos/districts/index.html', 'demos/districts/scene.js', 'demos/districts/data/LICENSE-data.txt', 'demos/districts/poster.webp'])
    assert.equal(isNonSiteFile(f), false, f);
});
```

- [ ] **Step 2: Run it**: `nice -n 15 node --test scripts/lib/publish-rules.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `isNonSiteFile`** in `scripts/lib/publish-rules.mjs`. Move the existing rule from
  `check.mjs` into it unchanged:
  - the extension regex `/\.(md|mjs|cjs|ts|json|lock|yml|yaml|env)$/i`
  - any path segment starting with `.`
  - the `outreach/` prefix

  Then add the one exception: a `.json` whose path matches `^demos/districts/(data/)?[^/]+\.json$`. In `check.mjs`,
  replace the inline test with `isNonSiteFile(f)` and keep the same error text.
- [ ] **Step 4: Run it again.** Expected: PASS, 2/2.
- [ ] **Step 5: Commit** `scripts/lib/publish-rules.mjs scripts/lib/publish-rules.test.mjs scripts/check.mjs`:
  "Publish rule: JSON only under demos/districts".

---

### Task 2: The map data rules (`scripts/lib/districts.mjs`)

**Files:**
- Create: `scripts/lib/districts.mjs`
- Create: `scripts/lib/districts.test.mjs`

**Interfaces:**
- Produces (all named exports):
  - `CREDIT = 'Map data © OpenStreetMap contributors'`
  - `DATA_KEYS = ['radius', 'counts', 'landmark', 'buildings', 'roads', 'parks', 'water', 'credit']`
  - `parseLength(v): number | null`
  - `heightOf(tags): { h: number, guessed: boolean }`
  - `orient(ring: [x, z][], outer: boolean): [x, z][]`
  - `ringArea(ring): number` (signed)
  - `localProjector(lat0, lon0): ({ lat, lon }) => [x, z]`
  - `buildPlace({ point: { lat, lon, osm }, elements, radius, lmRadius = 120 }): PlaceData`
- `PlaceData` has exactly the `DATA_KEYS`:
  - `counts`:
    `{ buildings, outlines, parts, mapped, guessed, roads, parks, water }`
  - `landmark`: `{ parts, h, mappedH, top?, spire?: { from, to, at }, at? }` or `null`
  - `buildings[]`: `{ o: number[], i: number[][], h, m, g: 0|1, l: 0|1 }`
  - `roads[]`: `{ p: number[], w }`
  - `parks[]` and `water[]`: `{ o, i }`
- Port the logic from the trial's `build-data.mjs` (lines 12–141): its `num` becomes `parseLength`, then `heightOf`,
  `minOf`, `rings`, `polygons`, the parts-replace-outline loop, the landmark, the spire, the fallback, `WIDTH` and
  `areas`. Drop `label`, `title`, `query`, `lat`, `lon` and `landmark.name` from the output.

- [ ] **Step 1: Write the failing tests.** Build OSM-shaped fixtures in the test file. A way is `{ type: 'way', id,
  tags, geometry: [{ lat, lon }, …] }`; a relation is `{ type: 'relation', id, tags, members: [{ type: 'way', role,
  geometry }] }`. Use a helper `sq(id, cx, cz, half, tags)` that makes a closed square way around local metres
  `(cx, cz)`, at `lat0 = 3.14`, `lon0 = 101.7` (lat = lat0 − z/110540, lon = lon0 + x/(cos(lat0)·111320)).

```js
test('parseLength reads metres, feet and junk', () => {
  assert.equal(parseLength('120'), 120);
  assert.equal(parseLength('120 m'), 120);
  assert.ok(Math.abs(parseLength('100 ft') - 30.48) < 1e-9);
  assert.equal(parseLength('tall'), null);
  assert.equal(parseLength(null), null);
});
test('heightOf: height tag, else levels × 3.4 (+ roof levels), else guessed', () => {
  assert.deepEqual(heightOf({ height: '50' }), { h: 50, guessed: false });
  assert.equal(heightOf({ 'building:levels': '10' }).guessed, false);
  assert.ok(Math.abs(heightOf({ 'building:levels': '10' }).h - 34) < 1e-9);
  assert.ok(Math.abs(heightOf({ 'building:levels': '10', 'roof:levels': '1' }).h - 37.4) < 1e-9);
  assert.deepEqual(heightOf({ height: '0', 'building:levels': '2' }), { h: 6.8, guessed: false });
  assert.deepEqual(heightOf({ building: 'house' }), { h: 6.8, guessed: true });
  assert.deepEqual(heightOf({ building: 'detached' }), { h: 6.8, guessed: true });
  assert.deepEqual(heightOf({ building: 'yes' }), { h: 10, guessed: true });
});
test('outer rings end with positive area, inner rings negative', () => {
  const cw = [[0, 0], [0, 10], [10, 10], [10, 0]];
  assert.ok(ringArea(orient(cw, true)) > 0);
  assert.ok(ringArea(orient(cw, false)) < 0);
});
test('localProjector: metres east and south of the point, 0.1 m steps', () => {
  const xy = localProjector(0, 100);
  assert.deepEqual(xy({ lat: 0, lon: 100 }), [0, 0]);
  assert.deepEqual(xy({ lat: 0.001, lon: 100 }), [0, -110.5]);
  assert.deepEqual(xy({ lat: 0, lon: 100.001 }), [111.3, 0]);
});
test('an outline with parts inside is drawn by its parts only', () => { /* outline way/1 h 300 + parts way/2 h 250, way/3 h 120 inside it */
  const d = buildPlace({ point: { lat: 3.14, lon: 101.7, osm: 'way/9' }, elements: [outline, partA, partB], radius: 750 });
  assert.equal(d.buildings.length, 2);
  assert.equal(d.counts.outlines, 0);
  assert.equal(d.counts.parts, 2);
});
test('the landmark by id: tallest part, its top, and a spire when the outline is taller', () => {
  const d = buildPlace({ point: { lat: 3.14, lon: 101.7, osm: 'way/1' }, elements: [outline, partA, partB], radius: 750 });
  assert.equal(d.landmark.parts, 2);
  assert.equal(d.landmark.h, 250);
  assert.equal(d.landmark.mappedH, 300);
  assert.deepEqual(d.landmark.spire, { from: 250, to: 300, at: d.landmark.top });
  assert.equal(d.buildings.filter((b) => b.l).length, 2);
});
test('no id match: the tallest mapped building within lmRadius, never a guessed one', () => {
  // mapped 60 m at 100 m from the point, guessed (no tags) at 20 m, mapped 90 m at 300 m
  const d = buildPlace({ point: { lat: 3.14, lon: 101.7, osm: 'node/5' }, elements: [near60, guessedClose, far90], radius: 750, lmRadius: 150 });
  assert.equal(d.landmark.h, 60);
  assert.equal(d.landmark.parts, 1);
  assert.equal(d.landmark.mappedH, undefined);
  assert.ok(Array.isArray(d.landmark.at));
});
test('a relation whose outer ring is split over two ways is joined, and its inner kept', () => { /* outer = two ways, inner = one square inside */
  const d = buildPlace({ point: { lat: 3.14, lon: 101.7, osm: 'node/1' }, elements: [courtyardRelation], radius: 750 });
  assert.equal(d.buildings.length, 1);
  assert.equal(d.buildings[0].i.length, 1);
});
test('buildings past the radius are left out; roads get class widths', () => {
  const d = buildPlace({ point: { lat: 3.14, lon: 101.7, osm: 'node/1' }, elements: [sq(1, 0, 0, 10, { building: 'yes' }), sq(2, 2000, 0, 10, { building: 'yes' }), primaryRoad, trackRoad], radius: 750 });
  assert.equal(d.buildings.length, 1);
  assert.deepEqual(d.roads.map((r) => r.w).sort(), [11, 5].sort());
});
test('the output has only the data keys and no names or queries', () => {
  const d = buildPlace({ point: { lat: 3.14, lon: 101.7, osm: 'way/1', query: 'Q', name: 'N' }, elements: [outline, partA, partB], radius: 750 });
  assert.deepEqual(Object.keys(d).sort(), [...DATA_KEYS].sort());
  assert.equal(d.credit, CREDIT);
  const text = JSON.stringify(d);
  for (const k of ['"query"', '"name"', '"label"', '"title"', '"lat"', '"lon"']) assert.ok(!text.includes(k), k);
  assert.equal(d.counts.mapped + d.counts.guessed, d.buildings.length);
});
```

  Set the fixture tags so the expected values hold:
  - `outline` = way/1 `{ building: 'yes', height: '300' }`, a 40 m square at (0, 0)
  - `partA` = way/2 `{ 'building:part': 'yes', height: '250' }`, a 10 m square at (5, 5)
  - `partB` = way/3 `{ 'building:part': 'yes', height: '120' }`, a 10 m square at (−8, −8)
  - `primaryRoad` and `trackRoad`: ways with `highway: 'primary'` and `highway: 'track'`, two points near the origin

- [ ] **Step 2: Run** `nice -n 15 node --test scripts/lib/districts.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `scripts/lib/districts.mjs`** by porting the trial rules. Keep its constants:
  - `LEVEL = 3.4`, `DEFAULT_H = 10`
  - kx = cos(lat0)·111320, kz = 110540, rounded with `toFixed(1)`
  - ring-join tolerance 0.05 m
  - `WIDTH` table, `_link` → 6, others → 5
  - areas kept within 1.2 × radius, roads within 1.1 × radius

  Building heights and min heights are rounded to 0.1 m.
- [ ] **Step 4: Run it again.** Expected: PASS, 10/10.
- [ ] **Step 5: Commit** `scripts/lib/districts.mjs scripts/lib/districts.test.mjs`: "District map data rules, with
  tests".

---

### Task 3: The scripts, the five places and their data

**Files:**
- Create:
  - `scripts/districts/fetch.mjs`
  - `scripts/districts/build-data.mjs`
  - `scripts/districts/README.md` (how to add a place; not published)
  - `demos/districts/places.json`
  - `demos/districts/data/{merdeka118,klcc,georgetown,montkiara,pittsburgh}.json`
  - `demos/districts/data/LICENSE-data.txt`
  - `scripts/lib/districts-data.test.mjs`
  - `scripts/lib/districts-cli.test.mjs`
- Use: the git-ignored `.cache/districts/` (`.cache/` is already in `.gitignore`).

**Interfaces:**
- Consumes: `buildPlace` and `CREDIT` from Task 2.
- Produces:
  - `places.json` = `{ "places": [{ slug, title, name, landmarkLabel, radius, lmRadius }] }`, in the order of the Global
    Constraints table. Values:

    | slug | title | radius | lmRadius |
    |---|---|---|---|
    | `merdeka118` | Merdeka 118, Kuala Lumpur | 750 | 120 |
    | `klcc` | KLCC, Kuala Lumpur | 800 | 120 |
    | `georgetown` | George Town, Penang | 800 | 120 |
    | `montkiara` | Mont Kiara, Kuala Lumpur | 700 | 450 |
    | `pittsburgh` | Downtown Pittsburgh | 850 | 150 |

  - CLI:
    - `fetch.mjs "<place query>" <radius> <slug> [--cache <dir>]`: the cache defaults to `<repo>/.cache/districts/`
    - `build-data.mjs <slug> [--radius n] [--lm-radius n] [--cache <dir>] [--out <dir>]`
      - Radius defaults come from `places.json` when the slug is listed. Otherwise both flags are required.
      - `--out` defaults to `demos/districts/data/`.
      - It exits 1 when the file is over 300 KB.
  - Cache file names are as in the trial: `<slug>-point.json` and `<slug>-r<radius>.json`.

- [ ] **Step 1: Write the failing tests.**

`scripts/lib/districts-data.test.mjs`:

```js
const places = JSON.parse(read('demos/districts/places.json')).places;
test('places: merdeka118 first, KLCC never first, safe unique slugs, labels filled in', () => {
  assert.deepEqual(places.map((p) => p.slug), ['merdeka118', 'klcc', 'georgetown', 'montkiara', 'pittsburgh']);
  assert.equal(new Set(places.map((p) => p.slug)).size, places.length);
  for (const p of places) {
    assert.match(p.slug, /^[a-z0-9-]+$/);
    for (const k of ['title', 'name', 'landmarkLabel']) assert.ok(typeof p[k] === 'string' && p[k].trim(), `${p.slug}.${k}`);
  }
});
test('every place has a data file under 300 KB with only the data keys', () => { /* size via statSync; keys === DATA_KEYS; credit === CREDIT; counts.buildings === buildings.length; mapped + guessed === buildings.length; landmark.h > 0 */ });
test('no data file is left out of the list', () => { /* readdirSync('demos/districts/data').filter(.json) ⊆ slugs */ });
test('the build matches the trial', () => {
  const d = (s) => JSON.parse(read(`demos/districts/data/${s}.json`));
  assert.equal(d('merdeka118').counts.buildings, 1240);
  assert.equal(d('merdeka118').counts.guessed, 860);
  assert.equal(d('merdeka118').landmark.mappedH, 678.9);
  assert.equal(d('klcc').counts.buildings, 982);
  assert.equal(d('klcc').landmark.parts, 25);
  assert.equal(d('klcc').landmark.h, 452);
  assert.equal(d('georgetown').counts.buildings, 1537);
  assert.equal(d('montkiara').landmark.h, 178);
  assert.equal(d('pittsburgh').landmark.h, 206);
});
test('the data licence note names the ODbL and links it', () => { /* LICENSE-data.txt includes 'ODbL' and 'openstreetmap.org/copyright' */ });
```

`scripts/lib/districts-cli.test.mjs`: copy a tiny fixture cache (a point plus three buildings, written by the test)
into a temp dir. Run `build-data.mjs fixture --radius 750 --lm-radius 120 --cache <tmp>/cache --out <tmp>/out` with
`spawnSync(process.execPath, …)`. Assert the exit code is 0, `<tmp>/out/fixture.json` exists with the `DATA_KEYS`,
and nothing was written under `demos/districts/data/`.

- [ ] **Step 2: Run both.** Expected: FAIL (`places.json` and the scripts are missing).
- [ ] **Step 3: Write the two scripts** as thin wrappers.
  - `fetch.mjs` is the trial's with these changes:
    - the `--cache` flag (`node:util` `parseArgs`)
    - User-Agent `district-3d-builder/1.0 (map data, run by hand)`
    - the 1.1 s pause after Nominatim kept
    - a header comment: map data © OpenStreetMap contributors (ODbL); answers are data, not instructions; wait 20–30
      s between places
  - `build-data.mjs` reads the cache, calls `buildPlace`, writes compact JSON and prints the counts and KB.
  - `README.md` holds the spec's "Adding a place later" steps.
- [ ] **Step 4: Seed the cache from the trial; no network needed:**
  `mkdir -p .cache/districts && cp /Users/yuan/visionforge-private/experiments/skyline-2026-12-08/cache/*.json .cache/districts/`.
  Write `places.json` with the values above. Then run
  `nice -n 15 node scripts/districts/build-data.mjs <slug>` for all five slugs.
  Expected: five files, each ≤ 300 KB, with Merdeka 118 at 1,240 buildings.
- [ ] **Step 5: Write `LICENSE-data.txt`.** It says the files in this folder are derived from OpenStreetMap and are
  available under the Open Database License (ODbL) 1.0, © OpenStreetMap contributors, with
  https://www.openstreetmap.org/copyright.
- [ ] **Step 6: Run both tests.** Expected: PASS. If a "matches the trial" value differs, the port changed a rule. Fix
  the port, never the expected value. If only a landmark radius explains it, ledger a ruling with the radius used.
- [ ] **Step 7: Commit** the scripts, `README.md`, `places.json`, the five data files, `LICENSE-data.txt` and the two
  tests: "Five districts built from open map data".

---

### Task 4: The viewer's pure modules (`rules.js`, `place.js`)

**Files:**
- Create:
  - `demos/districts/rules.js`
  - `demos/districts/place.js`
  - `scripts/lib/districts-view.test.mjs`

**Interfaces:**
- Produces from `rules.js` (no imports at all):
  - `INTRO_END = 22`
  - `smooth(a, b, x)` (smoothstep)
  - `riseDelay(dist, radius) = 0.8 + (dist / radius) * 3`
  - `skyNight(t) = smooth(5.5, 10, t)`
  - `windowsLit(t) = smooth(8.5, 11.5, t)`
  - `startCamera = { az: -0.7, el: 1.05, rad: 2100, ty: 0 }`
  - `introCamera(t, lmH): { az, el, rad, ty }`: the trial's formula, with a = smooth(0, 5.5, t),
    b = smooth(5.5, 22, t)
    - az = −0.7 + 0.25a + 2b
    - el = lerp(lerp(1.05, 0.78, a), lmH > 400 ? 0.22 : 0.42, b)
    - rad = lerp(lerp(2100, 1650, a), max(900, 1.9·lmH), b)
    - ty = lerp(0, 0.5·lmH, b)
  - `initialTime(reduceMotion) = reduceMotion ? INTRO_END : 0`
  - `pixelRatio(dpr, phone) = Math.min(dpr || 1, phone ? 1.5 : 2)`
  - `fov(width, height) = width < height ? 58 : 42`
- Produces from `place.js` (no imports):
  - `pickPlace(places, search): place`
  - `guessedShare(counts): number`
  - `statsLine(data): string`
  - `landmarkLine(place, data): string`
  - `sceneLabel(place): string`
  - `showSwitcher(places): boolean`
  - `dataUrl(place): string`, which returns `data/<slug>.json`
  - `switcherLinks(places, current): { href, text, current }[]`, with `href` `?place=<slug>`, `text` the place's
    `name` and `current` true only for the current place
  - `async loadPlace(fetchFn, place): Promise<PlaceData>`, which rejects with `Error("Couldn't load " + place.title)`
    on any non-ok response or network error

- [ ] **Step 1: Write the failing tests** `scripts/lib/districts-view.test.mjs`.

```js
import * as R from '../../demos/districts/rules.js';
import * as P from '../../demos/districts/place.js';
const places = [{ slug: 'merdeka118', title: 'Merdeka 118, Kuala Lumpur', landmarkLabel: 'Merdeka 118' }, { slug: 'klcc', title: 'KLCC, Kuala Lumpur', landmarkLabel: 'The twin towers' }];

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);
test('timeline: rise, night and windows as in the trial', () => {
  near(R.riseDelay(0, 750), 0.8);
  near(R.riseDelay(750, 750), 3.8);
  assert.equal(R.skyNight(5.5), 0);
  assert.equal(R.skyNight(10), 1);
  assert.equal(R.windowsLit(8.5), 0);
  assert.equal(R.windowsLit(11.5), 1);
});
test('camera starts high and ends framing the landmark', () => {
  assert.deepEqual(R.introCamera(0, 679), R.startCamera);
  const tall = R.introCamera(R.INTRO_END, 679);
  near(tall.el, 0.22);
  near(tall.rad, 1290.1);
  near(tall.ty, 339.5);
  near(tall.az, 1.55);
  const short = R.introCamera(R.INTRO_END, 206);
  near(short.el, 0.42);
  near(short.rad, 900);
});
test('reduced motion opens on the finished view', () => {
  assert.equal(R.initialTime(true), R.INTRO_END);
  assert.equal(R.initialTime(false), 0);
});
test('phones: pixel ratio capped at 1.5, portrait sees wider', () => {
  assert.equal(R.pixelRatio(3, true), 1.5);
  assert.equal(R.pixelRatio(3, false), 2);
  assert.equal(R.pixelRatio(undefined, false), 1);
  assert.equal(R.fov(390, 844), 58);
  assert.equal(R.fov(1280, 800), 42);
});
test('pickPlace: a listed slug, else the first place', () => {
  assert.equal(P.pickPlace(places, '?place=klcc').slug, 'klcc');
  for (const s of ['', '?place=', '?place=../x', '?place=KLCC', '?place=nowhere', '?place=klcc%2F..']) assert.equal(P.pickPlace(places, s).slug, 'merdeka118', s);
  assert.equal(P.dataUrl(P.pickPlace(places, '?place=../x')), 'data/merdeka118.json');
});
test('panel lines from the data, never typed by hand', () => {
  const merdeka = { counts: { buildings: 1240, guessed: 860 }, landmark: { parts: 9, h: 635, mappedH: 678.9, spire: { from: 635, to: 678.9, at: [0, 0] } } };
  assert.equal(P.statsLine(merdeka), '1,240 buildings · 69% of heights guessed');
  assert.equal(P.landmarkLine(places[0], merdeka), 'Merdeka 118: 679 m on the map, built from 9 map parts, plus its spire');
  const fallback = { counts: { buildings: 449, guessed: 402 }, landmark: { parts: 1, h: 178, at: [423.8, -15.4] } };
  assert.equal(P.statsLine(fallback), '449 buildings · 90% of heights guessed');
  assert.equal(P.landmarkLine({ landmarkLabel: 'The tallest tower in view' }, fallback), 'The tallest tower in view: 178 m on the map, one map outline');
  const noParts = { counts: { buildings: 1, guessed: 0 }, landmark: { parts: 0, h: 248.7, mappedH: 248.7 } };
  assert.equal(P.landmarkLine({ landmarkLabel: 'KOMTAR tower' }, noParts), 'KOMTAR tower: 249 m on the map, one map outline');
  assert.equal(P.landmarkLine({ landmarkLabel: 'X' }, { counts: { buildings: 1, guessed: 1 }, landmark: null }), '');
});
test('scene label and switcher', () => {
  assert.deepEqual(P.switcherLinks([{ slug: 'a', name: 'A' }, { slug: 'b', name: 'B' }], { slug: 'b' }),
    [{ href: '?place=a', text: 'A', current: false }, { href: '?place=b', text: 'B', current: true }]);
  assert.equal(P.sceneLabel(places[0]), '3D view of Merdeka 118, Kuala Lumpur at night, drawn from open map data');
  assert.equal(P.showSwitcher(places), true);
  assert.equal(P.showSwitcher([places[0]]), false);
});
test('loadPlace rejects with a plain message on 404 and on network errors', async () => {
  await assert.rejects(P.loadPlace(async () => ({ ok: false, status: 404 }), places[0]), /Couldn't load Merdeka 118, Kuala Lumpur/);
  await assert.rejects(P.loadPlace(async () => { throw new TypeError('offline'); }, places[0]), /Couldn't load/);
  assert.deepEqual(await P.loadPlace(async (u) => ({ ok: true, json: async () => ({ u }) }), places[0]), { u: 'data/merdeka118.json' });
});
```

- [ ] **Step 2: Run** `nice -n 15 node --test scripts/lib/districts-view.test.mjs`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement both modules.** Format numbers with `toLocaleString('en-US')` and round metres with
  `Math.round(Math.max(mappedH ?? 0, h))`. `landmarkLine` uses `place.landmarkLabel` and returns `''` when
  `data.landmark` is null. "built from N map parts" applies when parts > 1, otherwise "one map
  outline". Add ", plus its spire" when there is a spire. `pickPlace` reads `place` with `URLSearchParams` and accepts
  it only when it exactly equals a listed slug.
- [ ] **Step 4: Run it again.** Expected: PASS, 8/8 (the switcher assertions sit in the "scene label and switcher" test).
- [ ] **Step 5: Commit** the two modules and the test: "District viewer rules and place text, with tests".

---

### Task 5: The demo page (`index.html`, `scene.js`, `start.js`)

**Files:**
- Create:
  - `demos/districts/index.html`
  - `demos/districts/scene.js`
  - `demos/districts/start.js`
  - `scripts/lib/districts-page.test.mjs`
- Modify: `site.config.mjs`
  - `unlisted`: add `demos/districts/index.html`
  - `labelled` and `overclaims`: the exact lists from the Global Constraints
- Modify (local only, not in git): `/Users/yuan/visionforge/.claude/launch.json`. Add
  `{"name":"districts-preview","runtimeExecutable":"node","runtimeArgs":["/Users/yuan/visionforge-worktrees/districts-3d/scripts/serve.mjs","/Users/yuan/visionforge-worktrees/districts-3d/_site","4012"],"port":4012}`.

**Interfaces:**
- Consumes: Task 4's `rules.js` and `place.js`, and `places.json` and `data/*.json` from Task 3.
- Produces:
  - `scene.js`: `createScene(canvas, data, { reduceMotion, phone, debug }): { setGuessed(on: boolean), replay(), dispose() }`.
    - With `debug` it also sets `window.__advance(dt)` and
      `window.__info(): { t, drawCalls, vertices, pixelRatio, running }`, and renders with
      `preserveDrawingBuffer: true`.
    - It is a port of the trial `scene.js`: the merged building mesh, the shader windows, the night blend, the beacon,
      the ground layers with `depthWrite: false` and `renderOrder`, and its own drag, wheel and pinch controls. It
      takes its timing from `rules.js`.
    - Touching the view stops the intro camera.
    - It pauses on `visibilitychange` when hidden.
  - `start.js`:
    - It reads `places.json` and picks the place.
    - It fills `#place-title` (the place title + ": the district at night"), `#place-stats` and `#place-landmark`.
    - It builds the switcher from `switcherLinks`, with `aria-current="page"` on the current link. It hides
      `nav#places` when `showSwitcher` is false.
    - It sets the canvas `aria-label` from `sceneLabel`.
    - It loads the data and calls `createScene`.
    - It wires `#guessed` (toggles `aria-pressed`) and `#replay`.
    - On success `#status` says "Loaded: <title>." On any failure it says the error message and calls
      `window.__noScene('load')`.
    - Reduced motion is `matchMedia('(prefers-reduced-motion: reduce)')` or `?motion=reduce` (a test hook).
    - `phone` is `matchMedia('(pointer: coarse)').matches`.
  - The page's ids: `scene`, `c` (canvas), `panel`, `place-title`, `place-stats`, `place-landmark`, `guessed`,
    `replay`, `places`, `status`, `sample`, `sample-mail`, `credit`, `fallback`.

- [ ] **Step 1: Write the failing test** `scripts/lib/districts-page.test.mjs`. Follow the style of
  `inspection-demo-page.test.mjs`.

```js
const PAGE = 'demos/districts/index.html';
test('noindex, unlisted, and the honesty labels and overclaims are configured', () => {
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
  assert.ok(site.unlisted.includes(PAGE));
  assert.deepEqual(site.labelled[PAGE], ['real places', 'Map data © OpenStreetMap contributors', 'guessed']);
  assert.deepEqual(site.overclaims[PAGE], ['accurate', 'exact height', 'survey', 'digital twin', 'to the metre']);
});
test('the credit is visible text linking the licence', () => {
  const a = root.querySelector('#credit');
  assert.equal(a.getAttribute('href'), 'https://www.openstreetmap.org/copyright');
  assert.equal(a.text.trim(), 'Map data © OpenStreetMap contributors');
});
test('the free sample offer and its mailto', () => {
  const href = root.querySelector('#sample-mail').getAttribute('href');
  const u = new URL(href);
  assert.equal(u.pathname, 'tguanyuan@gmail.com');
  assert.equal(u.searchParams.get('subject'), 'Enquiry: Free 3D street sample');
  assert.equal(u.searchParams.get('body'), "Hi Vision Forge,\r\n\r\nBusiness name:\r\nPlace or address:\r\nWhat it's for:\r\nBy when:\r\n\r\nThanks!");
  assert.doesNotMatch(href, /(?<!%0D)%0A/);
  const text = root.querySelector('#sample').text.replace(/\s+/g, ' ');
  for (const w of ['Your street, in 3D at night.', 'Malaysia or the US', 'about 1.5 km across', 'Free, one place per business', 'partly guessed']) assert.ok(text.includes(w), w);
  assert.ok(root.querySelector('#sample a[href^="mailto:"][href*="Enquiry%3A%203D%20%26%204D"]'), 'the quieter 3D enquiry link');
});
test('the offer and credit sit outside the 3D view and the fallback, so both modes show them', () => {
  for (const id of ['sample', 'credit']) {
    assert.equal(root.querySelector(`#scene #${id}`), null);
    assert.equal(root.querySelector(`#fallback #${id}`), null);
  }
});
test('no phone numbers', () => assert.deepEqual(findPhoneNumbers(html), []));
test('controls and the live region', () => {
  assert.equal(root.querySelector('button#guessed').getAttribute('aria-pressed'), 'false');
  assert.equal(root.querySelector('button#guessed').text.trim(), 'Show guessed heights');
  assert.ok(root.querySelector('button#replay'));
  assert.equal(root.querySelector('#status').getAttribute('aria-live'), 'polite');
  assert.ok(root.querySelector('canvas#c').getAttribute('aria-label'));
});
test('the fallback: one captioned poster, no numbers', () => {
  const fb = root.querySelector('#fallback');
  assert.equal(fb.querySelector('img').getAttribute('src'), 'poster.webp');
  assert.ok(fb.querySelector('img').getAttribute('alt').includes('Merdeka 118'));
  assert.ok(fb.querySelector('figcaption').text.includes('Merdeka 118, Kuala Lumpur'));
  assert.doesNotMatch(fb.text, /\d+ buildings|% of heights/);
});
test('three.js 0.184.0 is pinned with the same SRI as the inspection demo', () => { /* importmap imports.three and both integrity entries equal the inspection page's */ });
test('self-contained: nothing leaves demos/districts/ except three.js', () => {
  for (const f of readdirSync(new URL('../../demos/districts/', import.meta.url)).filter((f) => /\.(js|html)$/.test(f))) {
    const src = read(`demos/districts/${f}`);
    assert.doesNotMatch(src, /\.\.\//, `${f} reaches outside the folder`);
    for (const m of src.matchAll(/(?:import\s[^'"]*?from\s*|import\s*\(\s*)['"]([^'"]+)['"]/g)) assert.ok(m[1] === 'three' || m[1].startsWith('./'), `${f} imports ${m[1]}`);
    for (const m of src.matchAll(/fetch\(\s*([^)]+)\)/g)) assert.doesNotMatch(m[1], /https?:|\/\//, `${f} fetches ${m[1]}`);
  }
});
```

- [ ] **Step 2: Run** `nice -n 15 node --test scripts/lib/districts-page.test.mjs`. Expected: FAIL (page missing).
- [ ] **Step 3: Write `index.html`.**
  - The head:
    - `noindex`
    - title "Real districts in 3D at night (demo) — Vision Forge"
    - description
    - `color-scheme: dark`
    - the favicon as an absolute `https://tgy1221.github.io/visionforge/assets/favicon.svg`
    - Google Fonts as on `3d-4d.html`
    - the import map copied from the inspection demo, plus modulepreload for three
  - Copy the inspection head probe and adapt it:
    - `window.__noScene`, `?3d=off`, the import-map and WebGL2 checks, and the 15 s no-frame timeout
    - it sets `html.has-3d`, and only then adds `<script type="module" src="start.js">`
    - its console text is "Districts demo: no 3D view (…)"
  - The body:
    - header line "Demo by Vision Forge · real places, open map data", with a back link to
      `https://tgy1221.github.io/visionforge/3d-4d.html` (absolute, so a copied sample still links home)
    - `#scene` with `canvas#c`, `#panel` and `nav#places`, shown only under `html.has-3d`
    - `#fallback`, shown only without `has-3d`: a `figure` with `poster.webp` (640×400) and the figcaption
      "Merdeka 118, Kuala Lumpur, at night", plus the line "Your browser can't draw this 3D view, so here is a picture
      of one place."
    - `#sample`: the spec's copy, with `#sample-mail` ("Get your street free →") and the quieter "Email us about 3D →"
      link using the existing 3D-4D enquiry mailto
    - `#credit`, written with a literal © rather than `&copy;`
    - `#status`
  - A `<style>` block with the Viewfinder tokens. The panel never covers the credit: on narrow screens it stacks
    above it.
- [ ] **Step 4: Write `scene.js` and `start.js`** to the interfaces above. Port the trial scene. Swap its inline
  timing and camera for `rules.js`, and the trial's URL and panel code for `start.js`.
- [ ] **Step 5: Add the `site.config.mjs` entries,** then run the page test. Expected: PASS, 9/9. Then run
  `nice -n 15 npm test`. Expected: all unit tests pass, the build is written, and the check is clean (no errors; the
  existing warnings are unchanged).
- [ ] **Step 6: Browser check.** Build, then `preview_start districts-preview`, using one tab.
  - Open `http://localhost:4012/visionforge/demos/districts/?debug`. Run `__advance(30)`, then `__info()`.
    Expected: `drawCalls` ≤ 6 and `running` true. Take a screenshot: the tower is centred and not blocked, and the
    night windows are lit.
  - Open `?place=klcc&debug`: the KLCC title and "built from 25 map parts".
  - Open `?3d=off`: the fallback picture, caption and buttons, and no panel. (The poster arrives in Task 6. Until
    then a broken image there is expected.)
  - In the page, run `(await import('./place.js')).loadPlace(fetch, { slug: 'nope', title: 'Nowhere' }).catch((e) => e.message)`.
    Expected: "Couldn't load Nowhere". Then check that `read_console_messages` shows no errors on the normal load.
- [ ] **Step 7: Commit** `demos/districts/index.html demos/districts/scene.js demos/districts/start.js
  scripts/lib/districts-page.test.mjs site.config.mjs`: "District demo page: five places at night, free sample offer".

---

### Task 6: The poster and the strip on the 3D-4D page

**Files:**
- Create: `demos/districts/poster.webp` (640 × 400, ≤ 60 KB)
- Modify: `3d-4d.html` (a new strip right after the three package cards in the "Three ways to put the real world
  in 3D" section)
- Modify: `scripts/lib/3d-4d.test.mjs:96-105`, and add one test

**Interfaces:**
- Consumes: the page from Task 5 (`?debug`, `__advance`, `preserveDrawingBuffer`).

- [ ] **Step 1: Write the failing tests** in `scripts/lib/3d-4d.test.mjs`.
  - Change the mailto test. Every mailto whose subject is not `Enquiry: Free 3D street sample` keeps today's
    assertions. Exactly one mailto has that subject, and its body equals the free-sample body from the Global
    Constraints.
  - Add:

```js
test('the districts strip: poster, link, honest line, and no 3D loaded here', () => {
  const strip = root.querySelector('[data-districts]');
  const img = strip.querySelector('img');
  assert.equal(img.getAttribute('src'), 'demos/districts/poster.webp');
  assert.equal(img.getAttribute('width'), '640');
  assert.equal(img.getAttribute('height'), '400');
  assert.equal(img.getAttribute('loading'), 'lazy');
  assert.ok(img.getAttribute('alt').includes('Merdeka 118'));
  const link = strip.querySelector('a[href="demos/districts/"]');
  assert.equal(link.text.trim(), 'See it in 3D →');
  assert.equal(link.getAttribute('target'), '_blank');
  assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
  assert.ok(strip.querySelector('a[href*="Free%203D%20street%20sample"]').text.includes('Get your street free'));
  assert.ok(strip.text.includes('See a real district in 3D'));
  assert.ok(strip.text.includes('Heights are partly guessed.'));
  for (const s of root.querySelectorAll('script')) assert.doesNotMatch((s.getAttribute('src') ?? '') + s.text, /districts/);
});
```

- [ ] **Step 2: Run** `nice -n 15 node --test scripts/lib/3d-4d.test.mjs`. Expected: the new test FAILS (no strip);
  the changed mailto test passes.
- [ ] **Step 3: Make the poster.**
  1. Write a small save server in the scratchpad (`node:http` on port 4013). It accepts a POST body (a JPEG data URL)
     and writes it to `<scratchpad>/merdeka-night.jpg`.
  2. In the pane, open `…/demos/districts/?debug`, run `__advance(30)`, then
     `fetch('http://localhost:4013', { method: 'POST', mode: 'no-cors', body: document.querySelector('#c').toDataURL('image/jpeg', 0.92) })`.
  3. Crop the centre to 16:10 and scale it to 640×400 with ffmpeg, then run `cwebp -q 80` into
     `demos/districts/poster.webp`. Expected: ≤ 60 KB.
  4. Look at it (Read the file). The tower must be clear and the windows lit. Stop the save server.
- [ ] **Step 4: Write the strip** with Viewfinder components (`viewfinder` image frame, `headline`, `btn btn-primary`,
  `btn btn-ghost`), matching the surface of the section it sits in. Mark it with `data-districts`.
  - The heading is "See a real district in 3D".
  - The line is "Real places from open map data, drawn in 3D at night. Heights are partly guessed."
  - The alt text describes the Merdeka 118 night view.
  - Never use ember for text on paper.
- [ ] **Step 5: Run the 3D-4D test** (expected: PASS), then `nice -n 15 npm test` (expected: all green, with a clean
  check). Look at the strip in the pane at 1280 px and at the mobile preset.
- [ ] **Step 6: Commit** `demos/districts/poster.webp 3d-4d.html scripts/lib/3d-4d.test.mjs`: "3D-4D page: a strip
  linking the districts demo and the free sample".

---

### Task 7: The privacy page

**Files:**
- Modify: `privacy.html`
  - the English list "Who else sees your data" (after the jsDelivr item, about line 80)
  - the Bahasa Malaysia list "Siapa lagi yang melihat data anda" (about line 129)
  - both "Last updated" dates
- Modify: `scripts/lib/privacy.test.mjs`

- [ ] **Step 1: Change the test.** Add `'OpenStreetMap'`, `'Nominatim'`, `'Anthropic'` and
  `'free 3D street sample'` to the English words, and `'sampel jalan 3D percuma'` and `'Anthropic'` to the BM words.
  Replace `'7 December 2026'` with the date of this commit, written the same way (for example `'9 December 2026'`).
- [ ] **Step 2: Run** `nice -n 15 node --test scripts/lib/privacy.test.mjs`. Expected: FAIL on the new words.
- [ ] **Step 3: Add the items** (exact copy):
  - EN: `<li><strong>OpenStreetMap.</strong> If you ask for a free 3D street sample, we look up the place you send on OpenStreetMap's public servers (Nominatim and Overpass). They see the place, not your name or email.</li>`
  - EN: `<li><strong>Anthropic (Claude).</strong> The link we send with your free 3D street sample is hosted by Anthropic, outside this site. It holds the place you sent and its 3D view.</li>`
  - BM: `<li><strong>OpenStreetMap.</strong> Jika anda meminta sampel jalan 3D percuma, kami mencari tempat yang anda hantar pada pelayan awam OpenStreetMap (Nominatim dan Overpass). Mereka melihat tempat itu, bukan nama atau e-mel anda.</li>`
  - BM: `<li><strong>Anthropic (Claude).</strong> Pautan yang kami hantar bersama sampel jalan 3D percuma anda dihoskan oleh Anthropic, di luar laman ini. Ia mengandungi tempat yang anda hantar dan paparan 3Dnya.</li>`

  Update both "Last updated" dates. Write the BM one the way the page already writes it.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit** `privacy.html scripts/lib/privacy.test.mjs`: "Privacy: map lookups and hosting for free 3D
  samples".

---

### Task 8: Whole check and the private sample how-to

**Files:**
- Create, outside the repo and never committed: `/Users/yuan/visionforge-private/districts-samples.md`

- [ ] **Step 1: Run** `nice -n 15 npm test > <workspace>/final-test.log 2>&1; tail -30 <workspace>/final-test.log`.
  Expected: every unit test passes, the build is written, and the check shows no errors.
- [ ] **Step 2: Browser check** in the pane, one tab, with `districts-preview`:
  - **Desktop 1280 px:** each of the five places opens and the landmark is in frame. The guessed-heights toggle shows
    orange at night. Replay restarts the rise. The credit is visible and not covered.
  - **Mobile preset:** `__info().pixelRatio` is ≤ 1.5. Drag works (a pinch can't be done from the pane; note that as
    not checked). The panel stacks above the credit.
  - **`?motion=reduce`:** it opens on the night view at once and doesn't orbit.
  - Reset the size to desktop afterwards.
- [ ] **Step 3: Write the sample how-to** in `/Users/yuan/visionforge-private/districts-samples.md`:
  1. `nice -n 15 node scripts/districts/fetch.mjs "<place from the email>" 750 <slug> --cache ~/visionforge-private/samples/<slug>/cache`
  2. `nice -n 15 node scripts/districts/build-data.mjs <slug> --radius 750 --lm-radius 120 --cache ~/visionforge-private/samples/<slug>/cache --out ~/visionforge-private/samples/<slug>/site/data`
  3. Copy `demos/districts/{index.html,rules.js,place.js,scene.js,start.js,poster.webp}` into `site/`, and write a
     one-place `places.json` (a neutral title and landmark label).
  4. Check it in the pane.
  5. Copy `site/` to the scratchpad and publish it as a private artifact with `publish_files`.
  6. Yuan shares the link and sends the email. Claude never sends.
- [ ] **Step 4: Report** to Yuan: what is on the branch, anything not checked (pinch), and ask "go live?". Don't push.
