// The AI video ads demo page: honest labels, light on mobile data, and switches that match ads.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { MEDIA, LANGS, SCREENS, episode, ending } from '../../demos/ads/ads.js';
import { videoProblems } from './media-rules.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const page = read('demos/ads/index.html');
const root = parse(page);
const text = (el) => el.text.replace(/\s+/g, ' ').trim();
const MODEL_VIEWER = 'https://cdn.jsdelivr.net/npm/@google/model-viewer@4.4.0/dist/model-viewer.min.js';

test('banner says made-up business and AI-generated, and links back to Vision Forge', () => {
  const banner = root.querySelector('.demo-banner');
  assert.ok(banner, 'no .demo-banner');
  assert.equal(
    text(banner),
    'Demo by Vision Forge — a made-up business, not a real one. Every clip is AI-generated · Back to Vision Forge',
  );
  const back = banner.querySelector('a');
  assert.equal(back.getAttribute('href'), '../../');
  assert.equal(text(back), 'Back to Vision Forge');
});

test('the demo is noindex', () => {
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
});

test('every media reference is in MEDIA, and every clip the switches can load is referenced or reachable', () => {
  const refs = [];
  for (const el of root.querySelectorAll('[src], [poster]')) {
    for (const attr of ['src', 'poster']) {
      const v = el.getAttribute(attr);
      if (v?.includes('media/')) refs.push(v);
    }
  }
  assert.ok(refs.length >= 15, `only ${refs.length} media references`);
  for (const r of refs) assert.ok(MEDIA.includes(r), `${r} is not in MEDIA`);
  const reachable = new Set([
    ...refs,
    ...LANGS.flatMap((l) => SCREENS.flatMap((s) => Object.values(episode(l, s)))),
    ...['kopi', 'teh'].flatMap((c) => Object.values(ending(c))),
  ]);
  // preview.* belongs to ai-ads.html, not this page.
  assert.deepEqual(MEDIA.filter((m) => !reachable.has(m) && !m.startsWith('media/preview.')), []);
});

const buttons = (name) =>
  root.querySelectorAll(`[data-${name}]`).map((b) => ({
    tag: b.tagName,
    type: b.getAttribute('type'),
    value: b.getAttribute(`data-${name}`),
    label: text(b),
    pressed: b.getAttribute('aria-pressed'),
  }));

test('language buttons: bm, zh, en, each in its own name; English starts pressed', () => {
  const b = buttons('lang');
  assert.deepEqual(b.map(({ value, label }) => [value, label]), [['bm', 'Bahasa Melayu'], ['zh', '中文'], ['en', 'English']]);
  assert.deepEqual(b.map((x) => x.pressed), ['false', 'false', 'true']);
  for (const x of b) assert.deepEqual([x.tag, x.type], ['BUTTON', 'button']);
});

test('screen buttons: phone with sound, mall screen silent; phone starts pressed', () => {
  const b = buttons('screen');
  assert.deepEqual(b.map(({ value, label }) => [value, label]), [['phone', 'Phone, with sound'], ['mall', 'Mall screen, silent']]);
  assert.deepEqual(b.map((x) => x.pressed), ['true', 'false']);
  for (const x of b) assert.deepEqual([x.tag, x.type], ['BUTTON', 'button']);
});

test('the episode player starts on English, phone, with its captions', () => {
  const v = root.querySelector('#ep1-player');
  const { video, track } = episode('en', 'phone');
  assert.equal(v.getAttribute('src'), video);
  assert.equal(v.getAttribute('poster'), 'media/ep1.webp');
  assert.ok(v.hasAttribute('controls'));
  assert.ok(!v.hasAttribute('muted'));
  const t = v.querySelectorAll('track');
  assert.equal(t.length, 1);
  assert.deepEqual([t[0].getAttribute('kind'), t[0].getAttribute('src'), t[0].getAttribute('srclang')], ['captions', track, 'en']);
});

test('three silent opening loops A, B, C: muted loop playsinline preload none, each with a play button', () => {
  const figs = root.querySelectorAll('[data-opening]');
  assert.deepEqual(
    figs.map((f) => [f.querySelector('video').getAttribute('src'), text(f.querySelector('.opening-name'))]),
    [['media/open-a.mp4', 'Opening A'], ['media/open-b.mp4', 'Opening B'], ['media/open-c.mp4', 'Opening C']],
  );
  for (const f of figs) {
    const v = f.querySelector('video');
    for (const a of ['muted', 'loop', 'playsinline']) assert.ok(v.hasAttribute(a), `${v.getAttribute('src')} lacks ${a}`);
    assert.equal(v.getAttribute('preload'), 'none');
    assert.ok(v.getAttribute('poster'), `${v.getAttribute('src')} has no poster`);
    const btn = f.querySelector('button');
    assert.equal(btn?.getAttribute('type'), 'button');
    assert.match(btn.getAttribute('aria-label'), new RegExp(`^Play ${text(f.querySelector('.opening-name'))}$`));
  }
});

test('nothing autoplays from the markup, and the cup does not auto-rotate from the markup', () => {
  assert.equal(root.querySelectorAll('[autoplay]').length, 0);
  assert.equal(root.querySelectorAll('[auto-rotate]').length, 0);
});

test('festive clip with its poster and captions', () => {
  const v = root.querySelector('video[src="media/cny.mp4"]');
  assert.ok(v, 'no cny.mp4 player');
  assert.equal(v.getAttribute('poster'), 'media/cny.webp');
  assert.equal(v.querySelector('track[kind="captions"]')?.getAttribute('src'), 'media/cny.vtt');
});

test('choose the ending: setup clip, then Kopi and Teh buttons', () => {
  const v = root.querySelector('#ending-player');
  assert.equal(v.getAttribute('src'), 'media/end-setup.mp4');
  assert.equal(v.querySelector('track[kind="captions"]')?.getAttribute('src'), 'media/end-setup.vtt');
  const b = buttons('ending');
  assert.deepEqual(b.map(({ value, label }) => [value, label]), [['kopi', 'Kopi'], ['teh', 'Teh']]);
  assert.deepEqual(b.map((x) => x.pressed), ['false', 'false']);
  for (const x of b) assert.deepEqual([x.tag, x.type], ['BUTTON', 'button']);
});

test('every <video> passes the video rules', () => {
  assert.deepEqual(videoProblems(page), []);
});

test('every <video> has a short aria-label', () => {
  assert.deepEqual(
    root.querySelectorAll('video').map((v) => [v.getAttribute('src'), v.getAttribute('aria-label')]),
    [
      ['media/ep1-en.mp4', 'Episode 1: The Long Pour'],
      ['media/open-a.mp4', 'Opening A: slow-motion kopi pour'],
      ['media/open-b.mp4', 'Opening B: buzzing phone'],
      ['media/open-c.mp4', 'Opening C: Abang Tapi close-up'],
      ['media/cny.mp4', 'Chinese New Year episode'],
      ['media/end-setup.mp4', 'Choose the ending'],
    ],
  );
});

test('3D cup: model-viewer from the pinned script, with AR and camera controls', () => {
  const script = root.querySelector(`script[type="module"][src="${MODEL_VIEWER}"]`);
  assert.ok(script, 'model-viewer script missing or not pinned');
  assert.equal(script.getAttribute('crossorigin'), 'anonymous');
  assert.match(script.getAttribute('integrity') ?? '', /^sha384-[A-Za-z0-9+/]{64}$/);
  const mv = root.querySelector('model-viewer');
  assert.equal(mv.getAttribute('src'), 'media/cup.glb');
  assert.ok(mv.hasAttribute('ar'));
  assert.equal(mv.getAttribute('ar-modes'), 'webxr scene-viewer quick-look');
  assert.ok(mv.hasAttribute('camera-controls'));
  assert.equal(mv.getAttribute('alt'), 'Kopi Contoh cup, 3D');
});

test('links to the café demo and back to Vision Forge', () => {
  assert.ok(root.querySelector('main a[href="../cafe/"], footer a[href="../cafe/"], body > div a[href="../cafe/"]'), 'no link to ../cafe/');
  assert.ok(root.querySelectorAll('a[href="../../"]').length >= 2, 'banner and end card both link back');
});

test('the only email address is hello@example.com', () => {
  for (const a of root.querySelectorAll('a[href^="mailto:"]')) assert.equal(new URL(a.getAttribute('href')).pathname, 'hello@example.com');
  const emails = page.match(/[\w.+-]+@[\w-]+(?:\.[a-z]{2,})+/gi) ?? [];
  for (const e of emails) assert.equal(e, 'hello@example.com');
});

test('the storylines: three key frames, only the first marked Picked', () => {
  const stories = root.querySelectorAll('[data-story]');
  assert.deepEqual(stories.map((s) => s.querySelector('img').getAttribute('src')), ['media/story-1.webp', 'media/story-2.webp', 'media/story-3.webp']);
  const picked = root.querySelectorAll('.picked');
  assert.equal(picked.length, 1);
  assert.equal(text(picked[0]), 'Picked');
  assert.equal(picked[0].closest('[data-story]').getAttribute('data-story'), '1');
});

test('accessibility basics: alt text, one h1, headings never skip a level', () => {
  for (const img of root.querySelectorAll('img')) assert.ok(img.getAttribute('alt')?.trim(), `${img.getAttribute('src')} has no alt`);
  const levels = root.querySelectorAll('h1, h2, h3, h4, h5, h6').map((h) => Number(h.tagName[1]));
  assert.equal(levels[0], 1);
  assert.equal(levels.filter((l) => l === 1).length, 1);
  levels.forEach((l, i) => i && assert.ok(l <= levels[i - 1] + 1, `h${levels[i - 1]} is followed by h${l}`));
});

test('the page loads demo.js as a module; ads.js stays free of DOM code', () => {
  assert.ok(root.querySelector('script[type="module"][src="demo.js"]'));
  assert.doesNotMatch(read('demos/ads/ads.js'), /\b(document|window|addEventListener)\b/);
});

// ---- demo.js: the switch logic, against a tiny stand-in for a <video> ----
function fakeEl(tag) {
  const el = {
    tagName: tag.toUpperCase(),
    attrs: new Map(),
    children: [],
    parent: null,
    muted: false,
    calls: [],
    setAttribute(k, v) { this.attrs.set(k, String(v)); },
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
    hasAttribute(k) { return this.attrs.has(k); },
    removeAttribute(k) { this.attrs.delete(k); },
    toggleAttribute(k, force) { if (force) this.attrs.set(k, ''); else this.attrs.delete(k); return force; },
    append(c) { c.parent = this; this.children.push(c); },
    remove() { this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; },
    querySelectorAll(sel) { return this.children.filter((c) => c.tagName === sel.toUpperCase()); },
    pause() { this.calls.push('pause'); },
    load() { this.calls.push('load'); },
    ownerDocument: { createElement: fakeEl },
  };
  if (tag === 'track') el.track = { mode: 'disabled' };
  return el;
}

test('demo.js imports cleanly outside a browser (no DOM work on import)', async () => {
  await import('../../demos/ads/demo.js');
});

test('setClip: the mall cut is muted with no track; phone gets its own captions; both stay paused', async () => {
  const { setClip } = await import('../../demos/ads/demo.js');
  const v = fakeEl('video');
  setClip(v, episode('en', 'phone'), { srclang: 'en', label: 'English' });
  setClip(v, episode('bm', 'mall'));
  assert.equal(v.getAttribute('src'), 'media/ep1-mall-bm.mp4');
  assert.equal(v.querySelectorAll('track').length, 0);
  assert.equal(v.muted, true);
  assert.ok(v.hasAttribute('muted'));
  assert.ok(!v.calls.includes('play'));

  v.calls.length = 0;
  setClip(v, episode('zh', 'phone'), { srclang: 'zh', label: '中文' });
  assert.equal(v.getAttribute('src'), 'media/ep1-zh.mp4');
  const t = v.querySelectorAll('track');
  assert.equal(t.length, 1);
  assert.deepEqual(['kind', 'src', 'srclang', 'label'].map((k) => t[0].getAttribute(k)), ['captions', 'media/ep1-zh.vtt', 'zh', '中文']);
  assert.equal(t[0].track.mode, 'showing');
  assert.equal(v.muted, false);
  assert.ok(!v.hasAttribute('muted'));
  assert.deepEqual(v.calls, ['pause', 'load']);
});

test('setClip: an accessible name, when given, replaces the old one; otherwise it is kept', async () => {
  const { setClip } = await import('../../demos/ads/demo.js');
  const v = fakeEl('video');
  v.setAttribute('aria-label', 'Choose the ending');
  setClip(v, ending('kopi'));
  assert.equal(v.getAttribute('aria-label'), 'Choose the ending');
  setClip(v, ending('teh'), { name: 'Ending: Teh' });
  assert.equal(v.getAttribute('aria-label'), 'Ending: Teh');
});

test('press: aria-pressed is true on the chosen button only', async () => {
  const { press } = await import('../../demos/ads/demo.js');
  const btns = ['bm', 'zh', 'en'].map((l) => { const b = fakeEl('button'); b.setAttribute('data-lang', l); return b; });
  press(btns, 'lang', 'zh');
  assert.deepEqual(btns.map((b) => b.getAttribute('aria-pressed')), ['false', 'true', 'false']);
});
