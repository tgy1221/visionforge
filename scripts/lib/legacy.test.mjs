import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findLegacy } from './legacy.mjs';

test('old font families are flagged', () => {
  assert.deepEqual(findLegacy('<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400">'), ['loads old font Archivo']);
  assert.ok(findLegacy("<style>body{font-family:'Newsreader'}</style>").some((f) => f.includes('Newsreader')));
});

test('words that merely contain a font name are not flagged', () => {
  assert.deepEqual(findLegacy('<title>FLAG-4D Interactive Demo</title><script>new IntersectionObserver(() => {})</script>'), []);
});

test('old colour classes are flagged, new ones are not', () => {
  assert.deepEqual(
    findLegacy('<div class="bg-ink-950 text-accent-400 hover:text-slate-300 bg-emerald-500/15 text-amber-400">'),
    [
      'old colour class bg-ink-950',
      'old colour class text-accent-400',
      'old colour class hover:text-slate-300',
      'old colour class bg-emerald-500/15',
      'old colour class text-amber-400',
    ],
  );
  assert.deepEqual(findLegacy('<div class="bg-ink bg-ink-2 text-bone border-line text-ember">'), []);
});

test('page <style> blocks are flagged', () => {
  assert.deepEqual(findLegacy('<head><style>p{}</style></head>'), ['has a <style> block']);
});

test('gradient text is flagged', () => {
  assert.deepEqual(findLegacy('<span style="background:linear-gradient(#000,#fff);background-clip:text">x</span>'), [
    'gradient text (background-clip: text)',
  ]);
});
