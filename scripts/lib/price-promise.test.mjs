// The site promises: No "starting from" prices — every product has a real number.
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

// The Service nodes followed their cards off the home page: Tier 1 to small-business.html, Tier 2 to factories.html.
test('small-business and factories: the structured-data offers match the prices on the cards', () => {
  let total = 0;
  for (const page of ['small-business.html', 'factories.html']) {
    const root = parse(read(page));
    // A package card's name is its h3 (small-business) or h4 (factories); its price is its first .headline.
    const cards = root.querySelectorAll('article').filter((a) => a.querySelector('.headline') && a.querySelector('h3, h4'));
    const services = [];
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (node && typeof node === 'object') {
        if (node['@type'] === 'Service' && node.offers) services.push(node);
        Object.values(node).forEach(walk);
      }
    };
    for (const s of root.querySelectorAll('script[type="application/ld+json"]')) walk(JSON.parse(s.text));
    total += services.length;
    for (const service of services) {
      const card = cards.find((a) => service.name.startsWith(a.querySelector('h3, h4').text.trim()));
      assert.ok(card, `${page}: no card for "${service.name}"`);
      const spec = service.offers.priceSpecification ?? service.offers;
      const data = spec.price !== undefined ? [spec.price] : [spec.minPrice, spec.maxPrice];
      assert.deepEqual(data, amounts(card.querySelector('.headline').text.trim()), `${page}: ${service.name}`);
    }
  }
  assert.ok(total >= 5, `only ${total} services with offers`);
});

test('home: no Service nodes left (they live with their cards)', () => {
  const root = parse(read('index.html'));
  const types = root.querySelectorAll('script[type="application/ld+json"]').flatMap((s) => [...s.text.matchAll(/"@type":\s*"(\w+)"/g)].map((m) => m[1]));
  assert.ok(!types.includes('Service'), types.join(', '));
});
