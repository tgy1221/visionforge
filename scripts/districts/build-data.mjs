// Cached OpenStreetMap answers for one place -> demos/districts/data/<slug>.json (or --out <dir>/<slug>.json).
// Usage: nice -n 15 node scripts/districts/build-data.mjs <slug> [--radius n] [--lm-radius n] [--cache <dir>] [--out <dir>]
// A place listed in demos/districts/places.json takes its radii from there; any other slug needs both flags.
// The file holds numbers and outlines only (see DATA_KEYS): labels live in places.json, written by hand.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildPlace } from '../lib/districts.mjs';

const MAX_BYTES = 300 * 1024;
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { radius: { type: 'string' }, 'lm-radius': { type: 'string' }, cache: { type: 'string' }, out: { type: 'string' } },
});
const [slug] = positionals;
if (!slug || !/^[a-z0-9-]+$/.test(slug)) fail('usage: node scripts/districts/build-data.mjs <slug> [--radius n] [--lm-radius n] [--cache <dir>] [--out <dir>]');

const { places } = JSON.parse(await readFile(new URL('../../demos/districts/places.json', import.meta.url), 'utf8'));
const listed = places.find((p) => p.slug === slug);
const radius = Number(values.radius ?? listed?.radius);
const lmRadius = Number(values['lm-radius'] ?? listed?.lmRadius);
if (!(radius > 0) || !(lmRadius > 0)) fail(`${slug} is not in places.json: pass --radius and --lm-radius`);
// A place not on the demo's list is a free sample: it is written outside the public repo, never by default.
if (!listed && !values.out) fail(`${slug} is not in places.json: pass --out <dir> outside the repo`);

const cache = values.cache ? resolve(values.cache) : fileURLToPath(new URL('../../.cache/districts/', import.meta.url));
const out = values.out ? resolve(values.out) : fileURLToPath(new URL('../../demos/districts/data/', import.meta.url));
const point = JSON.parse(await readFile(join(cache, `${slug}-point.json`), 'utf8'));
const { elements } = JSON.parse(await readFile(join(cache, `${slug}-r${radius}.json`), 'utf8'));

const data = buildPlace({ point, elements, radius, lmRadius });
const text = JSON.stringify(data);
const size = Buffer.byteLength(text);
if (size > MAX_BYTES) fail(`${slug}: ${Math.round(size / 1024)} KB is over the ${MAX_BYTES / 1024} KB limit`);
await mkdir(out, { recursive: true });
await writeFile(join(out, `${slug}.json`), text);
console.log(JSON.stringify({ slug, ...data.counts, landmark: { parts: data.landmark?.parts, h: data.landmark?.h }, kb: Math.round(size / 1024) }));
