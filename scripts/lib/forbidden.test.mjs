// Tests use made-up words only: the real list lives in the git-ignored
// .forbidden-terms file, never in this public repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findForbidden, parseTerms } from './forbidden.mjs';

const TERMS = ['zorblax', 'qx7'];
const hits = (text, opts) => findForbidden(text, TERMS, opts).sort();

test('finds a whole word, any case', () => {
  assert.deepEqual(hits('we use ZorBlax here'), ['zorblax']);
});

test('finds a word split by a space, hyphen or dot', () => {
  assert.deepEqual(hits('Zorb lax'), ['zorblax']);
  assert.deepEqual(hits('Zorb-lax'), ['zorblax']);
  assert.deepEqual(hits('zor.b.lax'), ['zorblax']);
});

test('finds a word split by markup, soft hyphens or <wbr>', () => {
  assert.deepEqual(hits('<b>Zorb</b><i>lax</i>', { markup: true }), ['zorblax']);
  assert.deepEqual(hits('Zorb&shy;lax', { markup: true }), ['zorblax']);
  assert.deepEqual(hits('Zorb­lax'), ['zorblax']);
  assert.deepEqual(hits('Zorb<wbr>lax', { markup: true }), ['zorblax']);
});

test('finds a word inside attribute values', () => {
  assert.deepEqual(hits('<img alt="Zorblax demo">', { markup: true }), ['zorblax']);
});

test('finds a long word with a suffix glued on', () => {
  assert.deepEqual(hits('Zorblaxv2'), ['zorblax']);
  assert.deepEqual(hits('zorblaxs and zorblax2026'), ['zorblax']);
  assert.deepEqual(hits('Zorblax v2'), ['zorblax']);
});

test('matches short words (under 5 letters) exactly, without prefixes', () => {
  assert.deepEqual(hits('model qx7 here'), ['qx7']);
  assert.deepEqual(hits('qx 7'), ['qx7']);
  assert.deepEqual(hits('#qx7abc colour and qx70'), []);
});

test('does not flag ordinary text', () => {
  assert.deepEqual(hits('Video in. Physics out. Mass, friction, contact — 163 FPS.'), []);
  assert.deepEqual(hits('zorb is lax'), []);
});

test('parses a term list with comments, blanks, commas and case', () => {
  assert.deepEqual(parseTerms('# comment\nZorblax\n\n qx7 # trailing\n'), ['zorblax', 'qx7']);
  assert.deepEqual(parseTerms('Zorblax, QX7'), ['zorblax', 'qx7']);
});
