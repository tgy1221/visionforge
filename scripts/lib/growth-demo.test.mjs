import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import {
  initialState, advanceBeat, goToChapter, play, pause, tick, countersAt, settle,
  cleanName, fillName, money, count, parseHash, toHash, latestEvent, caption, shouldPause, playControl,
} from '../../demos/growth/story.js';
import { CAFE } from '../../demos/growth/cafe.js';
import { findPhoneNumbers } from './contact-rules.mjs';
import { site } from '../../site.config.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const KEYS = ['seen', 'listingViews', 'directions', 'visits', 'fromAd', 'fromSearch', 'fromOther', 'orders', 'revenue', 'cameBack', 'newsSent', 'reviews', 'rating'];
const lastCh = CAFE.chapters.length - 1;

test('funnel holds and counters only go up at every beat', () => {
  let prev = countersAt(CAFE, 0, 0);
  CAFE.chapters.forEach((ch, c) => ch.beats.forEach((_, b) => {
    const k = countersAt(CAFE, c, b);
    assert.ok(k.seen >= k.visits && k.visits >= k.orders && k.orders >= k.cameBack && k.cameBack >= k.reviews, `funnel at ${c}.${b}`);
    for (const key of KEYS) assert.ok(k[key] >= prev[key], `${key} at ${c}.${b}`);
    prev = k;
  }));
});

test('final week matches the spec', () => {
  const k = countersAt(CAFE, 7, 0);
  assert.deepEqual(k, { seen: 2140, listingViews: 860, directions: 74, visits: 412, fromAd: 58, fromSearch: 31, fromOther: 11, orders: 96, revenue: 1248, cameBack: 33, newsSent: 210, reviews: 9, rating: 4.8 });
  assert.equal(k.fromAd + k.fromSearch + k.fromOther, 100);
  assert.equal(Math.round(k.cameBack / k.orders * 100), 34);
});

test('her orders add the menu prices', () => {
  const price = (name) => CAFE.menu.find((m) => m.name === name).price;
  const step = (c, from, to) => +(countersAt(CAFE, c, to).revenue - countersAt(CAFE, c, from).revenue).toFixed(2);
  assert.equal(step(4, 0, CAFE.chapters[4].beats.length - 1), price('Kaya butter toast') + price('Iced teh tarik'));
  assert.equal(step(4, 0, CAFE.chapters[4].beats.length - 1), 11);
  const before = countersAt(CAFE, 5, 1).revenue;
  assert.equal(+(countersAt(CAFE, 5, CAFE.chapters[5].beats.length - 1).revenue - before).toFixed(2), price('Pandan chiffon'));
});

test('story timing: chapters 1-6 take 8-15 s, the whole story 80-100 s', () => {
  const sum = (ch) => ch.beats.reduce((s, b) => s + b.ms, 0);
  CAFE.chapters.slice(1, 7).forEach((ch, i) => assert.ok(sum(ch) >= 8000 && sum(ch) <= 15000, `chapter ${i + 1}: ${sum(ch)}`));
  assert.deepEqual(CAFE.chapters[0].beats.map((b) => b.ms), [6000]);
  assert.deepEqual(CAFE.chapters[7].beats.map((b) => b.ms), [15000]);
  const total = CAFE.chapters.reduce((s, ch) => s + sum(ch), 0);
  assert.ok(total >= 80000 && total <= 100000, `total ${total}`);
});

test('café facts match the café page', () => {
  const root = parse(read('demos/cafe/index.html'));
  const menu = root.querySelectorAll('.item').map((el) => ({
    name: el.querySelector('b').text.trim(),
    price: Number(el.querySelector('.price').text.replace('RM', '').trim()),
  }));
  assert.deepEqual(CAFE.menu.map(({ name, price }) => ({ name, price })), menu);
  const rows = root.querySelectorAll('div').filter((d) => d.childNodes.length === 2 && d.querySelectorAll('span').length === 2
    && /^\d/.test(d.querySelectorAll('span')[1].text) || /Closed/.test(d.text) && d.querySelectorAll('span').length === 2);
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const page = {};
  for (const r of rows) {
    const [a, b] = r.querySelectorAll('span').map((s) => s.text.trim());
    const [from, to = from] = a.split(/\s*–\s*/);
    for (let i = DAYS.indexOf(from); i <= DAYS.indexOf(to); i++) page[DAYS[i]] = b;
  }
  assert.equal(CAFE.hours.length, 7);
  assert.deepEqual(CAFE.hours, DAYS.map((day) => ({ day, hours: page[day] })));
  for (const m of CAFE.menu) assert.ok(read('demos/cafe/menu3d/items.js').includes(`id: '${m.id}'`), m.id);
});

test('tags match the price lists', () => {
  const comma = (n) => n.toLocaleString('en-US');
  const unique = new Map();
  CAFE.chapters.forEach((ch, i) => {
    for (const part of ch.tag?.parts ?? []) {
      const root = parse(read(part.page));
      const h = root.querySelectorAll('h3, h4').find((e) => e.text.trim() === part.name);
      assert.ok(h, `${part.name} on ${part.page}`);
      const card = h.closest('article');
      assert.ok(card.text.includes(`RM ${comma(part.price)}`), `${part.name} price`);
      if (part.name === 'Festive ad') assert.ok(card.text.includes('All 3 languages'));
      if ([1, 3, 4].includes(i)) unique.set(part.name, part.price);
    }
  });
  assert.equal([...unique.values()].reduce((a, b) => a + b, 0), CAFE.kit.alone);
  assert.equal(CAFE.kit.alone, 13000);
  assert.equal(CAFE.kit.price, 8800);
});

test('navigation', () => {
  const t = 1000;
  let s = play(initialState(), t);
  assert.equal(s.playing, true);
  s = advanceBeat(CAFE, s, t + 1);
  assert.deepEqual([s.chapter, s.beat, s.beatStartedAt], [1, 0, t + 1]);
  let end = goToChapter(CAFE, s, lastCh, 5);
  end = advanceBeat(CAFE, end, 6);
  assert.equal(end.chapter, lastCh);
  assert.equal(end.playing, false);
  assert.equal(goToChapter(CAFE, s, -1, 5).chapter, 0);
  assert.equal(goToChapter(CAFE, s, 99, 5).chapter, 7);
  assert.equal(goToChapter(CAFE, s, 3, 5).beat, 0);
  assert.equal(goToChapter(CAFE, s, 3, 5).playing, true);
  // cross a chapter boundary
  let c = goToChapter(CAFE, s, 1, 10);
  for (let i = 0; i < CAFE.chapters[1].beats.length; i++) c = advanceBeat(CAFE, c, 11);
  assert.deepEqual([c.chapter, c.beat], [2, 0]);
  // tick
  const g = goToChapter(CAFE, s, 2, 50_000);
  assert.deepEqual(tick(CAFE, g, 50_001), g);
  const late = tick(CAFE, g, 50_000 + 600_000);
  assert.equal(late.chapter * 100 + late.beat, 2 * 100 + 1);
  assert.deepEqual(tick(CAFE, pause(g), 50_000 + 600_000), pause(g));
});

test('deep link', () => {
  const trades = { cafe: CAFE };
  assert.deepEqual(parseHash('#/cafe/5', trades), { trade: 'cafe', chapter: 5 });
  assert.equal(parseHash('#/cafe/99', trades).chapter, 7);
  for (const h of ['', '#menu', '#/x/2']) assert.deepEqual(parseHash(h, trades), { trade: 'cafe', chapter: 0 });
  assert.equal(countersAt(CAFE, 5, 0).orders, 95);
  assert.equal(toHash('cafe', 5), '#/cafe/5');
});

test('cleanName', () => {
  assert.equal(cleanName('  Soleh   Cafe '), 'Soleh Cafe');
  assert.ok(!/[<>]/.test(cleanName('<img src=x onerror=alert(1)>')));
  assert.equal(cleanName('a'.repeat(200)).length, 30);
  assert.equal(cleanName('☕☕'), 'Kopi Contoh');
  assert.equal(cleanName('   '), 'Kopi Contoh');
  assert.equal(cleanName("Ah Seng's Kopi & Co."), "Ah Seng's Kopi & Co.");
  assert.equal(cleanName('咖啡店'), '咖啡店');
});

test('fillName, money and count', () => {
  assert.equal(fillName('{name} and {name}', 'Soleh'), 'Soleh and Soleh');
  assert.equal(money(1248), 'RM 1,248.00');
  assert.equal(money(11), 'RM 11.00');
  assert.equal(count(2140), '2,140');
});

test('no overclaims in the story', () => {
  const text = (read('demos/growth/story.js') + read('demos/growth/cafe.js')).toLowerCase();
  for (const w of ['guarantee', 'you will get', 'increase sales by', 'increase your sales', 'go viral']) assert.ok(!text.includes(w), w);
});

test('source shares in the narration are written as percentages', () => {
  const beat = CAFE.chapters[3].beats.find((b) => b.set?.fromAd);
  const { fromAd, fromSearch, fromOther } = beat.set;
  assert.ok(beat.say.includes(`${fromAd}% came from the ad`));
  assert.ok(beat.say.includes(`${fromSearch}% from search`));
  assert.ok(beat.say.includes(`${fromOther}% from elsewhere`));
});

// ---------------------------------------------------------------- the page (Task 2)
const BANNER = 'Demo by Vision Forge — a made-up café and a made-up week. The numbers are examples, not results.';
const OWNER_NOTE = "Made-up numbers to show what you'd see. Real results depend on your area, prices and how often you post.";
const PAGE = 'demos/growth/index.html';
const SCRIPTS = ['demos/growth/screens.js', 'demos/growth/ui.js', 'demos/growth/media.js'];
const squash = (s) => s.replace(/\s+/g, ' ');

test('growth page carries its honesty lines', () => {
  const root = parse(read(PAGE));
  const body = squash(root.querySelector('body').text);
  assert.ok(squash(root.querySelector('.demo-banner').text).includes(BANNER), 'banner verbatim');
  assert.ok(squash(root.querySelector('#owner').text).includes(OWNER_NOTE), "owner's-screen note verbatim");
  for (const label of ['made-up café', 'The numbers are examples, not results', 'AI-generated', 'scripted demo', 'no real messages are sent']) {
    assert.ok(body.includes(label), label);
  }
  const lower = body.toLowerCase();
  assert.ok(lower.includes('your ad runs on tiktok, instagram and facebook; you post it, or boost it with your own ad budget'), 'ad budget line');
  assert.ok(lower.includes("whatsapp's own fee for news messages is paid by the business"), 'message fee line');
  assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex');
  assert.ok(root.querySelector('noscript'), 'a <noscript> line');
  assert.ok(site.unlisted.includes(PAGE));
  assert.deepEqual(site.labelled[PAGE], ['made-up café', 'The numbers are examples, not results', 'AI-generated', 'scripted demo', 'no real messages are sent']);
  assert.deepEqual(site.overclaims[PAGE], ['guarantee', 'you will get', 'increase sales by', 'increase your sales', 'go viral']);
  assert.match(read('scripts/check.mjs'), /const HASH_ROUTED = new Set\(\[[^\]]*'demos\/growth\/index\.html'/);
});

test('growth page has no phone links', () => {
  for (const f of [PAGE, ...SCRIPTS]) {
    const src = read(f);
    for (const bad of ['tel:', 'sms:', 'wa.me', 'api.whatsapp.com']) assert.ok(!src.includes(bad), `${f}: ${bad}`);
  }
  assert.deepEqual(findPhoneNumbers(read(PAGE)), []);
});

test('screens never use innerHTML with story text', () => {
  for (const f of SCRIPTS) assert.doesNotMatch(read(f), /\.(inner|outer)HTML\s*\+?=|insertAdjacentHTML/, f);
});

test('no overclaims in the page or its scripts', () => {
  const text = [PAGE, ...SCRIPTS].map(read).join('\n').toLowerCase();
  for (const w of site.overclaims[PAGE]) assert.ok(!text.includes(w), w);
});

test('order chat: only the story\'s choice is highlighted, and the total is the menu prices', async () => {
  const { chatStep } = await import('../../demos/growth/screens.js');
  const c = CAFE.chapters.findIndex((ch) => ch.id === 'orders');
  const beats = CAFE.chapters[c].beats;
  const price = (name) => CAFE.menu.find((m) => m.name === name).price;
  beats.forEach((b, i) => {
    const { add, choices } = chatStep(CAFE, c, i);
    const on = choices.filter((x) => x.on);
    assert.deepEqual(on.map((x) => x.label), b.choice ? [b.choice] : [], `beat ${b.id}`);
    // her tap shows up as her own bubble on the next beat
    if (i > 0 && beats[i - 1].choice) assert.deepEqual(add[0], { from: 'customer', text: beats[i - 1].choice });
  });
  const menuBubble = chatStep(CAFE, c, 0).add.find((x) => x.kind === 'menu');
  assert.deepEqual(menuBubble.lines, CAFE.menu.map((m) => `${m.name} · ${money(m.price)}`));
  const total = money(price('Kaya butter toast') + price('Iced teh tarik'));
  const done = chatStep(CAFE, c, beats.length - 1).add.map((x) => [x.text, ...(x.lines ?? [])].join('\n')).join('\n');
  assert.ok(done.includes(total), total);
  assert.ok(done.includes('K-1044') && beats.at(-1).event.includes('K-1044') && beats.at(-1).event.includes(total));
  assert.ok(done.includes('pay at the counter'));
});

test('come-back chat: 1 stamp of 10, news only to people who said yes, Saturday order matches', async () => {
  const { chatStep } = await import('../../demos/growth/screens.js');
  const c = CAFE.chapters.findIndex((ch) => ch.id === 'back');
  const beats = CAFE.chapters[c].beats;
  assert.ok(chatStep(CAFE, c, 0).add.some((x) => x.kind === 'stamps' && x.have === 1 && x.of === 10));
  const news = chatStep(CAFE, c, beats.findIndex((b) => b.id === 'news')).add.find((x) => x.kind === 'news');
  assert.equal(news.note, 'you said yes to news');
  const saved = chatStep(CAFE, c, beats.length - 1).add.map((x) => x.text).join('\n');
  const chiffon = money(CAFE.menu.find((m) => m.name === 'Pandan chiffon').price);
  assert.ok(saved.includes(chiffon) && saved.includes('K-1045') && beats.at(-1).event.includes(chiffon));
  beats.forEach((b, i) => assert.deepEqual(chatStep(CAFE, c, i).choices.filter((x) => x.on).map((x) => x.label), b.choice ? [b.choice] : []));
});

// ---------------------------------------------------------------- fix round 1
test('chat bubbles never share a class with what is inside them (the stamp card stays one bubble)', async () => {
  const { chatStep, chatBubble } = await import('../../demos/growth/screens.js');
  const node = (tag) => ({
    tag, className: '', kids: [], set textContent(v) { this.kids = [String(v)]; },
    setAttribute() {}, addEventListener() {}, append(...k) { this.kids.push(...k); },
  });
  const classes = (n) => n.className.split(/\s+/).filter(Boolean);
  const inside = (n) => n.kids.filter((k) => typeof k === 'object').flatMap((k) => [k, ...inside(k)]);
  const saved = globalThis.document;
  globalThis.document = { createElement: node };
  try {
    let grids = 0;
    for (const id of ['orders', 'back']) {
      const c = CAFE.chapters.findIndex((ch) => ch.id === id);
      CAFE.chapters[c].beats.forEach((_, b) => chatStep(CAFE, c, b).add.forEach((m) => {
        const bubble = chatBubble(m, 'Kopi Contoh');
        for (const kid of inside(bubble)) for (const cls of classes(kid)) assert.ok(!classes(bubble).includes(cls), `${m.text}: .${cls} on the bubble and inside it`);
        if (inside(bubble).some((k) => classes(k).includes('stamps'))) grids++;
      }));
    }
    assert.equal(grids, 1, 'the stamp grid is drawn once');
  } finally {
    globalThis.document = saved;
  }
});

test("the owner's Latest box: chapters 1-6 each report something, and its counts are the counters", () => {
  CAFE.chapters.slice(1, 7).forEach((ch) => assert.ok(ch.beats.some((b) => b.event), `${ch.id} has an event`));
  CAFE.chapters.forEach((ch, c) => ch.beats.forEach((b, j) => {
    if (!b.event) return;
    const counters = Object.values(countersAt(CAFE, c, j));
    const rest = b.event.replace(/RM [\d,]+\.\d{2}/g, '').replace(/\b\d{1,2}(?::\d{2})?\s?(?:am|pm)\b/gi, '').replace(/K-\d{4}/g, '');
    for (const m of rest.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
      assert.ok(counters.includes(Number(m[0].replaceAll(',', ''))), `${b.id}: "${m[0]}" in "${b.event}" is not a counter here`);
    }
  }));
});

test("the page uses the site's new fonts: Space Grotesk headings, Inter text, no capitals styling", () => {
  const root = parse(read(PAGE));
  const all = [PAGE, 'demos/growth/growth.css', ...SCRIPTS].map(read).join('\n');
  assert.doesNotMatch(all, /Archivo|JetBrains/);
  assert.doesNotMatch(read('demos/growth/growth.css'), /text-transform:\s*uppercase/);
  const fonts = root.querySelectorAll('link[rel="stylesheet"]').map((l) => l.getAttribute('href')).find((h) => h.includes('fonts.googleapis.com'));
  assert.ok(fonts.includes('family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700'), fonts);
  assert.ok(fonts.includes('family=Fraunces') && fonts.includes('family=DM+Sans') && fonts.endsWith('&display=swap'), fonts);
  assert.ok(root.querySelector('link[rel="stylesheet"][href="growth.css"]'), 'styles live in growth.css');
  assert.equal(root.querySelectorAll('style').length, 0, 'no inline <style> (only the <noscript> one)');
});

test('labels drawn by script stay: AI-generated on the ad and photos, scripted demo on the chat', () => {
  const src = read('demos/growth/screens.js');
  for (const label of ['AI-generated ad', 'Photos: AI-generated', 'AI-generated video', 'AI-generated photo', 'Picture: AI-generated', 'Order assistant · scripted demo', 'no real messages are sent']) {
    assert.ok(src.includes(label), label);
  }
});

test('the page says each step shows which package does it, not that every step has its own price', () => {
  const line = 'Each step shows which of our packages does it.';
  const root = parse(read(PAGE));
  assert.ok(root.querySelector('meta[name="description"]').getAttribute('content').includes(line));
  assert.ok(squash(root.querySelector('.lede').text).includes(line));
  assert.ok(read('demos/growth/screens.js').includes(line));
  for (const f of [PAGE, ...SCRIPTS]) assert.ok(!read(f).includes('with its price'), f);
});

test('settle: out of play mode a chapter opens on its first choice', () => {
  const at = (c) => settle(CAFE, goToChapter(CAFE, initialState(), c, 0), 1);
  assert.deepEqual([at(4).chapter, at(4).beat], [4, CAFE.chapters[4].beats.findIndex((b) => b.choice)]);
  assert.deepEqual([at(5).chapter, at(5).beat], [5, CAFE.chapters[5].beats.findIndex((b) => b.choice)]);
  for (const c of [0, 1, 2, 3, 6, 7]) assert.deepEqual([at(c).chapter, at(c).beat], [c, 0]);
  const playing = play(goToChapter(CAFE, initialState(), 4, 0), 0);
  assert.equal(settle(CAFE, playing, 1), playing);
});

// ---------------------------------------------------------------- play mode, the ad videos and the 3D menu (Task 3)
const MEDIA = '../../demos/growth/media.js';

test('media helpers are safe without a DOM', async () => {
  assert.equal(typeof globalThis.document, 'undefined');
  const media = await import(MEDIA);
  assert.doesNotThrow(() => media.stopAllVideos({ querySelectorAll: () => [] }));
  assert.doesNotThrow(() => media.stopAllVideos(null));
});

test('playMuted never rejects; stopAllVideos pauses every video, even when one throws', async () => {
  const { playMuted, stopAllVideos } = await import(MEDIA);
  const fake = (play) => ({ muted: false, attrs: new Map(), setAttribute(k, v) { this.attrs.set(k, v); }, play });
  const cases = [
    [() => Promise.reject(new Error('NotAllowedError')), false],
    [() => { throw new Error('old browser'); }, false],
    [() => undefined, true], // old browsers return nothing from play()
    [() => Promise.resolve(), true],
  ];
  for (const [play, ok] of cases) {
    const v = fake(play);
    assert.equal(await playMuted(v), ok);
    assert.equal(v.muted, true, 'muted before it plays');
    assert.ok(v.attrs.has('playsinline'));
  }
  assert.equal(await playMuted(null), false);
  const paused = [];
  const vids = [{ pause() { throw new Error('gone'); } }, { pause() { paused.push(2); } }];
  stopAllVideos({ querySelectorAll: (sel) => (sel === 'video' ? vids : []) });
  assert.deepEqual(paused, [2]);
});

/** A few DOM elements, enough for the media helpers. */
function fakeDom() {
  const doc = { createElement: (tag) => make(tag) };
  function make(tag) {
    const n = {
      tagName: tag.toUpperCase(), attrs: new Map(), kids: [], parent: null, listeners: {}, ownerDocument: doc, text: '',
      setAttribute(k, v) { this.attrs.set(k, String(v)); },
      getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
      hasAttribute(k) { return this.attrs.has(k); },
      removeAttribute(k) { this.attrs.delete(k); },
      append(...k) { for (const x of k) { if (typeof x === 'object') x.parent = this; this.kids.push(x); } },
      remove() { if (this.parent) this.parent.kids = this.parent.kids.filter((x) => x !== this); this.parent = null; },
      querySelectorAll(sel) { const tags = sel.split(',').map((s) => s.trim().toUpperCase()); return this.kids.filter((k) => tags.includes(k.tagName)); },
      addEventListener(t, f) { (this.listeners[t] ??= []).push(f); },
      fire(t) { for (const f of this.listeners[t] ?? []) f({ type: t, target: this }); },
      get textContent() { return this.text + this.kids.map((k) => (typeof k === 'object' ? k.textContent : String(k))).join(''); },
      set textContent(v) { this.kids = []; this.text = String(v); },
    };
    if (tag === 'track') n.track = { mode: 'disabled' };
    if (tag === 'video') Object.assign(n, { paused: true, muted: true, loads: 0, pause() { if (!this.paused) { this.paused = true; this.fire('pause'); } }, load() { this.loads++; },
      play() { this.paused = false; this.fire('play'); return Promise.resolve(); } });
    return n;
  }
  return doc;
}

test('a language chip shows that cut: poster, controls, sound, and its captions track', async () => {
  const { showCut } = await import(MEDIA);
  const doc = fakeDom();
  const v = doc.createElement('video');
  for (const [k, val] of Object.entries({ playsinline: '', muted: '', loop: '', preload: 'none', poster: '../ads/media/preview.webp' })) v.setAttribute(k, val);
  const source = doc.createElement('source');
  source.setAttribute('src', '../ads/media/preview.mp4');
  v.append(source);
  v.play();
  showCut(v, { src: '../ads/media/ep1-bm.mp4', poster: '../ads/media/ep1.webp', captions: '../ads/media/ep1-bm.vtt', srclang: 'ms', label: 'Bahasa Melayu' });
  assert.equal(v.paused, true, 'left paused: the visitor presses play');
  assert.equal(v.getAttribute('src'), '../ads/media/ep1-bm.mp4');
  assert.equal(v.querySelectorAll('source').length, 0);
  assert.equal(v.getAttribute('poster'), '../ads/media/ep1.webp');
  assert.ok(v.hasAttribute('controls') && v.hasAttribute('playsinline'));
  assert.ok(!v.hasAttribute('muted') && v.muted === false && !v.hasAttribute('loop'));
  assert.equal(v.getAttribute('preload'), 'none');
  const tracks = v.querySelectorAll('track');
  assert.equal(tracks.length, 1);
  assert.deepEqual(Object.fromEntries(tracks[0].attrs), { kind: 'captions', src: '../ads/media/ep1-bm.vtt', srclang: 'ms', label: 'Bahasa Melayu', default: '' });
  assert.equal(tracks[0].track.mode, 'showing');
  assert.equal(v.loads, 1);
  showCut(v, { src: '../ads/media/ep1-zh.mp4', poster: '../ads/media/ep1.webp', captions: '../ads/media/ep1-zh.vtt', srclang: 'zh', label: '中文' });
  assert.equal(v.querySelectorAll('track').length, 1, 'one captions track at a time');
});

test('the video button: a real button that plays the muted loop and says what it will do', async () => {
  const { videoToggle } = await import(MEDIA);
  const doc = fakeDom();
  const v = doc.createElement('video');
  const b = videoToggle(v);
  assert.equal(b.tagName, 'BUTTON');
  assert.equal(b.getAttribute('type'), 'button');
  assert.ok(b.hasAttribute('data-video'), 'pausing the story leaves this video to the button');
  assert.match(b.textContent, /Play video/);
  b.fire('click');
  await new Promise((r) => setTimeout(r));
  assert.equal(v.paused, false);
  assert.equal(v.muted, true);
  assert.match(b.textContent, /Pause video/);
  b.fire('click');
  assert.equal(v.paused, true);
  assert.match(b.textContent, /Play video/);
});

test('every video the feed and the site use is there, with its poster and captions', () => {
  const media = 'demos/ads/media/';
  for (const f of ['preview.mp4', 'preview.webp', 'open-a.mp4', 'ep1.webp', ...['en', 'bm', 'zh'].flatMap((l) => [`ep1-${l}.mp4`, `ep1-${l}.vtt`])]) {
    assert.ok(read(media + f).length > 0, f);
  }
  const src = read('demos/growth/screens.js');
  const made = [...src.matchAll(/el\('video', \{([^}]*)\}/g)];
  assert.ok(made.length >= 1, 'found the video builder');
  for (const m of made) {
    assert.match(m[1], /playsinline: true/);
    assert.match(m[1], /preload: 'none'/);
    assert.match(m[1], /muted: true/);
    assert.doesNotMatch(m[1], /autoplay/);
  }
  assert.match(src, /ep1-\$\{/, 'the chips swap to the ep1 cuts');
  assert.match(src, /ep1\.vtt|\.vtt`/, 'with their captions');
});

test("the 3D menu: the café's import map and SRI, three.js only on demand, and a WebGL2 probe", () => {
  const map = (p) => JSON.parse(parse(read(p)).querySelector('script[type="importmap"]').text);
  assert.deepEqual(map(PAGE), map('demos/cafe/index.html'));
  const html = read(PAGE);
  assert.ok(html.indexOf('type="importmap"') < html.indexOf('src="ui.js"'), 'the import map comes before the first module');
  const media = read('demos/growth/media.js');
  for (const f of SCRIPTS) {
    assert.doesNotMatch(read(f), /^\s*import\s[^(]*['"](three|[./]*cafe\/menu3d\/viewer\.js)['"/]/m, `${f} imports three.js up front`);
  }
  assert.match(media, /import\(\s*['"]\.\.\/cafe\/menu3d\/viewer\.js['"]\s*\)/);
  assert.match(media, /getContext\('webgl2'\)/);
  assert.match(media, /HTMLScriptElement\??\.supports\??\.?\('importmap'\)/);
  assert.match(media, /reducedMotion/);
});

test("the owner's Latest box never lags the counters beside it", () => {
  CAFE.chapters.forEach((ch, c) => ch.beats.forEach((b) => {
    if (b.set) assert.ok(b.event, `${ch.id}/${b.id} changes a counter, so Latest says so`);
  }));
  // What ui.js shows (story.js latestEvent): the newest event at or before this beat. Its numbers are the counters here.
  assert.equal(latestEvent(CAFE, 0, 0), null);
  assert.equal(latestEvent(CAFE, 5, 0), CAFE.chapters[5].beats[0].event);
  assert.equal(latestEvent(CAFE, 7, 0), CAFE.chapters[7].beats[0].event);
  CAFE.chapters.forEach((ch, c) => ch.beats.forEach((_, b) => {
    const event = latestEvent(CAFE, c, b);
    if (!event) return;
    const counters = Object.values(countersAt(CAFE, c, b));
    const rest = event.replace(/RM [\d,]+\.\d{2}/g, '').replace(/\b\d{1,2}(?::\d{2})?\s?(?:am|pm)\b/gi, '').replace(/K-\d{4}/g, '');
    for (const m of rest.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
      assert.ok(counters.includes(Number(m[0].replaceAll(',', ''))), `at ${ch.id}/${b}: "${m[0]}" in "${event}" is not a counter`);
    }
  }));
});

test("in play mode her taps happen by themselves: a real language and a real dish", () => {
  const acts = CAFE.chapters.flatMap((ch) => ch.beats).filter((b) => b.lang || b.dish);
  assert.ok(acts.length > 0);
  for (const b of acts) {
    if (b.lang) assert.ok(['bm', 'zh'].includes(b.lang), b.lang);
    if (b.dish) {
      assert.ok(CAFE.menu.some((m) => m.id === b.dish), b.dish);
      assert.ok(read('demos/cafe/menu3d/items.js').includes(`id: '${b.dish}'`), b.dish);
    }
  }
});

test('the visible caption is hidden from screen readers; a polite live region says it instead', () => {
  const root = parse(read(PAGE));
  const say = root.querySelector('#say');
  assert.equal(say.getAttribute('aria-hidden'), 'true');
  assert.equal(say.getAttribute('aria-live'), undefined);
  const live = root.querySelector('#say-live');
  assert.ok(live, '#say-live');
  assert.equal(live.getAttribute('aria-live'), 'polite');
  assert.ok(live.classList.contains('sr-only'));
});

// ---------------------------------------------------------------- fix round 1 (Task 3)
test('caption: phones show only the landing beat, wide screens and the live region every beat passed', () => {
  const ch5 = settle(CAFE, goToChapter(CAFE, initialState(), 5, 0), 1); // step mode lands on the first choice
  const from = { chapter: 5, beat: 0 };
  const says = CAFE.chapters[5].beats.slice(0, ch5.beat + 1).map((b) => b.say);
  const wide = caption(CAFE, ch5, from, 'Soleh', { narrow: false });
  const narrow = caption(CAFE, ch5, from, 'Soleh', { narrow: true });
  assert.equal(wide.heard, says.join(' '));
  assert.equal(wide.shown, wide.heard);
  assert.equal(narrow.heard, wide.heard, 'the live region says the same at every width');
  assert.equal(narrow.shown, says.at(-1));
  // in play mode the caption starts where the story is: one beat
  const playing = play(goToChapter(CAFE, initialState(), 1, 0), 0);
  assert.equal(caption(CAFE, playing, { chapter: 1, beat: 0 }, 'x').heard, CAFE.chapters[1].beats[0].say);
  // a caption from another chapter never leaks in, and {name} is filled
  assert.equal(caption(CAFE, initialState(), { chapter: 4, beat: 2 }, 'Soleh').heard, CAFE.chapters[0].beats[0].say.replace('{name}', 'Soleh'));
});

test('caption: a beat that talks about 3D has a line for when 3D cannot run', () => {
  const beats = CAFE.chapters.flatMap((ch) => ch.beats).filter((b) => /3D/.test(b.say));
  assert.ok(beats.length > 0);
  for (const b of beats) {
    assert.ok(b.sayWithout3d && !/3D/.test(b.sayWithout3d), b.id);
    const c = CAFE.chapters.findIndex((ch) => ch.beats.includes(b));
    const state = { ...initialState(), chapter: c, beat: CAFE.chapters[c].beats.indexOf(b) };
    assert.equal(caption(CAFE, state, state, 'x', { has3d: false }).shown, b.sayWithout3d);
    assert.equal(caption(CAFE, state, state, 'x', { has3d: true }).shown, b.say);
  }
});

test('shouldPause: a tap or a key pauses play mode; a scroll does not, and neither do the steering controls', () => {
  // touch: only a tap (lifted where it went down) pauses; a scroll moves or is cancelled by the browser
  assert.equal(shouldPause({ pointerType: 'touch', phase: 'down' }), false, 'touch down: could be a scroll');
  assert.equal(shouldPause({ pointerType: 'touch', phase: 'up', moved: 3 }), true, 'touch tap');
  assert.equal(shouldPause({ pointerType: 'touch', phase: 'up', moved: 40 }), false, 'touch drag or scroll');
  assert.equal(shouldPause({ pointerType: 'touch', phase: 'up', moved: 0, cancelled: true }), false, 'browser took it as a scroll');
  // mouse and pen pause as they go down, not again on the way up
  assert.equal(shouldPause({ pointerType: 'mouse', phase: 'down' }), true);
  assert.equal(shouldPause({ pointerType: 'pen', phase: 'down' }), true);
  assert.equal(shouldPause({ pointerType: 'mouse', phase: 'up', moved: 0 }), false);
  // Back, Next, Play / Pause and the rail steer the story themselves
  for (const pointerType of ['mouse', 'touch']) for (const phase of ['down', 'up']) assert.equal(shouldPause({ pointerType, phase, targetIsSteer: true }), false);
  // keys that only scroll the page
  for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp', 'Home', 'End', ' ']) {
    assert.equal(shouldPause({ key }), false, `${key} on the page`);
    assert.equal(shouldPause({ key, focusOnControl: true }), true, `${key} on a control in the story`);
  }
  // keys on a steering control: activate it, move along the controls, or (rail) pick a chapter
  for (const key of ['Enter', ' ', 'Tab', 'ArrowRight', 'Home']) assert.equal(shouldPause({ key, targetIsSteer: true, focusOnControl: true }), false, key);
  // Shift held for Shift+Tab, and other bare modifiers, do nothing by themselves
  for (const key of ['Shift', 'Control', 'Alt', 'Meta']) assert.equal(shouldPause({ key, targetIsSteer: true, focusOnControl: true }), false, key);
  // any other key pauses
  for (const [key, where] of [['Enter', {}], ['Tab', {}], ['Escape', { targetIsSteer: true }], ['a', {}], ['Enter', { focusOnControl: true }]]) {
    assert.equal(shouldPause({ key, ...where }), true, `${key} ${JSON.stringify(where)}`);
  }
  // focus arriving on something in the story (Tab from Next into the phone) pauses; on a steering control it does not
  assert.equal(shouldPause({ focus: true }), true);
  assert.equal(shouldPause({ focus: true, targetIsSteer: true }), false);
});

test('playControl: Play, Pause, Resume after an interruption (even on chapter 7), Restart only when the story ended', () => {
  const at = (chapter, extra = {}) => playControl({ playing: false, interrupted: false, chapter, last: 7, ...extra });
  assert.equal(at(0), 'play');
  assert.equal(at(3), 'play');
  assert.equal(at(3, { playing: true }), 'pause');
  assert.equal(at(7, { playing: true }), 'pause');
  assert.equal(at(3, { interrupted: true }), 'resume');
  assert.equal(at(7, { interrupted: true }), 'resume');
  assert.equal(at(0, { interrupted: true }), 'play', 'nothing to resume on the start screen');
  assert.equal(at(7), 'restart');
});

test('the dish rows are whole buttons, at least 44 px high', () => {
  const css = read('demos/growth/growth.css');
  assert.match(css, /\.dish-pick\s*\{[^}]*width:\s*100%[^}]*\}/);
  assert.match(css, /\.dish-pick\s*\{[^}]*min-height:\s*44px[^}]*\}/);
});

// ---- Task 4: the Growth Kit and the links into the story ----
import { tierOnePackages } from './contact-rules.mjs';

test('Growth Kit is a Tier 1 package on both pages at RM 8,800', () => {
  const price = `RM ${CAFE.kit.price.toLocaleString('en-US')}`;
  assert.equal(price, 'RM 8,800');
  for (const p of ['index.html', 'small-business.html']) {
    assert.deepEqual(tierOnePackages(read(p)).at(-1), { name: 'Growth Kit', price }, p);
  }
});

test('small-business links to the story', () => {
  const root = parse(read('small-business.html'));
  assert.ok(root.querySelector('a[href="demos/growth/"]'), 'no link');
  assert.ok(root.querySelector('iframe[src="demos/growth/"]'), 'no preview');
});

test('café links to the story', () => {
  assert.ok(parse(read('demos/cafe/index.html')).querySelector('a[href="../growth/"]'));
});

// ---- Task 4 fix round 1 ----
const days = (n, unit) => n * (unit === 'weeks' ? 7 : 1);
const label = (n, unit) => `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
function deliverySpan(html) {
  const spans = parse(html).querySelectorAll('article[data-tier1] p.mono-label')
    .map((p) => p.text.trim().match(/^(\d+)–(\d+) (days|weeks) delivery$/)).filter(Boolean)
    .map((m) => ({ lo: days(+m[1], m[3]), hi: days(+m[2], m[3]), loT: [+m[1], m[3]], hiT: [+m[2], m[3]] }));
  assert.equal(spans.length, 8);
  const lo = spans.reduce((a, b) => (b.lo < a.lo ? b : a)), hi = spans.reduce((a, b) => (b.hi > a.hi ? b : a));
  return `${label(...lo.loT)}–${label(...hi.hiT)}`;
}

test('"Live in" readout and delivery mentions match the longest and shortest Tier 1 delivery', () => {
  const sb = read('small-business.html');
  const span = deliverySpan(sb);
  assert.equal(span, '3 days–6 weeks');
  const readout = parse(sb).querySelectorAll('.readout div').find((d) => d.querySelector('dt')?.text.trim() === 'Live in');
  assert.equal(readout.querySelector('dd').text.trim(), span);
  assert.equal(deliverySpan(read('index.html')), span);
  assert.doesNotMatch(read('index.html') + sb, /(?<!\d)5–21 days/);
});

test('the Growth Kit card says what it costs on its own and that the price is introductory', () => {
  for (const p of ['index.html', 'small-business.html']) {
    const card = parse(read(p)).querySelectorAll('article[data-tier1]').at(-1);
    assert.match(card.text, /RM 13,000/, p);
    assert.match(card.text, /first 3 clients/, p);
    assert.equal(card.querySelector('.headline').text.trim(), 'RM 8,800', p);
    assert.ok(!card.querySelectorAll('.headline').some((h) => /13,000/.test(h.text)), p);
  }
});

test('the story button carries the arrow and every new-tab link is noreferrer', () => {
  const root = parse(read('small-business.html'));
  const btn = root.querySelector('a[aria-label^="Open the story"]');
  assert.match(btn.text, /Open the story ↗/);
  for (const p of ['index.html', 'small-business.html']) {
    for (const a of parse(read(p)).querySelectorAll('a[href="demos/growth/"]')) assert.equal(a.getAttribute('rel'), 'noopener noreferrer', p);
  }
});

// ---- final whole-branch review fixes ----
test('cleanName keeps real names whole: curly apostrophes, vowel signs, composed or not', () => {
  assert.equal(cleanName('Ah Seng’s Kopi'), "Ah Seng's Kopi"); // iOS Smart Punctuation types ’
  assert.equal(cleanName('‘Kopi’ Corner'), "'Kopi' Corner");
  assert.equal(cleanName('காபி கடை'), 'காபி கடை'); // Tamil: the vowel signs are combining marks
  assert.equal(cleanName('ਸਿੰਘ ਕੈਫ਼ੇ'), 'ਸਿੰਘ ਕੈਫ਼ੇ'.normalize('NFC'));
  assert.equal(cleanName('Café Lumière'), 'Café Lumière');
  assert.equal(cleanName('Café'), cleanName('Café'));
});

test('cleanName: combining marks stay small (at most 3 on a letter) and never stand alone', () => {
  assert.equal(cleanName(`K${'̶̷̸'.repeat(10)}opi`), 'K̶̷̸opi');
  assert.equal(cleanName(' ́̂Kopi'), 'Kopi');
  assert.equal(cleanName('́́'), 'Kopi Contoh');
  assert.equal(cleanName('Kopi ☕️'), 'Kopi', 'the emoji goes, and its variation selector with it');
});

test('cleanName cuts at 30 letters, never inside a letter or a surrogate pair', () => {
  assert.equal(cleanName('b'.repeat(31)), 'b'.repeat(30));
  assert.equal([...cleanName('Kopi '.repeat(12))].length, 29, 'cut at 30, then the trailing space trimmed');
  const wide = cleanName(`${'a'.repeat(29)}𠀀bc`); // 𠀀 is one letter in two UTF-16 units
  assert.equal(wide, `${'a'.repeat(29)}𠀀`);
  assert.ok(wide.isWellFormed());
  assert.equal(cleanName('கா'.repeat(31)), 'கா'.repeat(30), 'the 30th letter keeps its vowel sign');
  for (const raw of ['☕☕ Kopi ☕', `${'x'.repeat(28)}👨‍👩‍👧 Kopi`, '🇲🇾 Kopi', `${'y'.repeat(29)}😀😀`]) {
    const out = cleanName(raw);
    assert.ok(out.isWellFormed(), raw);
    assert.doesNotMatch(out, /\p{Extended_Pictographic}|\p{Regional_Indicator}|‍|️/u, raw);
  }
});

test('cleanName still strips markup, quotes, $ and control characters', () => {
  assert.equal(cleanName('<img src=x onerror=alert(1)>'), 'img srcx onerroralert1');
  assert.equal(cleanName('"Kopi" $5 <b>Co</b>'), 'Kopi 5 bCob');
  assert.equal(cleanName('Kopi\u0000‮ Contoh​'), 'Kopi Contoh');
  assert.equal(cleanName('Kopi\nContoh\t'), 'Kopi Contoh');
  assert.equal(cleanName(''), 'Kopi Contoh');
  assert.equal(cleanName(null), 'Kopi Contoh');
});

test('every RM amount in a chapter tag is the price of one of its parts', () => {
  let amounts = 0;
  for (const ch of CAFE.chapters) {
    const prices = (ch.tag?.parts ?? []).map((p) => p.price);
    for (const m of (ch.tag?.text ?? '').matchAll(/RM\s*([\d,]+(?:\.\d+)?)(k?)/gi)) {
      const amount = Number(m[1].replaceAll(',', '')) * (m[2] ? 1000 : 1);
      assert.ok(prices.includes(amount), `${ch.id}: "${m[0]}" is not the price of a part (${prices.join(', ') || 'none'})`);
      amounts++;
    }
  }
  assert.equal(amounts, 4);
});

test('order numbers follow the order count: K-1044 is the 95th order this week, so the next is K-1045', async () => {
  const offsets = new Set();
  CAFE.chapters.forEach((ch, c) => ch.beats.forEach((b, j) => {
    const no = /K-(\d{4})/.exec(b.event ?? '')?.[1];
    if (no) offsets.add(Number(no) - countersAt(CAFE, c, j).orders);
  }));
  assert.deepEqual([...offsets], [1044 - 95]);
  const { chatStep } = await import('../../demos/growth/screens.js');
  const c = CAFE.chapters.findIndex((ch) => ch.id === 'back');
  assert.match(chatStep(CAFE, c, CAFE.chapters[c].beats.length - 1).add.map((x) => x.text).join('\n'), /order K-1045,/);
});

test("the site's Chinese menu uses everyday names, and the toast matches the headline", () => {
  const zh = (id) => CAFE.site.menuNames[id].zh;
  assert.equal(zh('flat-white'), '澳白');
  assert.equal(zh('kaya-toast'), '咖椰牛油吐司');
  assert.ok(CAFE.site.headline.zh.includes('咖椰吐司'));
});

test('a double-click on a choice moves the story once: the second click of it is ignored', async () => {
  const { pickButton } = await import('../../demos/growth/screens.js');
  const saved = globalThis.document;
  globalThis.document = {
    createElement: (tag) => ({ tag, className: '', listeners: {}, set textContent(v) { this.text = v; }, setAttribute() {}, append() {},
      addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } }),
  };
  try {
    let picked = 0;
    let others = 0;
    const on = pickButton("That's all", true, () => picked++, () => others++);
    const off = pickButton('Add something else', false, () => picked++, () => others++);
    const click = (b, detail) => b.listeners.click.forEach((f) => f({ type: 'click', detail }));
    click(on, 1);
    click(on, 2); // the second click of a double-click, landing on the next question's button
    click(on, 3);
    click(on, 0); // Enter or Space on the button
    assert.equal(picked, 2);
    click(off, 1);
    click(off, 2);
    assert.equal(others, 2, 'the other buttons only say what she taps instead');
  } finally {
    globalThis.document = saved;
  }
});

test('ember is never text on paper: the rule, and the main pages', async () => {
  const { emberTextOnPaper } = await import('./ember-text.mjs');
  const found = (html) => emberTextOnPaper(parse(html)).length;
  assert.equal(found('<section class="surface-paper"><div><span class="tag self-start text-ember">Best value</span></div></section>'), 1);
  assert.equal(found('<section class="surface-paper"><div class="surface-ink viewfinder"><a class="mono-label text-ember">Book</a></div></section>'), 0, 'an ink panel on paper');
  assert.equal(found('<section class="surface-ink"><p class="mono-label text-ember">Step 01</p></section>'), 0, 'ember on ink');
  assert.equal(found('<section class="surface-paper"><span class="h-1.5 w-1.5 bg-ember"></span><article class="border-t-2 border-ember">x</article></section>'), 0, 'ember dots and borders');
  for (const p of ['index.html', 'small-business.html', 'ai-ads.html', '3d-4d.html', 'interactive-3d.html', 'physical-ai.html', '404.html']) {
    assert.deepEqual(emberTextOnPaper(parse(read(p))), [], p);
  }
  assert.match(read('scripts/check.mjs'), /emberTextOnPaper\(root\)/, 'the site check runs the rule on the main pages');
});

const growthCss = () => read('demos/growth/growth.css');
const rule = (css, sel) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').map((s) => s.trim()).includes(sel)).map((m) => m[2]).join(';');

test('long café names wrap in the feed and the chat instead of being cut off', () => {
  const css = growthCss();
  for (const sel of ['.feed-name', '.chat-name', '.feed-caption']) assert.match(rule(css, sel), /overflow-wrap:\s*anywhere/, sel);
  for (const sel of ['.feed-top > div', '.chat-top > div']) assert.match(rule(css, sel), /min-width:\s*0/, sel);
});

test('phones: the language switch and the feed chips are 40 px taps; the nudged language is filled, not only ringed in ember', () => {
  const css = growthCss();
  for (const sel of ['.site-langs button', '.chips button']) {
    const px = [...rule(css, sel).matchAll(/min-height:\s*(\d+)px/g)].map((m) => Number(m[1]));
    assert.ok(px.some((n) => n >= 40), `${sel}: min-height ${px.join(', ') || 'none'}`);
  }
  const nudged = rule(css, ".site-langs button[data-choice]");
  assert.match(nudged, /background:\s*var\(--kaya\)/);
  assert.match(nudged, /box-shadow:[^;]*var\(--kaya-deep\)/);
});

test('wide screens: the rail and the controls stay under the banner, and the phone fits the space left', () => {
  const css = growthCss();
  const page = parse(read(PAGE));
  const deck = page.querySelector('.deck');
  assert.ok(deck?.querySelector('#rail') && deck.querySelector('.controls #say'), 'rail, controls and caption share one sticky block');
  const wide = css.slice(css.indexOf('@media (min-width: 900px)'));
  assert.match(rule(wide, '.deck'), /position:\s*sticky/);
  assert.match(rule(wide, '.deck'), /top:\s*var\(--banner-h/);
  assert.match(rule(wide, '.phone'), /height:\s*min\(740px,\s*calc\(100svh - /);
  assert.match(rule(wide, '.phone'), /min-height:\s*(4[4-9]\d|5[0-2]\d)px/); // 1366 × 650: the phone fits under the block
  assert.match(rule(css, '.deck'), /display:\s*contents/, 'phones keep their sticky controls as they are');
});
