// Heroes fit a 320 px screen (280 px column between the 20 px gutters) and look the same from 375 px up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const COLUMN_AT_320 = 280;
const hasClass = (el, cls) => el.getAttribute('class').split(/\s+/).includes(cls);
// Tailwind's max-[Npx] is (max-width: Npx), which includes N: a small-screen size must stop at 374 px.
const SMALL = 'max-[374px]:';
const REACHES_375 = /max-\[(37[5-9]|3[89]\d|[4-9]\d\d)px\]/;

test('home: the hero headline fits a 320 px screen and is unchanged from 375 px', () => {
  const h1 = parse(read('index.html')).querySelector('h1');
  assert.ok(hasClass(h1, 'text-[clamp(2rem,5.2vw,4.5rem)]'), 'size from 375 px up must stay as it was');
  // Measured in the browser (2026-12-02): the widest line then, "RESEARCHERS.", was 10.28 em (329 px at 32 px).
  // The front-door h1 (2026-12-07), "AI and web tools for your business, set up and looked after.", wraps at
  // max-w-[17ch] (an estimated 10.5 em, about 270 px at 25.6 px); its widest word, "business,", is about 5 em.
  // Not yet re-measured in the browser, so the old 10.28 em bound stays.
  assert.doesNotMatch(h1.getAttribute('class'), REACHES_375, 'small size reaches 375 px');
  const m = h1.getAttribute('class').match(/(?:^|\s)max-\[374px\]:text-\[([\d.]+)vw\](?:\s|$)/);
  assert.ok(m, 'no smaller headline size below 375 px');
  const px = (Number(m[1]) / 100) * 320;
  assert.ok(px * 10.28 <= COLUMN_AT_320, `${px} px type makes a ${Math.round(px * 10.28)} px line`);
});

test('about: the hero stats fit their two columns on phones, and are unchanged from 485 px', () => {
  // Measured in the browser (2026-12-03): "ROBOTICS" is 6.84 em (175 px at 25.6 px) and overflowed every
  // width below about 470 px. A cell's text box is (100vw − 121px) / 2: 40 px of gutters, a 1 px line and
  // 40 px of cell padding per column. The size scales with the screen and is capped at the old 1.6rem.
  // The stats strip moved from the home page to about.html (front door, 2026-12-07).
  const stats = parse(read('about.html')).querySelectorAll('.hairline-grid.grid-cols-2.border-y-0 .headline');
  assert.equal(stats.length, 4);
  for (const p of stats) {
    const m = p.getAttribute('class').match(/(?:^|\s)text-\[length:min\(1\.6rem,calc\(\(100vw_-_121px\)\/([\d.]+)\)\)\](?:\s|$)/);
    assert.ok(m, `"${p.text}" needs the capped, screen-scaled size`);
    for (const vw of [320, 360, 375, 390, 414, 480, 639]) {
      const font = Math.min(25.6, (vw - 121) / Number(m[1]));
      assert.ok(6.84 * font <= (vw - 121) / 2, `"ROBOTICS" overflows at ${vw} px`);
    }
    assert.equal(Math.min(25.6, (485 - 121) / Number(m[1])), 25.6, 'smaller than before at 485 px');
  }
});

test('small-business: the hero column cannot grow, and its buttons fit a 320 px screen', () => {
  const root = parse(read('small-business.html'));
  const grid = root.querySelector('main section .wrap');
  assert.ok(hasClass(grid, 'grid-cols-1'), 'base column must be minmax(0, 1fr), not auto');
  // Buttons do not wrap, except the long one below 375 px, which may (Inter 600 at 16 px is about 0.58 em a
  // character, plus 42 px of padding and border; the old 11 px shrink was too small to read).
  for (const btn of grid.querySelectorAll('.btn')) {
    const label = btn.text.replace(/\s+/g, ' ').trim();
    assert.doesNotMatch(btn.getAttribute('class'), REACHES_375, 'small size reaches 375 px');
    if (hasClass(btn, `${SMALL}whitespace-normal`)) continue;
    const width = label.length * 0.58 * 16 + 42;
    assert.ok(width <= COLUMN_AT_320, `"${label}" is about ${Math.round(width)} px`);
  }
});
