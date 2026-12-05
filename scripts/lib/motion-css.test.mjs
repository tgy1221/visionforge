// Content must never be stuck invisible: the "hidden until revealed" states may
// only apply when JavaScript is running (.js on <html>) and the visitor has not
// asked for reduced motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { splitNoPreference } from './css-motion.mjs';

const css = readFileSync(new URL('../../src/tailwind.css', import.meta.url), 'utf8');
const { noPref, outside } = splitNoPreference(css);

test('hidden reveal state exists only inside no-preference and under .js', () => {
  assert.match(noPref, /\.js \[data-reveal\]:not\(\.is-in\)\s*\{[^}]*opacity:\s*0/);
  assert.doesNotMatch(outside, /\[data-reveal\][^{]*\{[^}]*opacity:\s*0/);
});

test('unlit statement words are dimmed only inside no-preference and under .js', () => {
  assert.match(noPref, /\.js \[data-statement\] span:not\(\.is-lit\)\s*\{[^}]*color:/);
  assert.doesNotMatch(outside, /\[data-statement\] span[^{]*\{[^}]*color:/);
});
