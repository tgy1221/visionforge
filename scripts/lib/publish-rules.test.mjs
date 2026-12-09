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
