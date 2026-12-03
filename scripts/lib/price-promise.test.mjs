// The home page promises: No "starting from" prices — every product has a real number.
// Home and the small-business page keep that promise, in the visible copy and in the share texts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

for (const page of ['index.html', 'small-business.html']) {
  test(`${page}: no "from RM" price anywhere`, () => {
    const root = parse(read(page));
    const meta = (sel) => root.querySelector(sel).getAttribute('content');
    for (const [where, text] of [
      ['visible text', root.querySelector('body').text.replace(/\s+/g, ' ')],
      ['meta description', meta('meta[name="description"]')],
      ['og:description', meta('meta[property="og:description"]')],
    ]) {
      assert.doesNotMatch(text, /\bfrom RM/i, where);
    }
  });
}

// "RM 40k–120k" → [40000, 120000]; "RM 1,500" → [1500]; "RM 3k–5k / unit" → [3000, 5000].
const amounts = (price) => {
  const m = price.match(/^RM ([\d,]+k?)(?:–([\d,]+k?))?/);
  assert.ok(m, `"${price}" is not a fixed price or range`);
  return [m[1], m[2]].filter(Boolean).map((s) => Number(s.replace(/[,k]/g, '')) * (s.endsWith('k') ? 1000 : 1));
};

test('home: the structured-data offers match the prices on the cards', () => {
  const root = parse(read('index.html'));
  const cards = root.querySelectorAll('article').filter((a) => a.querySelector('.headline') && a.querySelector('h4'));
  const services = [];
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node && typeof node === 'object') {
      if (node['@type'] === 'Service' && node.offers) services.push(node);
      Object.values(node).forEach(walk);
    }
  };
  for (const s of root.querySelectorAll('script[type="application/ld+json"]')) walk(JSON.parse(s.text));
  assert.ok(services.length >= 5, `only ${services.length} services with offers`);
  for (const service of services) {
    const card = cards.find((a) => service.name.startsWith(a.querySelector('h4').text.trim()));
    assert.ok(card, `no card for "${service.name}"`);
    const spec = service.offers.priceSpecification ?? service.offers;
    const data = spec.price !== undefined ? [spec.price] : [spec.minPrice, spec.maxPrice];
    assert.deepEqual(data, amounts(card.querySelector('.headline').text.trim()), service.name);
  }
});
