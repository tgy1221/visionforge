// Map data rules for the districts demo (demos/districts/): OpenStreetMap answers -> one compact place file.
// Pure functions; scripts/districts/build-data.mjs is the thin wrapper that reads the cache and writes the file.
// Map data © OpenStreetMap contributors (ODbL). Proven on five places in a private trial (8 Dec 2026).

export const CREDIT = 'Map data © OpenStreetMap contributors';
// A place file holds these keys and nothing else: no search query, title, label, map names, lat or lon.
export const DATA_KEYS = ['radius', 'counts', 'landmark', 'buildings', 'roads', 'parks', 'water', 'credit'];

const LEVEL = 3.4; // metres per storey
const DEFAULT_H = 10; // a building with no height or levels on the map
const HOUSE_H = 6.8; // a house or detached house with no height on the map
const JOIN_TOL = 0.05; // metres: ring ends closer than this are the same point
// Road widths in metres by OSM highway class; `_link` roads not listed are 6 m, anything else 5 m.
const WIDTH = { motorway: 14, trunk: 13, primary: 11, secondary: 9, tertiary: 7.5, unclassified: 6, residential: 6, living_street: 4.5, service: 4, pedestrian: 5 };

const round1 = (v) => +v.toFixed(1);

/** "120", "120 m", "394 ft", "12'" -> metres; anything else -> null. */
export function parseLength(v) {
  if (v == null) return null;
  const m = String(v).trim().match(/^(-?\d+(?:\.\d+)?)\s*(m|ft|')?$/i);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] && /ft|'/i.test(m[2]) ? n * 0.3048 : n;
}

/** The height tag, else levels × 3.4 m (plus roof levels), else a guess: 6.8 m for a house, 10 m otherwise. */
export function heightOf(tags) {
  const h = parseLength(tags.height), lv = parseLength(tags['building:levels']);
  if (h != null && h > 0) return { h, guessed: false };
  if (lv != null && lv > 0) return { h: (lv + (parseLength(tags['roof:levels']) ?? 0)) * LEVEL, guessed: false };
  return { h: tags.building === 'house' || tags.building === 'detached' ? HOUSE_H : DEFAULT_H, guessed: true };
}

const minHeightOf = (tags) => parseLength(tags.min_height) ?? (parseLength(tags['building:min_level']) ?? 0) * LEVEL;

/** Signed area of a ring of [x, z] points (positive one way round, negative the other). */
export function ringArea(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const [x0, z0] = r[i], [x1, z1] = r[(i + 1) % r.length];
    a += x0 * z1 - x1 * z0;
  }
  return a / 2;
}

/** Outer rings come out with positive area, inner rings with negative, so the viewer can triangulate them. */
export function orient(r, outer) {
  const a = ringArea(r);
  return (outer ? a < 0 : a > 0) ? r.slice().reverse() : r;
}

/** Local metres around (lat0, lon0): x east, z south, rounded to 0.1 m. */
export function localProjector(lat0, lon0) {
  const kx = Math.cos((lat0 * Math.PI) / 180) * 111320, kz = 110540;
  return (g) => [round1((g.lon - lon0) * kx), round1(-(g.lat - lat0) * kz)];
}

const open = (pts) => (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1] ? pts.slice(0, -1) : pts);
const centroid = (r) => r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length], [0, 0]);
const inside = ([x, z], r) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const same = (a, b) => Math.abs(a[0] - b[0]) < JOIN_TOL && Math.abs(a[1] - b[1]) < JOIN_TOL;

// Join a relation's member ways into closed rings (one ring can be split over several ways).
function joinRings(members, role, xy) {
  const segs = members.filter((m) => m.type === 'way' && (m.role || 'outer') === role && m.geometry).map((m) => m.geometry.map(xy));
  const out = [];
  while (segs.length) {
    let ring = segs.shift();
    for (let grew = true; grew && segs.length;) {
      grew = false;
      const end = ring.at(-1);
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (same(s[0], end)) ring = ring.concat(s.slice(1));
        else if (same(s.at(-1), end)) ring = ring.concat(s.slice().reverse().slice(1));
        else continue;
        segs.splice(i, 1);
        grew = true;
        break;
      }
    }
    const r = open(ring);
    if (r.length >= 3) out.push(r);
  }
  return out;
}

// Every element as polygons [{ outer, inners }]: a way is one closed ring; a relation is its outers with their inners.
function polygonsOf(el, xy) {
  if (el.type === 'way' && el.geometry) {
    const r = open(el.geometry.map(xy));
    return r.length >= 3 ? [{ outer: r, inners: [] }] : [];
  }
  if (el.type === 'relation' && el.members) {
    const inners = joinRings(el.members, 'inner', xy);
    return joinRings(el.members, 'outer', xy).map((outer) => ({ outer, inners: inners.filter((i) => inside(i[0], outer)) }));
  }
  return [];
}

const flatRing = (r) => r.flat();
const pairs = (f) => {
  const r = [];
  for (let i = 0; i < f.length; i += 2) r.push([f[i], f[i + 1]]);
  return r;
};

/**
 * OpenStreetMap answers for one place -> the place file the viewer draws.
 * point: { lat, lon, osm } (osm = "way/123" or "relation/456" of the searched landmark, if it is a building);
 * elements: Overpass `out body geom` elements; radius: metres kept around the point;
 * lmRadius: when no building matches point.osm, the landmark is the tallest mapped building within this distance.
 */
export function buildPlace({ point, elements, radius, lmRadius = 120 }) {
  const R = radius;
  const xy = localProjector(point.lat, point.lon);

  const parts = [], outlines = [], roads = [], parks = [], water = [];
  for (const el of elements) {
    const t = el.tags ?? {};
    if (t['building:part'] && t['building:part'] !== 'no') parts.push(el);
    else if (t.building && t.building !== 'no') outlines.push(el);
    else if (t.highway && el.geometry) roads.push(el);
    else if (t.leisure) parks.push(el);
    else if (t.natural === 'water' || t.waterway) water.push(el);
  }

  const partPolys = parts.flatMap((el) => polygonsOf(el, xy).map((p) => ({ el, ...p, c: centroid(p.outer) })));
  const buildings = [];
  let guessed = 0, mapped = 0, outlineCount = 0, landmark = null;
  const add = (el, poly, isLandmark) => {
    const t = el.tags ?? {};
    const { h, guessed: g } = heightOf(t);
    const m = Math.min(minHeightOf(t), h - 0.5);
    if (g) guessed++;
    else mapped++;
    buildings.push({
      o: flatRing(orient(poly.outer, true)),
      i: poly.inners.map((r) => flatRing(orient(r, false))),
      h: round1(h),
      m: round1(Math.max(0, m)),
      g: g ? 1 : 0,
      l: isLandmark ? 1 : 0,
    });
    return h;
  };

  // Simple 3D buildings: an outline with parts inside it is drawn by its parts only.
  const landmarkParts = new Set();
  for (const el of outlines) {
    for (const poly of polygonsOf(el, xy)) {
      const c = centroid(poly.outer);
      if (Math.hypot(c[0], c[1]) > R) continue;
      const isLandmark = `${el.type}/${el.id}` === point.osm;
      const inner = partPolys.filter((p) => inside(p.c, poly.outer));
      if (isLandmark) {
        inner.forEach((p) => landmarkParts.add(p));
        const hh = heightOf(el.tags ?? {});
        landmark = { parts: inner.length, h: 0, mappedH: hh.guessed ? null : hh.h };
      }
      if (inner.length) continue;
      outlineCount++;
      const h = add(el, poly, isLandmark);
      if (isLandmark) landmark.h = h;
    }
  }
  for (const p of partPolys) {
    if (Math.hypot(p.c[0], p.c[1]) > R) continue;
    const isLandmark = landmarkParts.has(p);
    const h = add(p.el, p, isLandmark);
    if (isLandmark && landmark && h >= landmark.h) {
      landmark.h = h;
      landmark.top = p.c.map(round1);
    }
  }
  // The outline's mapped height can be taller than its parts (a spire that is not a part): drawn as a thin needle.
  if (landmark?.top && landmark.mappedH > landmark.h + 1) landmark.spire = { from: landmark.h, to: round1(landmark.mappedH), at: landmark.top };
  // No building matched (the point may be a node): the tallest mapped building near the point.
  if (!landmark) {
    const near = buildings.filter((b) => !b.g && Math.hypot(b.o[0], b.o[1]) < lmRadius).sort((a, b) => b.h - a.h)[0];
    if (near) {
      near.l = 1;
      landmark = { parts: 1, h: near.h, at: centroid(pairs(near.o)).map(round1) };
    }
  }

  const roadList = [];
  for (const el of roads) {
    const pts = el.geometry.map(xy).filter((p) => Math.hypot(p[0], p[1]) < R * 1.1);
    if (pts.length < 2) continue;
    const cls = el.tags.highway.replace('_link', '');
    roadList.push({ p: flatRing(pts), w: WIDTH[cls] ?? (el.tags.highway.endsWith('_link') ? 6 : 5) });
  }
  const areas = (list) => list
    .flatMap((el) => polygonsOf(el, xy))
    .filter((p) => Math.hypot(...centroid(p.outer)) < R * 1.2)
    .map((p) => ({ o: flatRing(orient(p.outer, true)), i: p.inners.map((r) => flatRing(orient(r, false))) }));
  const parkList = areas(parks);
  const waterList = areas(water.filter((e) => e.tags.natural === 'water'));

  return {
    radius: R,
    counts: {
      buildings: buildings.length, outlines: outlineCount, parts: buildings.length - outlineCount, mapped, guessed,
      roads: roadList.length, parks: parkList.length, water: waterList.length,
    },
    landmark,
    buildings,
    roads: roadList,
    parks: parkList,
    water: waterList,
    credit: CREDIT,
  };
}
