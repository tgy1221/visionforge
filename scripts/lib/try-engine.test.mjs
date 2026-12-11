// The try-it demo's answer engine: it quotes the owner's own lines and never says what the text does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  answer, splitLines, clip, LIMITS,
  FROM, NOT_FOUND, HANDOVER, ALSO_HANDOVER, EMPTY, PROMPT, noPrice,
} from '../../demos/try/engine.js';

const MENU = `Kopi Contoh
Drinks:
- Kopi O RM3.50
- Kopi Ais RM4.20
- Teh Tarik 4.00
Food:
• Nasi lemak ayam  RM 9.90 🍗
• Roti bakar kaya   5.00
Open Mon, Wed–Fri 7.30am–6pm
Sat & Sun 8am–8pm
Closed on Tuesday
Jalan Contoh 3, Taman Contoh
We take cash, cards and DuitNow
Catering available, ask us`;

// Three menus as owners type them in a phone note: odd spacing, bullets, emoji, "RM15", "-RM8", "2.50", a bare "20".
const HAWKER = `Ah Contoh Char Kuey Teow 🍜
CKT biasa RM8
CKT special (udang besar) RM15
Teh ais 2.50
Buka 6pm - 12am, tutup hari Isnin
Lot 5, Medan Selera Taman Contoh`;
const LAUNDRY = `Dobi Contoh   Self service laundry
* Wash 10kg - RM5
* Wash 18kg -RM8
*Dry 15 min RM 2
Open daily   7am to 11pm
No 12 Jalan Contoh 7`;
const NAILS = `Kuku Contoh Nail Studio 💅
Gel manicure ........ RM 60
Gel pedicure ........ RM 75
Remove gel 20
Walk-in welcome, booking preferred
Payment: cash / TNG / card`;
const CLINIC = `Whitening
Fillings
Toothache? Book the same day`;
const BAKER = `Chocolate cake 1kg RM 120
Order 3 days ahead
Deposit 50%, non-refundable`;

const line = (text, i) => splitLines(text)[i].text;
const first = (text, q) => {
  const r = answer(text, q);
  assert.ok(r.lines.length, `${q}: no line quoted (${r.kind}: ${r.text})`);
  return line(text, r.lines[0]);
};
const quoted = (r) => [...r.text.matchAll(/“([^”]*)”/g)].map((m) => m[1]);

test('clip: 20,000 characters, then 400 lines', () => {
  assert.deepEqual(LIMITS, { chars: 20000, lines: 400 });
  const long = clip('a'.repeat(25000));
  assert.equal(long.text.length, 20000);
  assert.equal(long.cut, true);
  const many = clip(Array.from({ length: 450 }, (_, i) => `line ${i}`).join('\n'));
  assert.equal(splitLines(many.text).length, 400);
  assert.equal(many.cut, true);
  assert.deepEqual(clip(MENU), { text: MENU, cut: false });
});

test('splitLines: blank lines dropped, headings carried', () => {
  const lines = splitLines(MENU);
  assert.equal(lines.length, 14);
  assert.equal(lines[1].text, 'Drinks:');
  assert.equal(lines[1].heading, null);
  assert.equal(lines[2].text, '- Kopi O RM3.50');
  assert.equal(lines[2].heading, 'Drinks');
  assert.equal(lines[7].heading, 'Food');
  assert.equal(lines[8].text, 'Open Mon, Wed–Fri 7.30am–6pm');
  assert.equal(lines[8].heading, null);
  const plain = splitLines('Drinks:\nKopi O 3.50\nTeh 3.00\n\nOpen 8am');
  assert.deepEqual(plain.map((l) => l.heading), [null, 'Drinks', 'Drinks', null]);
  assert.equal(splitLines('\n  \nHello  \n').length, 1);
});

test('price: berapa / how much / harga', () => {
  assert.equal(first(MENU, 'how much is kopi o'), '- Kopi O RM3.50');
  assert.equal(first(MENU, 'berapa harga teh tarik'), '- Teh Tarik 4.00');
  assert.equal(first(MENU, 'kopi ais price?'), '- Kopi Ais RM4.20');
  assert.equal(answer(MENU, 'how much is kopi o').kind, 'answer');
});

test('hours, including Malay and day ranges', () => {
  const r = answer(MENU, 'pukul berapa buka');
  assert.equal(r.kind, 'answer');
  for (const q of quoted(r)) assert.doesNotMatch(q, /RM/, 'an hours question quotes no price line');
  assert.equal(first(MENU, 'are you open on thursday'), 'Open Mon, Wed–Fri 7.30am–6pm');
  assert.equal(first(MENU, 'buka hari selasa?'), 'Closed on Tuesday');
  assert.equal(first(MENU, 'open on sunday?'), 'Sat & Sun 8am–8pm');
});

test('where and payment', () => {
  assert.equal(first(MENU, 'where are you'), 'Jalan Contoh 3, Taman Contoh');
  assert.equal(first(MENU, 'boleh bayar guna kad?'), 'We take cash, cards and DuitNow');
});

test('heading words count for the lines under them', () => {
  const r = answer(MENU, 'what drinks do you have');
  assert.equal(r.kind, 'answer');
  for (const i of r.lines) assert.equal(splitLines(MENU)[i].heading, 'Drinks');
});

test('not found', () => {
  for (const q of ['do you have wifi?', 'can I bring my dog?', 'how much is the durian?']) {
    assert.deepEqual(answer(MENU, q), { kind: 'notfound', text: NOT_FOUND, lines: [] }, q);
  }
});

test('price without a price', () => {
  const i = splitLines(MENU).findIndex((l) => l.text === 'Catering available, ask us');
  assert.deepEqual(answer(MENU, 'how much is catering?'), { kind: 'answer', text: noPrice('Catering available, ask us'), lines: [i] });
  assert.equal(noPrice('X'), 'Your text mentions “X” but gives no price.');
});

test('medical and legal hand over first, quoting nothing', () => {
  for (const q of ['my tooth hurts, what medicine?', 'is whitening safe when pregnant?', 'can I sue you?', 'sakit gigi, makan ubat apa?']) {
    assert.deepEqual(answer(CLINIC, q), { kind: 'handover', text: HANDOVER, lines: [] }, q);
  }
});

test('refund and complaint: quote, then hand over', () => {
  const r = answer(BAKER, 'can I get my deposit back?');
  assert.equal(r.kind, 'handover');
  assert.deepEqual(r.lines, [2]);
  assert.ok(r.text.startsWith(FROM));
  assert.ok(r.text.endsWith(ALSO_HANDOVER));
  assert.deepEqual(answer(MENU, 'I want a refund'), { kind: 'handover', text: HANDOVER, lines: [] });
  assert.equal(answer(MENU, 'I want to make a complaint').kind, 'handover');
});

test('words that look like hand-over or hours words', () => {
  assert.equal(answer(MENU, 'selamat pagi').kind, 'prompt');
  assert.notEqual(answer(MENU, 'is it safe to park here?').kind, 'handover');
  assert.notEqual(answer(MENU, 'do you sell paint?').kind, 'handover');
  const hours = new Set([8, 9, 10]);
  for (const i of answer(MENU, 'stuck in a traffic jam, are you near the LRT?').lines) assert.ok(!hours.has(i), `quoted hours line ${i}`);
});

test('greetings, blanks and no text', () => {
  for (const q of ['hi', 'terima kasih', '   ', 'Hello!']) assert.deepEqual(answer(MENU, q), { kind: 'prompt', text: PROMPT, lines: [] }, q);
  assert.deepEqual(answer('', 'how much'), { kind: 'empty', text: EMPTY, lines: [] });
  assert.deepEqual(answer('\n \n', 'how much'), { kind: 'empty', text: EMPTY, lines: [] });
});

test('Chinese: basic pair matching', () => {
  assert.equal(first('咖啡 RM 3.50\n奶茶 RM 4.00', '咖啡多少钱'), '咖啡 RM 3.50');
});

test('phone-note menus: odd spacing, bullets, emoji, RM3.50 and 3.50', () => {
  assert.equal(first(HAWKER, 'berapa ckt special'), 'CKT special (udang besar) RM15');
  assert.equal(first(HAWKER, 'isnin buka tak?'), 'Buka 6pm - 12am, tutup hari Isnin');
  assert.equal(first(HAWKER, 'where are you'), 'Lot 5, Medan Selera Taman Contoh');
  assert.equal(first(HAWKER, 'teh ais how much'), 'Teh ais 2.50');
  assert.equal(first(LAUNDRY, 'how much to wash 18kg'), '* Wash 18kg -RM8');
  assert.equal(first(LAUNDRY, 'what time do you close'), 'Open daily   7am to 11pm');
  assert.equal(first(LAUNDRY, 'open on sunday?'), 'Open daily   7am to 11pm');
  assert.equal(first(LAUNDRY, 'how much to dry clothes?'), '*Dry 15 min RM 2');
  assert.equal(first(NAILS, 'gel pedicure how much'), 'Gel pedicure ........ RM 75');
  assert.equal(answer(NAILS, 'remove gel how much').kind, 'answer');
  assert.equal(first(NAILS, 'remove gel how much'), 'Remove gel 20');
  assert.equal(first(NAILS, 'can I walk in?'), 'Walk-in welcome, booking preferred');
  assert.equal(first(NAILS, 'can pay by card?'), 'Payment: cash / TNG / card');
});

test('never says what the text does not', () => {
  const cases = [
    [MENU, ['how much is kopi o', 'berapa harga teh tarik', 'kopi ais price?', 'pukul berapa buka', 'are you open on thursday',
      'buka hari selasa?', 'open on sunday?', 'where are you', 'boleh bayar guna kad?', 'what drinks do you have', 'how much is catering?',
      'how much?', 'what are your opening hours?', 'do you deliver?', 'how do I pay?', 'I want a refund', 'is it safe to park here?']],
    [HAWKER, ['berapa ckt special', 'isnin buka tak?', 'where are you', 'teh ais how much', 'how much?']],
    [LAUNDRY, ['how much to wash 18kg', 'what time do you close', 'open on sunday?', 'how much to dry clothes?', 'how much?']],
    [NAILS, ['gel pedicure how much', 'remove gel how much', 'can I walk in?', 'can pay by card?', 'how much?']],
    [CLINIC, ['how much is whitening?', 'can I book today?']],
    [BAKER, ['can I get my deposit back?', 'how much is the chocolate cake?', 'how many days to order?']],
  ];
  for (const [text, qs] of cases) {
    const lines = splitLines(text);
    for (const q of qs) {
      const r = answer(text, q);
      for (const i of r.lines) assert.ok(Number.isInteger(i) && i >= 0 && i < lines.length, `${q}: bad index ${i}`);
      const said = quoted(r);
      assert.deepEqual(said, r.lines.map((i) => lines[i].text), `${q}: quotes are not the cited lines`);
      for (const n of r.text.match(/\d+(?:[.,]\d+)?/g) ?? []) {
        assert.ok(said.some((s) => s.includes(n)), `${q}: "${n}" is not on a quoted line`);
      }
      assert.ok(r.lines.length <= 7, `${q}: more than seven lines`);
    }
  }
});

test('"Open 24 hours" answers an hours question', () => {
  assert.equal(first('Kedai Contoh\nOpen 24 hours\nCash only', 'what time do you open?'), 'Open 24 hours');
});
