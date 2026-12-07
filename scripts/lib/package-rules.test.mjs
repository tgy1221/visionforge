import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packageSubsetProblems } from './package-rules.mjs';
import { tierOnePackages } from './contact-rules.mjs';

const card = (name, price) => `<article data-tier1><p class="headline">${price}</p><h3>${name}</h3></article>`;
const source = { file: 'small-business.html', html: card('A', 'RM 1') + card('B', 'RM 2') };

test('a card the source lacks gives one problem naming page and card', () => {
  const out = packageSubsetProblems([source, { file: 'x.html', html: card('C', 'RM 3') }], 'small-business.html', tierOnePackages);
  assert.equal(out.length, 1);
  assert.match(out[0], /x\.html/);
  assert.match(out[0], /"C"/);
});

test('same name, different price gives one problem', () => {
  const out = packageSubsetProblems([source, { file: 'x.html', html: card('A', 'RM 9') }], 'small-business.html', tierOnePackages);
  assert.equal(out.length, 1);
  assert.match(out[0], /x\.html/);
  assert.match(out[0], /RM 9/);
});

test('a subset with equal prices is fine, and pages without cards are ignored', () => {
  const out = packageSubsetProblems(
    [source, { file: 'x.html', html: card('B', 'RM 2') }, { file: 'y.html', html: '<p>none</p>' }],
    'small-business.html', tierOnePackages);
  assert.deepEqual(out, []);
});

test('a source with no cards gives one problem', () => {
  const out = packageSubsetProblems([{ file: 'small-business.html', html: '<p>none</p>' }], 'small-business.html', tierOnePackages);
  assert.equal(out.length, 1);
  assert.match(out[0], /small-business\.html/);
});
