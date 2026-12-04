// The Kopi Contoh app's web export (demos/app/expo/) must match its source and be safe to publish.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse } from 'node-html-parser';
import { site } from '../../site.config.mjs';
import { sourceHash } from './app-source-hash.mjs';

const read = (f) => readFileSync(f, 'utf8');
const walk = (dir) => readdirSync(dir, { recursive: true })
  .map((f) => f.split('\\').join('/'))
  .filter((f) => statSync(join(dir, f)).isFile());

test('the web export is up to date with the app source', () => {
  const html = read('demos/app/expo/index.html');
  assert.equal(parse(html).querySelector('meta[name="source-hash"]')?.getAttribute('content'), sourceHash('apps/kopi-app'));
});

test('the export is a noindex page that says it is a demo app for a made-up business', () => {
  const html = read('demos/app/expo/index.html');
  assert.match(html, /<meta name="robots" content="noindex"/);
  assert.ok(site.unlisted.includes('demos/app/expo/index.html'));
  const labels = site.labelled['demos/app/expo/index.html'];
  assert.deepEqual(labels, ['made-up business', 'demo app']);
  for (const label of labels) assert.ok(html.includes(label), label);
});

test('the export holds only files the site may publish', () => {
  for (const f of walk('demos/app/expo')) assert.doesNotMatch(f, /\.(json|mjs|md|map)$|(^|\/)\./, f);
});

test('git keeps every exported file (Expo writes icons under assets/node_modules/)', () => {
  const files = walk('demos/app/expo').map((f) => `demos/app/expo/${f}`);
  let ignored = '';
  try {
    ignored = execFileSync('git', ['check-ignore', '--stdin'], { input: files.join('\n'), encoding: 'utf8' });
  } catch (e) {
    if (e.status !== 1) throw e; // 1 = nothing ignored
  }
  assert.equal(ignored.trim(), '');
});

test('the export loads its scripts from its own folder on the site', () => {
  const html = read('demos/app/expo/index.html');
  const scripts = parse(html).querySelectorAll('script[src]').map((s) => s.getAttribute('src'));
  assert.ok(scripts.length > 0);
  for (const src of scripts) assert.match(src, /^\/visionforge\/demos\/app\/expo\//, src);
});

test('sourceHash changes when a source file changes, and ignores node_modules', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kopi-hash-'));
  try {
    for (const p of ['app', 'lib', 'public']) cpSync(join('apps/kopi-app', p), join(dir, p), { recursive: true });
    cpSync('apps/kopi-app/app.json', join(dir, 'app.json'));
    const before = sourceHash(dir);
    writeFileSync(join(dir, 'node_modules.txt'), 'not source');
    assert.equal(sourceHash(dir), before);
    writeFileSync(join(dir, 'app', 'index.js'), `${read(join(dir, 'app', 'index.js'))}\n`);
    assert.notEqual(sourceHash(dir), before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
