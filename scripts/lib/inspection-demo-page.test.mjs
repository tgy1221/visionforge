import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { findPhoneNumbers } from './contact-rules.mjs';
import { splitNoPreference } from './css-motion.mjs';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const PAGE = 'demos/inspection/index.html';
const html = read(PAGE);
const root = parse(html);
const css = root.querySelectorAll('style').map((s) => s.text).join('\n');

test('noindex, and the banner says made-up business, made-up scores and no AI', () => {
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
  const banner = root.querySelector('.demo-banner');
  for (const words of ['made-up business', 'made-up scores', 'no AI runs in this page']) assert.ok(banner.text.includes(words), words);
  assert.equal(banner.querySelector('a')?.getAttribute('href'), '../../index.html#work');
  assert.doesNotMatch(css, /\.demo-banner[^{]*\{[^}]*position:\s*sticky/);
  assert.doesNotMatch(banner.getAttribute('style') ?? '', /sticky/);
});

test('the slider has a label and the spec range', () => {
  assert.ok(root.querySelector('label[for="threshold"]'));
  const slider = root.querySelector('#threshold');
  assert.equal(slider.getAttribute('type'), 'range');
  assert.equal(slider.getAttribute('min'), '0');
  assert.equal(slider.getAttribute('max'), '100');
  assert.equal(slider.getAttribute('step'), '5');
  assert.equal(slider.getAttribute('value'), '50');
});

test('the parts the UI wires up exist', () => {
  for (const id of ['threshold', 'threshold-out', 'with-ai', 'missed', 'cleared', 'announce', 'boards', 'detail',
    'detail-title', 'detail-body', 'detail-close', 'real-project']) assert.ok(root.querySelector(`#${id}`), id);
  assert.equal(root.querySelector('#announce').getAttribute('aria-live'), 'polite');
  assert.equal(root.querySelector('dialog#detail')?.getAttribute('aria-labelledby'), 'detail-title');
  assert.ok(root.querySelector('script[type="module"][src="ui.js"]'));
  assert.ok(root.querySelector('noscript')?.text.includes('needs JavaScript'));
});

test('the static summary shows the default setting', () => {
  assert.equal(root.querySelector('#with-ai').text.trim(), 'With an AI re-check: people check 7');
  assert.equal(root.querySelector('#missed').text.trim(), 'Real defects missed: 0 of 6');
});

test('the real-project section links to the case study and contact', () => {
  const section = root.querySelector('#real-project');
  assert.ok(section.querySelector('a[href="../../index.html#work"]'));
  assert.ok(section.querySelector('a[href="../../index.html#contact"]'));
});

test('nothing the demo must never have', () => {
  assert.deepEqual(findPhoneNumbers(html), []);
  for (const bad of ['mailto:', '+15%', 'Penang', '<img', 'fonts.googleapis']) assert.ok(!html.includes(bad), bad);
  for (const el of root.querySelectorAll('[src]')) assert.ok(!el.getAttribute('src').includes('http'), el.getAttribute('src'));
});

test('motion only under prefers-reduced-motion: no-preference', () => {
  assert.doesNotMatch(splitNoPreference(css).outside, /transition|animation|scroll-behavior:\s*smooth/);
});

test('site.config lists the page as unlisted and labelled', () => {
  assert.ok(site.unlisted.includes(PAGE));
  assert.deepEqual(site.labelled[PAGE], ['made-up business', 'made-up scores']);
});

test('the home page links the demo from card 01 and the defect classification package', () => {
  const home = parse(read('index.html'));
  const sel = 'a[href="demos/inspection/"]';
  const card = home.querySelectorAll('article').find((a) => a.querySelector('h3')?.text.trim() === 'Industrial Vision Systems');
  const pkg = home.querySelectorAll('article').find((a) => a.querySelector('h4')?.text.trim() === 'Defect Classification Improvement');
  for (const [name, article] of [['card 01', card], ['package', pkg]]) {
    assert.ok(article, name);
    const links = article.querySelectorAll(sel);
    assert.equal(links.length, 1, name);
    assert.equal(links[0].text.trim(), 'Try the inspection demo →', name);
    assert.equal(links[0].getAttribute('target'), '_blank', name);
    assert.equal(links[0].getAttribute('rel'), 'noopener noreferrer', name);
  }
  assert.equal(home.querySelectorAll(sel).length, 2);
  const study = home.querySelectorAll('article').find((a) => a.querySelector('h3')?.text.includes('AOI Defect Classification'));
  assert.ok(study, 'case study');
  assert.equal(study.querySelectorAll(sel).length, 0);
});

test('the page and its scripts avoid the overclaims', () => {
  assert.deepEqual(site.overclaims[PAGE], ['guaranteed', 'never misses', 'zero escapes', '100% accurate', '+15%',
    'production-ready', 'production ready']);
  for (const f of ['index.html', 'boards.js', 'review.js', 'draw.js', 'ui.js', 'layout.js', 'motion.js', 'scene3d.js', 'scene-parts.js', 'start3d.js']) {
    const text = read(`demos/inspection/${f}`).toLowerCase();
    for (const phrase of site.overclaims[PAGE]) assert.ok(!text.includes(phrase), `${f}: ${phrase}`);
  }
});

test('review finding 6: the real-project points make no promise about limits', () => {
  assert.ok(!root.text.includes('stay within your limit'));
  assert.ok(root.querySelector('#real-project').text.includes('checked against your limit'));
});
test('review finding 5: the phone intro is one short sentence plus the honesty line', () => {
  const intro = root.querySelector('.intro-text');
  assert.equal(intro.querySelectorAll('p').length, 3); // kicker, lede, honesty line
  assert.ok(root.querySelector('.lede').text.trim().length <= 80);
  assert.ok(root.querySelector('.honest').text.includes('made up'));
  assert.ok(root.querySelector('.honest').text.includes("line's own images"));
});

const THREE_FILES = {
  'https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.module.min.js': 'sha384-35WaVqXNGvw49+RCXk67Ci9ebo55/5+CfirDbAVSG21KV8/7gO4xwIkhA5ZRcUHc',
  'https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.core.min.js': 'sha384-/2vXInuUL2LKgd3n86c5RIzG+YC7vk3zYPTknaEkF2H2sauHtaOrS8swZ+MURxU6',
};
const headScript = () => root.querySelectorAll('head script').find((s) => !s.getAttribute('type') && s.text.includes('has-3d'));

test('three.js 0.184.0 comes only through the import map, with SRI for both files', () => {
  const map = JSON.parse(root.querySelector('script[type="importmap"]').text);
  assert.deepEqual(map.imports, { three: 'https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.module.min.js' });
  assert.deepEqual(map.integrity, THREE_FILES);
  assert.equal(root.querySelectorAll('link[rel="modulepreload"]').length, 0); // added by the head script only
});
test('the head script turns 3D on only when it can run, and preloads three.js with the same hashes', () => {
  const s = headScript()?.text ?? '';
  for (const k of ['webgl2', 'importmap', '3d=off', 'modulepreload', '__noScene', '__gl', '15000']) assert.ok(s.includes(k), k);
  for (const [url, hash] of Object.entries(THREE_FILES)) { assert.ok(s.includes(url), url); assert.ok(s.includes(hash), hash); }
  assert.ok(html.indexOf('type="importmap"') < html.indexOf('has-3d'), 'the import map comes first');
});
test('the scene box: a hidden, unfocusable canvas that lets the page scroll, a placeholder and the loader', () => {
  const scene = root.querySelector('header #scene');
  assert.equal(scene.getAttribute('aria-hidden'), 'true');
  const canvas = scene.querySelector('canvas#scene-canvas');
  assert.ok(canvas);
  assert.equal(canvas.getAttribute('tabindex'), undefined);
  assert.ok(scene.text.includes('Loading the 3D view'));
  assert.match(css, /#scene-canvas\s*\{[^}]*touch-action:\s*pan-y pinch-zoom\s*;/);
  assert.ok(css.includes('html.has-3d #scene'));
  assert.equal(root.querySelector('script[type="module"][src="start3d.js"]')?.getAttribute('onerror'), "__noScene('broken')");
});
test('F1: a short-phone tier gives portrait phones under 600 px a 110 px scene and no kicker', () => {
  const m = css.match(/@media \(max-width: 899px\) and \(max-height: 600px\) and \(orientation: portrait\)\s*\{([\s\S]*?\n    \})/);
  assert.ok(m, 'the short-phone @media block exists');
  assert.match(m[1], /html\.has-3d #scene\s*\{[^}]*clamp\(110px,\s*20svh,\s*240px\)/);
  assert.match(m[1], /html\.has-3d \.kicker\s*\{\s*display:\s*none/);
  assert.ok(css.indexOf('max-height: 600px') > css.indexOf('max-height: 660px'), 'it comes after the 660 px tier');
});
test('ui.js lets the scene follow the slider', () => {
  assert.match(read('demos/inspection/ui.js'), /export function onThreshold\(/);
});
test('a scene listener that throws cannot stop the page update or the live region', () => {
  assert.match(read('demos/inspection/ui.js'), /for \(const fn of listeners\) \{\s*try \{\s*fn\(t\);\s*\} catch \(err\) \{\s*console\.warn\(/);
});
test('ui.js opens a board from the scene without scrolling the page', () => {
  const ui = read('demos/inspection/ui.js');
  assert.match(ui, /export function openBoard\(/);
  assert.match(ui, /preventScroll:\s*true/);
});
