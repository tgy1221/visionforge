// build-data.mjs can write a place outside the repo (how free samples are made), from a cache outside the repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATA_KEYS } from './districts.mjs';

const script = fileURLToPath(new URL('../districts/build-data.mjs', import.meta.url));
const repoData = new URL('../../demos/districts/data/fixture.json', import.meta.url);
const LAT0 = 3.14, LON0 = 101.7;
const ll = ([x, z]) => ({ lat: LAT0 - z / 110540, lon: LON0 + x / (Math.cos((LAT0 * Math.PI) / 180) * 111320) });
const sq = (id, cx, cz, h, tags) => {
  const c = [[cx - h, cz - h], [cx + h, cz - h], [cx + h, cz + h], [cx - h, cz + h]];
  return { type: 'way', id, tags, geometry: [...c, c[0]].map(ll) };
};

test('build-data writes to --out from --cache, and leaves the repo data alone', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'districts-cli-'));
  try {
    mkdirSync(join(tmp, 'cache'));
    writeFileSync(join(tmp, 'cache', 'fixture-point.json'), JSON.stringify({ lat: LAT0, lon: LON0, osm: 'node/1' }));
    const elements = [sq(1, 0, 0, 10, { building: 'yes', height: '40' }), sq(2, 60, 0, 8, { building: 'yes' }), sq(3, 0, 80, 8, { building: 'yes', 'building:levels': '5' })];
    writeFileSync(join(tmp, 'cache', 'fixture-r750.json'), JSON.stringify({ elements }));
    const r = spawnSync(process.execPath, [script, 'fixture', '--radius', '750', '--lm-radius', '120', '--cache', join(tmp, 'cache'), '--out', join(tmp, 'out')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const out = join(tmp, 'out', 'fixture.json');
    assert.ok(existsSync(out));
    const d = JSON.parse(readFileSync(out, 'utf8'));
    assert.deepEqual(Object.keys(d).sort(), [...DATA_KEYS].sort());
    assert.equal(d.counts.buildings, 3);
    assert.equal(d.landmark.h, 40);
    assert.ok(!existsSync(repoData), 'nothing written under demos/districts/data/');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('build-data refuses an unlisted place without its radii', () => {
  const r = spawnSync(process.execPath, [script, 'not-a-listed-place'], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /--radius/);
});

test('build-data refuses an unlisted place without --out, so a free sample never lands in the public data folder', () => {
  const r = spawnSync(process.execPath, [script, 'not-a-listed-place', '--radius', '750', '--lm-radius', '120'], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /--out/);
});
