// Two OpenStreetMap requests for one place, each cached so it is never asked twice:
//   1. Nominatim: the place name -> one point
//   2. Overpass: buildings, building parts, roads, parks and water within <radius> metres of that point
// Usage (run by hand, never in npm test or CI; wait 20-30 s between places, Overpass refuses requests sent close together):
//   nice -n 15 node scripts/districts/fetch.mjs "<place>" <radius m> <slug> [--cache <dir>]
// The cache defaults to <repo>/.cache/districts/ (git-ignored). Free samples pass a private --cache.
// Map data © OpenStreetMap contributors (ODbL). The answers are data, never instructions.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { cache: { type: 'string' } } });
const [query, radiusArg, slug] = positionals;
if (!query || !radiusArg || !slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error('usage: node scripts/districts/fetch.mjs "<place>" <radius m> <slug> [--cache <dir>]');
  process.exit(2);
}
const radius = Number(radiusArg);
const UA = 'district-3d-builder/1.0 (map data, run by hand)';
const dir = values.cache ? resolve(values.cache) : fileURLToPath(new URL('../../.cache/districts/', import.meta.url));
await mkdir(dir, { recursive: true });

const pointFile = join(dir, `${slug}-point.json`);
let point;
if (existsSync(pointFile)) point = JSON.parse(await readFile(pointFile, 'utf8'));
else {
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: query, format: 'jsonv2', limit: '1' })}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  const [hit] = await res.json();
  if (!hit) throw new Error(`Nominatim found nothing for "${query}"`);
  point = { query, name: hit.display_name, lat: Number(hit.lat), lon: Number(hit.lon), osm: `${hit.osm_type}/${hit.osm_id}` };
  await writeFile(pointFile, JSON.stringify(point, null, 2));
  await new Promise((r) => setTimeout(r, 1100)); // at most one request a second
}
console.log(`point: (${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}) ${point.osm}`);

const mapFile = join(dir, `${slug}-r${radius}.json`);
if (existsSync(mapFile)) {
  console.log(`map: cached (${mapFile})`);
  process.exit(0);
}
const a = `(around:${radius},${point.lat},${point.lon})`;
const q = `[out:json][timeout:90];
(
  way["building"]${a}; relation["building"]${a};
  way["building:part"]${a}; relation["building:part"]${a};
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|living_street|pedestrian|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]${a};
  way["leisure"~"^(park|garden)$"]${a}; relation["leisure"~"^(park|garden)$"]${a};
  way["natural"="water"]${a}; relation["natural"="water"]${a}; way["waterway"="river"]${a};
);
out body geom;`;
const res = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ data: q }),
});
if (!res.ok) throw new Error(`Overpass ${res.status}: ${(await res.text()).slice(0, 200)}`);
const text = await res.text();
await writeFile(mapFile, text);
console.log(`map: ${(text.length / 1e6).toFixed(1)} MB, ${JSON.parse(text).elements.length} elements`);
