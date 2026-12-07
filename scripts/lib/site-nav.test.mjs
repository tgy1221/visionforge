// Every page carries the same navigation; links to home sections that moved are gone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { parse } from 'node-html-parser';
import { BAR, BAR_XL, MENU_EXTRA, NAV_PAGES } from './site-nav.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const prefix = (p) => (p.startsWith('blog/') ? '../' : '');
const resolve = (page, href) => posix.normalize(posix.join(posix.dirname(page), href));
const mailtoOrAnchorFree = (a) => !a.classList.contains('btn');

test('the bar links are BAR then BAR_XL, on every page', () => {
  for (const p of NAV_PAGES) {
    const links = parse(read(p)).querySelectorAll('.bar-links a');
    const want = [...BAR, ...BAR_XL];
    assert.deepEqual(links.map((a) => [a.text.trim(), resolve(p, a.getAttribute('href'))]), want, p);
    for (const [, h] of BAR_XL) {
      const a = links.find((x) => resolve(p, x.getAttribute('href')) === h);
      assert.ok(a.classList.contains('bar-xl'), `${p}: ${h} needs bar-xl`);
    }
  }
});

test('the menu is BAR, MENU_EXTRA, then Blog, on every page', () => {
  for (const p of NAV_PAGES) {
    const links = parse(read(p)).querySelectorAll('#site-menu a').filter(mailtoOrAnchorFree);
    const want = [...BAR, ...MENU_EXTRA, ...BAR_XL];
    assert.deepEqual(links.map((a) => [a.text.trim(), resolve(p, a.getAttribute('href'))]), want, p);
  }
});

test('the link to the page itself has aria-current="page" in the bar and the menu', () => {
  for (const p of NAV_PAGES) {
    const root = parse(read(p));
    for (const sel of ['.bar-links', '#site-menu']) {
      for (const a of root.querySelectorAll(`${sel} a`).filter(mailtoOrAnchorFree)) {
        const self = resolve(p, a.getAttribute('href')) === p;
        assert.equal(a.getAttribute('aria-current'), self ? 'page' : undefined, `${p}: ${sel} ${a.text.trim()}`);
      }
    }
  }
});

test('bar label characters <= 48', () => {
  assert.ok(BAR.reduce((n, [t]) => n + t.length, 0) <= 48);
});

test('the logo links to the home page', () => {
  for (const p of NAV_PAGES) {
    const logo = parse(read(p)).querySelector('nav.bar .bar-logo');
    assert.equal(logo.getAttribute('href'), p === 'index.html' ? '#top' : `${prefix(p)}index.html`, p);
  }
});

test('no page links to a home section that moves', () => {
  for (const p of [...NAV_PAGES, 'demos/inspection/index.html']) {
    for (const a of parse(read(p)).querySelectorAll('a')) {
      assert.doesNotMatch(a.getAttribute('href') ?? '', /index\.html#(work|process)$/, `${p}: ${a.getAttribute('href')}`);
    }
  }
  const home = parse(read('index.html'));
  for (const a of home.querySelectorAll('nav.bar a, footer a')) {
    assert.doesNotMatch(a.getAttribute('href') ?? '', /^#(work|process)$/, `index footer/nav: ${a.getAttribute('href')}`);
  }
});
