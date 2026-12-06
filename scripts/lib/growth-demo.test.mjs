import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import {
  initialState, advanceBeat, goToChapter, play, pause, tick, countersAt, settle,
  cleanName, fillName, money, count, parseHash, toHash,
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
const SCRIPTS = ['demos/growth/screens.js', 'demos/growth/ui.js'];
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
  assert.ok(saved.includes(chiffon) && saved.includes('K-1051') && beats.at(-1).event.includes(chiffon));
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
