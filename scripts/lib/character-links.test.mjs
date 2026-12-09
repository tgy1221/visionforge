// The 3D character demo is reachable from the sales pages: the Brand character package's "3D model" line on the AI
// ads page, and a card in the demo gallery on the interactive 3D page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';

const page = (p) => parse(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'));

test('the Brand character package links its 3D model line to the demo, in a new tab', () => {
  const card = page('ai-ads.html').querySelectorAll('article[data-ads]').find((a) => a.querySelector('h4')?.text.trim() === 'Brand character');
  assert.ok(card, 'no Brand character card');
  const link = card.querySelector('a[href="demos/character/"]');
  assert.ok(link, 'the card has no link to demos/character/');
  assert.match(link.text, /A 3D model of the character/);
  assert.equal(link.getAttribute('target'), '_blank');
  assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
  assert.match(link.querySelector('.sr-only')?.text ?? '', /opens in a new tab/);
  assert.equal(card.querySelectorAll('li').length, 4, 'still four lines in the package');
});

test('the interactive 3D gallery has a card for the 3D mascot with its poster', () => {
  const items = page('interactive-3d.html').querySelectorAll('#demos li');
  assert.equal(items.length, 6);
  const item = items.find((li) => li.querySelector('a')?.getAttribute('href') === 'demos/character/');
  assert.ok(item, 'no card links to demos/character/');
  const img = item.querySelector('img');
  assert.equal(img.getAttribute('src'), 'demos/character/poster.webp');
  assert.ok(img.getAttribute('alt').length > 20);
  assert.match(item.text, /Meet a 3D mascot/);
  assert.match(item.querySelector('.mono-label').text, /Shows: a brand character in 3D/);
});
