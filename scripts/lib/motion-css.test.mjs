// Content must never be stuck invisible: the "hidden until revealed" states may
// only apply when JavaScript is running (.js on <html>) and the visitor has not
// asked for reduced motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../src/tailwind.css', import.meta.url), 'utf8');

// Split the stylesheet into the bodies of every no-preference media block and the rest.
function splitNoPreference(text) {
  const opener = /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{/g;
  let inside = '';
  let outside = '';
  let last = 0;
  for (let m; (m = opener.exec(text)); ) {
    let depth = 1;
    let i = opener.lastIndex;
    for (; i < text.length && depth; i++) depth += text[i] === '{' ? 1 : text[i] === '}' ? -1 : 0;
    outside += text.slice(last, m.index);
    inside += text.slice(opener.lastIndex, i - 1);
    last = opener.lastIndex = i;
  }
  return { noPref: inside, outside: outside + text.slice(last) };
}
const { noPref, outside } = splitNoPreference(css);

test('hidden reveal state exists only inside no-preference and under .js', () => {
  assert.match(noPref, /\.js \[data-reveal\]:not\(\.is-in\)\s*\{[^}]*opacity:\s*0/);
  assert.doesNotMatch(outside, /\[data-reveal\][^{]*\{[^}]*opacity:\s*0/);
});

test('unlit statement words are dimmed only inside no-preference and under .js', () => {
  assert.match(noPref, /\.js \[data-statement\] span:not\(\.is-lit\)\s*\{[^}]*color:/);
  assert.doesNotMatch(outside, /\[data-statement\] span[^{]*\{[^}]*color:/);
});
