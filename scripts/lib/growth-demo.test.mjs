import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import {
  initialState, advanceBeat, goToChapter, play, pause, tick, countersAt,
  cleanName, fillName, money, count, parseHash, toHash,
} from '../../demos/growth/story.js';
import { CAFE } from '../../demos/growth/cafe.js';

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
