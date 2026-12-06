// small-business.html: heading order, distinguishable link names, and standard mailto line breaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';

const page = readFileSync(new URL('../../small-business.html', import.meta.url), 'utf8');
const root = parse(page);
const text = (el) => el.text.replace(/\s+/g, ' ').trim();

test('no heading level jumps by more than one going down', () => {
  let prev = 0;
  for (const h of root.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
    const level = Number(h.tagName[1]);
    assert.ok(level <= prev + 1, `"${text(h)}" is h${level} after h${prev}`);
    prev = level;
  }
});

test('no two links with different destinations share an accessible name', () => {
  const byName = new Map();
  for (const a of root.querySelectorAll('a[href]')) {
    const name = (a.getAttribute('aria-label') ?? text(a)).trim();
    const href = a.getAttribute('href');
    if (!byName.has(name)) byName.set(name, new Set());
    byName.get(name).add(href);
  }
  for (const [name, hrefs] of byName) assert.equal(hrefs.size, 1, `"${name}" names ${hrefs.size} different links`);
});

test('aria-labels start with the visible link text', () => {
  for (const a of root.querySelectorAll('a[aria-label]')) {
    const label = a.getAttribute('aria-label');
    const visible = text(a).replace(/\s*[→↗]\s*$/, '');
    assert.ok(label.startsWith(visible), `"${label}" does not start with "${visible}"`);
  }
});

test('every mailto body uses %0D%0A line breaks, never a bare %0A', () => {
  const mails = root.querySelectorAll('a[href^="mailto:"]');
  assert.ok(mails.length >= 6, `only ${mails.length} mailto links`);
  for (const a of mails) {
    const body = a.getAttribute('href').split(/[?&]body=/)[1] ?? '';
    assert.ok(body.includes('%0D%0A'), `no %0D%0A in ${a.getAttribute('href').slice(0, 60)}`);
    assert.ok(!/(?<!%0D)%0A/i.test(body), `bare %0A in ${a.getAttribute('href').slice(0, 60)}`);
  }
});
