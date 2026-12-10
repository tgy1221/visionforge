import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allowedTags, tagProblems, CUSTOM_TAG } from './package-tags.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const allowed = allowedTags(read);

test('allowedTags has the price-list names, 3D menu and the custom tag', () => {
  for (const n of ['Corporate Landing Page', 'Business Website', 'AI Chatbot Widget', 'E-commerce Site', 'Mobile App MVP', '3D menu', CUSTOM_TAG]) {
    assert.ok(allowed.has(n), n);
  }
});

test('tagProblems flags bad tags and passes a good one', () => {
  assert.equal(tagProblems('<section><p class="pkg">Package: Business Website</p></section>', allowed).length, 0);
  assert.ok(tagProblems('<p class="pkg">Package: Gold Plan</p>', allowed).length);
  assert.ok(tagProblems('<p class="pkg">Package: Business Website RM 3,000</p>', allowed).length);
  assert.ok(tagProblems('<p class="pkg">Package: <a href="#">Business Website</a></p>', allowed).length);
});
