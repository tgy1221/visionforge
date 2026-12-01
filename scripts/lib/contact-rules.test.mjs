import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPhoneNumbers, tierOnePackages } from './contact-rules.mjs';

test('tel and wa.me links are phone numbers', () => {
  assert.deepEqual(
    findPhoneNumbers('<a href="tel:+60123456789">Call</a><a href="https://wa.me/60123456789">WA</a>'),
    ['tel:+60123456789', 'https://wa.me/60123456789'],
  );
});

test('Malaysian mobile numbers in text are found', () => {
  assert.deepEqual(findPhoneNumbers('<p>Call 012-345 6789 or +60 11 2345 6789</p>'), ['012-345 6789', '+60 11 2345 6789']);
});

test('prices, ranges, the WhatsApp package and scripts are not phone numbers', () => {
  assert.deepEqual(
    findPhoneNumbers(
      '<p>RM 1,500 · 5–21 days · RM 40k–120k · WhatsApp AI Assistant</p><script>const t = 0123456789;</script>',
    ),
    [],
  );
});

test('tier one packages are read from marked cards', () => {
  const html =
    '<article data-tier1><p class="headline text-2xl">RM 1,500</p><h4>Corporate Landing Page</h4></article><article><h4>Other</h4></article>';
  assert.deepEqual(tierOnePackages(html), [{ name: 'Corporate Landing Page', price: 'RM 1,500' }]);
});
