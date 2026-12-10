import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reply } from '../../demos/clinic/chat.js';

test('answers opening hours', () => assert.match(reply('what time do you open?'), /open/i));
test('answers booking', () => assert.match(reply('Can I book an appointment'), /book/i));
test('price questions get no RM figure and an offer to book', () => {
  for (const q of ['how much is whitening', 'berapa harga cuci gigi', 'price for fillings', 'whitening cost', 'How much is a scaling and polishing?']) {
    const t = reply(q);
    assert.doesNotMatch(t, /RM\s?\d/, q);
    assert.match(t, /before any treatment/, q);
    assert.match(t, /book/i, q);
  }
});
test('unknown questions fall back to email, never invent facts', () => assert.match(reply('do you sell cars'), /email/i));
test('empty input gets a prompt, not an error', () => assert.match(reply('   '), /ask/i));

// ---- review fixes: answer the right question, invent nothing ----
test('pain wins over opening hours', () => assert.match(reply('I have a toothache, are you open now?'), /pain/i));
test('"sometimes" is not "time"; bleeding gums are a pain/urgent case', () => assert.match(reply('sometimes my gums bleed'), /pain|same day/i));
test('children are covered by the services answer', () => assert.match(reply('Do you treat children?'), /children/i));
test('no facts the page does not state', () => {
  assert.doesNotMatch(reply('what services do you have'), /brace/i);
  assert.doesNotMatch(reply('where are you'), /parking/i);
});

// ---- review fixes: same two misreads as the WhatsApp clinic bot ----
test('"does whitening hurt" is a question for the clinic, not a pain emergency', () => {
  for (const q of ['does whitening hurt', 'Hi, does whitening hurt?', 'will a filling hurt', 'whitening hurts?', 'How painful is whitening?']) {
    assert.doesNotMatch(reply(q), /Sorry you're in pain|hospital/, q);
    assert.match(reply(q), /dentists can answer that/i, q);
    assert.match(reply(q), /email/i, q);
  }
});
test('real pain is still pain, even phrased as a question', () => {
  for (const q of ['my tooth hurts', 'can you help, my tooth hurts', 'are you open today, im in pain', 'my tooth is hurting', 'hurt']) {
    assert.match(reply(q), /Sorry you're in pain/, q);
  }
});
test('"closest" is not opening hours, "closes" is', () => {
  assert.doesNotMatch(reply('which is your closest branch'), /Monday to Saturday/);
  assert.match(reply('u closes at 6?'), /Monday to Saturday/);
  assert.match(reply('what time do you close'), /Monday to Saturday/);
});

test('Malay pain words get the pain reply; a Malay treatment question goes to the dentists', () => {
  for (const q of ['gigi saya sakit', 'gusi berdarah', 'gigi bengkak']) assert.match(reply(q), /Sorry you're in pain/, q);
  assert.doesNotMatch(reply('whitening sakit tak?'), /Sorry you're in pain|hospital/);
  assert.match(reply('whitening sakit tak?'), /dentists/);
});

test('"close to" and "near" ask where the clinic is, not when it opens', () => {
  for (const q of ['is it close to the LRT?', 'are you near Sunway?']) {
    assert.match(reply(q), /Taman Contoh/, q);
    assert.doesNotMatch(reply(q), /Monday to Saturday/, q);
  }
});

// ---- browser-check fixes ----
test('a language question names the dentist who speaks it', () => {
  assert.match(reply('is there a dentist who speaks 中文?'), /^Dr\. Wei Ling speaks 中文\. For another language, please email hello@example\.com\.$/);
  assert.match(reply('anyone speak mandarin?'), /^Dr\. Wei Ling speaks 中文\./);
  assert.match(reply('do you have a Tamil speaking dentist'), /^Dr\. Ravi speaks Tamil\. For another language/);
  const bm = reply('boleh cakap bahasa melayu?');
  assert.match(bm, /Dr\. Aina/);
  assert.match(bm, /Dr\. Ravi/);
  assert.match(reply('which dentist speaks english'), /Dr\. Aina.*speak English/);
});
test('a language question with no language named keeps the full list', () => {
  const a = reply('what languages do you speak?');
  for (const n of ['Dr. Aina speaks BM, English', 'Dr. Wei Ling speaks English, BM, 中文', 'Dr. Ravi speaks English, BM, Tamil']) assert.ok(a.includes(n), n);
});
test('"is it safe / suitable" goes to the dentists; pain still wins', () => {
  const clinical = reply('does whitening hurt');
  for (const q of ['is whitening safe for me?', 'any side effects of whitening', 'is a filling suitable for a child', 'whitening selamat tak?']) {
    assert.equal(reply(q), clinical, q);
  }
  assert.match(reply('is it safe, my gum is bleeding'), /^Sorry you're in pain/);
});

// ---- round 2: the safety entry needs something dental in the question ----
test('safety words count only with a dental word', () => {
  const clinical = reply('does whitening hurt');
  for (const q of ['is whitening safe for me?', 'is scaling safe for my child', 'is it safe for my gigi', 'are braces suitable for me']) assert.equal(reply(q), clinical, q);
  assert.notEqual(reply('selamat pagi'), clinical);
  assert.notEqual(reply('is the car park safe at night?'), clinical);
  assert.match(reply('is the car park safe at night?'), /park/i);
  assert.match(reply('is it safe, my gum is bleeding'), /^Sorry you're in pain/);
});
