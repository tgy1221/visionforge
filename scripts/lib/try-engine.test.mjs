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
  assert.equal(noPrice('X'), 'Your text mentions “X” but I can\'t find its price.');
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

// ---- Final review fixes ----
test('C2: a price question never takes the price from a different item', () => {
  const cakes = 'Chocolate cake (1kg) RM 80\nChocolate cake 2kg: by order, please message us';
  assert.deepEqual(answer(cakes, 'how much is a 2kg chocolate cake?'),
    { kind: 'answer', text: noPrice('Chocolate cake 2kg: by order, please message us'), lines: [1] });
  const kopi = 'Kopi O RM 3.50\nKopi O ais sold out today\nKopi O kosong RM 3.00';
  assert.deepEqual(answer(kopi, 'how much is kopi o ais?'), { kind: 'answer', text: noPrice('Kopi O ais sold out today'), lines: [1] });
  assert.equal(answer('Kopi O RM 3.50\nIced lemon tea RM 4.00', 'how much is iced coffee?').kind, 'notfound');
});

test('I1: a 20,000-character line with no breaks answers quickly', () => {
  const t0 = performance.now();
  answer('咖啡'.repeat(10000), '多少钱?');
  answer('word '.repeat(4000), 'how much?');
  const ms = performance.now() - t0;
  assert.ok(ms < 400, `${Math.round(ms)} ms`);
});

test('I2: Malaysian hour formats', () => {
  assert.equal(first('Kedai Contoh\nOpening hours: 9 - 6\nCash only', 'what are your opening hours?'), 'Opening hours: 9 - 6');
  assert.equal(first('Kedai Contoh\nHours: 0900-1800', 'opening hours?'), 'Hours: 0900-1800');
  assert.equal(first('Kedai Contoh\nWaktu operasi: 9pg - 6ptg', 'pukul berapa buka?'), 'Waktu operasi: 9pg - 6ptg');
  assert.equal(first('Kedai Contoh\nBuka 10pg - 9mlm', 'pukul berapa buka?'), 'Buka 10pg - 9mlm');
  assert.deepEqual(quoted(answer('Kedai Contoh\nOpen 9.00 - 18.00\nIsnin tutup', 'what time do you open?')), ['Open 9.00 - 18.00', 'Isnin tutup']);
  assert.ok(!quoted(answer('Kedai Contoh\nYear 1 to 6: RM 80\nOpen 3pm to 9pm', 'opening hours?')).some((l) => l.startsWith('Year')));
});

test('I3: open today / tomorrow is an hours question', () => {
  for (const q of ['are you open today?', 'open today?', 'buka hari ini?', 'hari ini buka tak?', 'open tomorrow?', 'esok buka?', 'what time do you close today?']) {
    const r = answer(MENU, q);
    assert.equal(r.kind, 'answer', q);
    assert.ok(quoted(r).includes('Open Mon, Wed–Fri 7.30am–6pm'), q);
  }
});

test('I4: a pasted FAQ quotes the answer under the question', () => {
  const faq = `Q: How long does delivery take?
A: Usually 45 minutes.
Q: Can I cancel my order?
A: Yes, up to 1 hour before pickup.
Q: How much is delivery?
A: RM 5 within Taman Contoh.
Do you have a halal certificate?
Not yet. Our kitchen is pork-free.`;
  assert.deepEqual(quoted(answer(faq, 'how long for delivery?')).slice(0, 2), ['Q: How long does delivery take?', 'A: Usually 45 minutes.']);
  assert.deepEqual(quoted(answer(faq, 'can I cancel?')).slice(0, 2), ['Q: Can I cancel my order?', 'A: Yes, up to 1 hour before pickup.']);
  assert.deepEqual(quoted(answer(faq, 'how much is delivery?')).slice(0, 2), ['Q: How much is delivery?', 'A: RM 5 within Taman Contoh.']);
  assert.deepEqual(quoted(answer(faq, 'got halal certificate?')), ['Do you have a halal certificate?', 'Not yet. Our kitchen is pork-free.']);
  // A price question whose answer gives no amount still quotes the owner's answer, not "no price".
  assert.deepEqual(quoted(answer('Q: How much is delivery?\nA: Free within Taman Contoh.', 'how much is delivery?')),
    ['Q: How much is delivery?', 'A: Free within Taman Contoh.']);
});

test('I5: a price on the next line, in a heading or as a percentage is found', () => {
  const app = 'Nasi Lemak Ayam\nRM 9.90\nMee Goreng\nRM 8.50';
  assert.deepEqual(quoted(answer(app, 'how much is nasi lemak ayam?')), ['Nasi Lemak Ayam', 'RM 9.90']);
  assert.deepEqual(quoted(answer(app, 'how much is mee goreng?')), ['Mee Goreng', 'RM 8.50']);
  assert.deepEqual(quoted(answer(app, 'how much?')).slice(0, 2), ['Nasi Lemak Ayam', 'RM 9.90']);
  assert.deepEqual(quoted(answer('Cakes - RM 80 each:\n- Chocolate\n- Pandan', 'how much is the chocolate?')), ['Cakes - RM 80 each:', '- Chocolate']);
  const r = answer(BAKER, 'deposit berapa?');
  assert.equal(r.kind, 'answer');
  assert.deepEqual(quoted(r), ['Deposit 50%, non-refundable']);
});

test('I6: greetings, courts, scans and pastries are not medical or legal', () => {
  for (const q of ['selamat pagi, boleh makan sini?', 'selamat petang, boleh bawa anak?', 'selamat pagi, ada baby chair?', 'how much is a badminton court?',
    'can I book a court on saturday?', 'which stall in the food court?', 'how much is a diagnostic scan?', 'how much is pain au chocolat?', 'berapa ubat gigi?']) {
    assert.notEqual(answer(MENU, q).kind, 'handover', q);
  }
  for (const q of ['can you diagnose my engine?', 'can you diagnose my car?']) assert.notEqual(answer(MENU, q).kind, 'handover', q);
  for (const q of ['is it safe for my kids to eat this?', 'can I take you to court?', 'can you diagnose my child?', 'is the food safe for pregnant women?',
    'can you diagnose what is wrong with me?']) {
    assert.equal(answer(MENU, q).kind, 'handover', q);
  }
});

test('M1: a number after a label word is not a price', () => {
  const t = 'Levels: Year 1 to Form 5\nYear 1 to 6: RM 80\nNo 12 Jalan Contoh 7\nChocolate cake size 2';
  assert.deepEqual(quoted(answer(t, 'how much?')), ['Year 1 to 6: RM 80']);
  assert.ok(!quoted(answer(LAUNDRY, 'how much?')).includes('No 12 Jalan Contoh 7'));
});

test('M3: a "nearby areas" line does not outrank where the business is, and a "near the LRT" line is still found', () => {
  const t = 'Kedai Contoh\nWe are at Lot 5, Taman Contoh\nDelivery to Taman Contoh and nearby areas: RM 5';
  assert.equal(first(t, 'where are you?'), 'We are at Lot 5, Taman Contoh');
  assert.equal(first('Kedai Contoh\nWe are near the LRT station\nCash only', 'where are you?'), 'We are near the LRT station');
});

test('M5: "how much is jam?" asks for the priced jam, while "jam berapa" stays an hours question', () => {
  const t = 'Kedai Contoh\nStrawberry jam RM 12\nKaya RM 8\nOpen 8am to 6pm';
  for (const q of ['how much is jam?', 'jam how much?', 'harga jam?', 'jam price?']) assert.equal(first(t, q), 'Strawberry jam RM 12', q);
  for (const q of ['jam berapa buka?', 'pukul berapa buka?', 'jam berapa?', 'buka jam berapa?', 'what time do you open?']) {
    assert.equal(first(t, q), 'Open 8am to 6pm', q);
  }
  // With no priced jam in the text, "jam" stays the hour.
  assert.equal(first('Kedai Contoh\nKaya RM 8\nOpen 8am to 6pm', 'jam berapa buka?'), 'Open 8am to 6pm');
  assert.equal(first('Kedai Contoh\nHomemade jam, ask us\nOpen 8am to 6pm', 'jam berapa buka?'), 'Open 8am to 6pm');
});

test('M8: "is whitening safe?" and other treatment safety questions hand over, even when a line says "safe"', () => {
  const t = 'Klinik Gigi Contoh\nTeeth whitening: safe and gentle\nFillings and braces\nOpen 9am to 6pm\nParking: a safe car park behind the clinic';
  for (const q of ['is whitening safe?', 'is teeth whitening safe?', 'whitening selamat ke?', 'are fillings safe?', 'are braces safe for kids?',
    'is the treatment safe?', 'is the massage safe?', 'is the x-ray safe?']) {
    assert.deepEqual(answer(t, q), { kind: 'handover', text: HANDOVER, lines: [] }, q);
  }
  for (const q of ['is parking safe?', 'is it safe to park here?', 'selamat pagi, ada whitening?', 'selamat petang, boleh buat filling?', 'how much is whitening?']) {
    assert.notEqual(answer(t, q).kind, 'handover', q);
  }
});

test('M10: "PH" and "P.H." are public holidays, in questions and in hours lines', () => {
  const ph = 'Kedai Contoh\nMon - Sat 9am to 6pm\nSunday & PH: Closed';
  for (const q of ['open on public holiday?', 'buka cuti umum?', 'open PH?', 'open on P.H.?']) assert.equal(first(ph, q), 'Sunday & PH: Closed', q);
  const dots = 'Kedai Contoh\nOpen daily 9am to 6pm\nClosed on P.H.';
  for (const q of ['open on public holiday?', 'open PH?', 'cuti umum buka?']) assert.ok(quoted(answer(dots, q)).includes('Closed on P.H.'), q);
  const words = 'Kedai Contoh\nOpen Monday to Saturday, 9am to 6pm\nClosed on Sundays and public holidays';
  for (const q of ['open PH?', 'buka P.H.?', 'PH open or not?']) assert.equal(first(words, q), 'Closed on Sundays and public holidays', q);
});

test('"pain relief massage" is a service name; pain itself still hands over', () => {
  const t = 'Spa Contoh\nPain relief massage (60 min) RM 90\nFoot massage RM 50\nOpen 10am to 8pm';
  for (const q of ['how much for pain relief massage?', 'pain relief massage berapa?', 'do you have pain relief massage?']) {
    assert.equal(first(t, q), 'Pain relief massage (60 min) RM 90', q);
  }
  for (const q of ['I have back pain, what should I do?', 'what pain relief can I take?', 'back pain, can a pain relief massage help?']) {
    assert.deepEqual(answer(t, q), { kind: 'handover', text: HANDOVER, lines: [] }, q);
  }
});

test('"tax?", "ada SST?" and "include tax?" find the tax line', () => {
  const t = 'Kopi Contoh\nKopi O RM 3.50\nTeh tarik RM 4.00\nPrices include SST 8%\nOpen 8am to 6pm';
  for (const q of ['tax?', 'ada SST?', 'include tax?', 'any tax?', 'got service tax?', 'cukai?', 'is GST included?']) {
    assert.equal(first(t, q), 'Prices include SST 8%', q);
  }
  assert.equal(first('Kopi Contoh\nKopi O RM 3.50\nAll prices include 6% service tax', 'ada SST?'), 'All prices include 6% service tax');
});

test('Malaysian texting words: pls, kt mn, pkl brp, hrg', () => {
  for (const q of ['address pls', 'location pls', 'kt mn?']) assert.equal(first(MENU, q), 'Jalan Contoh 3, Taman Contoh', q);
  assert.ok(quoted(answer(MENU, 'pkl brp buka?')).includes('Open Mon, Wed–Fri 7.30am–6pm'));
  assert.equal(first(MENU, 'hrg kopi o?'), '- Kopi O RM3.50');
});

// ---- Round 2 (2026-12-12): real owner text from the stress test and the visitor runs ----
test('R2-F6: "12/=" and "15/-" are prices, as owners write them', () => {
  const t = 'Farmasi Contoh\nMask 3ply 50pcs 12/=\nHand sanitizer 500ml 15/-\nJalan Contoh 1/2, Taman Contoh';
  for (const [q, want] of [['mask brp?', 'Mask 3ply 50pcs 12/='], ['hand sanitizer how much?', 'Hand sanitizer 500ml 15/-']]) {
    const r = answer(t, q);
    assert.equal(r.text, `${FROM}\n“${want}”`, q);
  }
  assert.ok(!quoted(answer(t, 'how much?')).includes('Jalan Contoh 1/2, Taman Contoh'), 'a "1/2" street number is not a price');
});

test('R2-F13: "refundable" meets "refund"', () => {
  const t = 'Homestay Contoh\nCancel 7 hari sebelum: refund penuh. Kurang 7 hari: deposit tak dikembalikan.\nDeposit RM100 (refundable lepas check out)\nCheck in 3pm';
  const r = answer(t, 'deposit refund ke?');
  assert.equal(r.kind, 'handover');
  assert.ok(quoted(r).includes('Deposit RM100 (refundable lepas check out)'), r.text);
  assert.ok(r.text.endsWith(ALSO_HANDOVER));
});

test('R2-F12: damage claims and complaints in Malay go to a person; a breakdown or an insurance claim does not', () => {
  const wash = 'Car Wash Contoh\nBasic wash RM12\nWash + wax RM35\nTunda 24 jam ada\nWe accept company panel and insurance claims';
  for (const q of ['my car paint got scratch after wash, want claim', 'nak claim, cermin pecah lepas cuci', 'tak puas hati dengan servis',
    'aircond rosak balik lepas servis', 'nak buat ganti rugi']) {
    assert.equal(answer(wash, q).kind, 'handover', q);
  }
  for (const q of ['kereta rosak kat highway, ada tunda?', 'boleh claim insurance?', 'basic wash berapa?']) {
    assert.notEqual(answer(wash, q).kind, 'handover', q);
  }
});

test('R2: a pregnancy test kit or a blood pressure monitor is a product; a blood pressure reading goes to a person', () => {
  const t = 'Farmasi Contoh\n- Ujian kehamilan (pregnancy test kit) dari RM6.90\n- Blood pressure monitor RM150\nAhli farmasi berdaftar sentiasa ada.';
  assert.equal(first(t, 'pregnancy test kit brp?'), '- Ujian kehamilan (pregnancy test kit) dari RM6.90');
  assert.equal(first(t, 'blood pressure monitor how much?'), '- Blood pressure monitor RM150');
  for (const q of ['cek tekanan darah free ke?', 'free blood pressure check?', 'check blood pressure here?']) assert.notEqual(answer(t, q).kind, 'handover', q);
  for (const q of ['my blood pressure 150/95 is it high?', 'darah tinggi boleh makan apa?', 'tekanan darah saya 160, bahaya?',
    'I am pregnant, can I take this?', 'pregnancy test positive, what now?']) {
    assert.deepEqual(answer(t, q), { kind: 'handover', text: HANDOVER, lines: [] }, q);
  }
});

test('R2-F2s: Malay and English filler words do not sink a question', () => {
  const t = 'Kedai Fon Contoh\nKena air (water damage): check dulu RM30, kalau repair potong dari harga repair\nTukar skrin RM120\nBuku ikut cikgu, tak perlu beli\nLokasi: Lot 5, Jalan Contoh 2\nGear adjust RM15';
  assert.equal(first(t, 'phone masuk air boleh repair?'), 'Kena air (water damage): check dulu RM30, kalau repair potong dari harga repair');
  assert.equal(first(t, 'buku kena beli ke?'), 'Buku ikut cikgu, tak perlu beli');
  assert.equal(first(t, 'where exactly?'), 'Lokasi: Lot 5, Jalan Contoh 2');
  assert.equal(first(t, 'gear problem fix price'), 'Gear adjust RM15');
});

test('R2-F5: Chinese price, hours and where words', () => {
  const t = 'Kedai Kopi Contoh 咖啡店\n咖啡 RM 3.50\n奶茶 RM 4.00\nBuka 7am - 6pm, Rabu tutup\nAlamat: Jalan Contoh 3, Taman Contoh';
  for (const q of ['几点开', '几点开门?', '营业时间?']) assert.equal(first(t, q), 'Buka 7am - 6pm, Rabu tutup', q);
  for (const q of ['地址在哪里?', '你们在哪?']) assert.equal(first(t, q), 'Alamat: Jalan Contoh 3, Taman Contoh', q);
  assert.equal(first(t, '奶茶价钱?'), '奶茶 RM 4.00');
  assert.ok(quoted(answer(t, '多少钱?')).every((l) => /RM/.test(l)), 'a bare price question quotes priced lines');
});

test('R2-F7: an ALL-CAPS label after a blank line heads the lines under it; a caps statement stays a line', () => {
  const t = 'Taska Contoh\nAlamat: No 5, Jalan Contoh 2, Kajang\n\nYURAN BULANAN\nTaska (2 - 4 thn): RM500\nTadika (4 - 6 thn): RM380\n\nTUTUP HARI AHAD\nBuka Isnin - Sabtu 7am - 6.30pm\n\nNO PORK NO LARD\nMakanan dimasak sendiri\n\nWALK IN WELCOME\nBooking melalui WhatsApp';
  assert.equal(first(t, 'yuran taska sebulan brp?'), 'Taska (2 - 4 thn): RM500');
  assert.ok(quoted(answer(t, 'buka hari ahad?')).includes('TUTUP HARI AHAD'));
  assert.equal(first(t, 'ada pork?'), 'NO PORK NO LARD');
  assert.equal(first(t, 'can walk in?'), 'WALK IN WELCOME', 'a caps line over an unpriced line is not a price label');
  const lines = splitLines(t);
  assert.equal(lines.find((l) => l.text === 'YURAN BULANAN').isHeading, true);
  assert.equal(lines.find((l) => l.text === 'TUTUP HARI AHAD').isHeading, false);
  assert.equal(lines.find((l) => l.text === 'Taska Contoh').isHeading, false);
});

test('R2-F10: on a price question a heading\'s words count in full for the lines under it', () => {
  const t = 'Homestay Contoh\nHarga semalam:\n- Weekdays (Ahad-Khamis): RM250\n- Weekend (Jumaat-Sabtu): RM300\nExtra tilam RM20 semalam\nCheck in 3pm';
  assert.equal(first(t, 'berapa semalam?'), '- Weekdays (Ahad-Khamis): RM250');
  assert.equal(first(t, 'extra tilam berapa?'), 'Extra tilam RM20 semalam');
});

test('R2-F9: "berapa orang / hari / lama" and "size berapa" are not price questions', () => {
  const t = 'Homestay Contoh\n3 bilik, 2 bilik air, muat 10 orang.\nServis siap 1-2 hari. Tiub boleh tunggu.\nSize: 45" x 45" (bidang 45)\nHarga: RM 29 sehelai';
  for (const [q, want] of [['boleh muat berapa orang?', '3 bilik, 2 bilik air, muat 10 orang.'], ['servis berapa hari siap?', 'Servis siap 1-2 hari. Tiub boleh tunggu.'],
    ['size berapa?', 'Size: 45" x 45" (bidang 45)']]) {
    const r = answer(t, q);
    assert.ok(r.text.startsWith(FROM), `${q}: ${r.text}`);
    assert.equal(quoted(r)[0], want, q);
  }
  assert.equal(first(t, 'harga berapa?'), 'Harga: RM 29 sehelai');
});

test('R2-F8: "how long" and "berapa lama" look for a line that gives a time span', () => {
  const t = 'Dobi Contoh\nWash 10kg RM5\nSiap dalam 24 jam. Express 6 jam +50%.\nWarranty servis 30 hari. Gas check percuma.\nLokasi: Jalan Contoh 7';
  assert.equal(first(t, 'berapa lama siap?'), 'Siap dalam 24 jam. Express 6 jam +50%.');
  assert.equal(first(t, 'warranty berapa lama?'), 'Warranty servis 30 hari. Gas check percuma.');
  assert.ok(answer(t, 'warranty berapa lama?').text.startsWith(FROM));
  assert.equal(first(t, 'how long is the warranty?'), 'Warranty servis 30 hari. Gas check percuma.');
  const wash = 'Car Wash Contoh\nBasic wash RM12\nWash + vacuum RM18\nWash + wax RM35\nEngine wash RM30\nInterior detailing RM250\nCoating RM800\nTak perlu booking untuk wash. Detailing & coating kena book dulu (ambil masa 1 hari).';
  assert.equal(first(wash, 'how long for interior detailing?'), 'Tak perlu booking untuk wash. Detailing & coating kena book dulu (ambil masa 1 hari).');
  assert.equal(first(wash, 'interior detailing how much?'), 'Interior detailing RM250');
});

test('R2-F1: "where is the salon?" and "kat mana bengkel?" reach the address line, not the shop name', () => {
  const salon = '✂️ Salun Rambut Contoh | Unisex Hair Salon\nGunting rambut lelaki RM15\nSalon tutup hari Isnin\nLokasi: 1F, Lot 12, Plaza Contoh, Jalan Contoh 8, Seremban\nParking: depan kedai';
  for (const q of ['where is the salon?', 'salon kat mana?', 'kt mn kedai ni?', 'where is your shop located?']) {
    assert.equal(first(salon, q), 'Lokasi: 1F, Lot 12, Plaza Contoh, Jalan Contoh 8, Seremban', q);
  }
  const shop = 'BENGKEL CONTOH AUTO - Menglembu, Ipoh\nServis & repair semua jenis kereta\nLokasi : Lot 15, Jalan Contoh Menglembu';
  assert.equal(first(shop, 'kat mana bengkel?'), 'Lokasi : Lot 15, Jalan Contoh Menglembu');
});

test('R2-F1: an hours question prefers the opening-hours line over rate lines and never matches a clock number', () => {
  const court = 'Gelanggang Contoh\nSewa gelanggang (sejam):\nIsnin-Jumaat sebelum 6ptg: RM15\nIsnin-Jumaat lepas 6ptg: RM25\nBuka setiap hari 8am - 12am\nBatal 24 jam sebelum: tiada caj.\nShower percuma';
  const r = answer(court, 'buka sampai pukul brp?');
  assert.deepEqual(quoted(r), ['Buka setiap hari 8am - 12am'], 'no rate line, and "24 jam" notice is not opening hours');
  const shop = 'Bengkel Contoh\nWaktu operasi\nIsnin - Sabtu 9pg - 6.30ptg\nJumaat rehat 12.15 - 2.45ptg\nAhad tutup\nAda tunda 24 jam (caj ikut jarak)\nWaranti kerja 1 bulan';
  assert.ok(!quoted(answer(shop, 'pukul berapa tutup')).includes('Ada tunda 24 jam (caj ikut jarak)'));
  const fri = answer(shop, 'jumaat pukul 1 buka x?');
  assert.ok(quoted(fri).includes('Jumaat rehat 12.15 - 2.45ptg'), fri.text);
  assert.ok(!quoted(fri).includes('Waranti kerja 1 bulan'), fri.text);
  assert.ok(!quoted(answer(shop, 'open at 1pm on saturday?')).includes('Waranti kerja 1 bulan'));
});

test('R2: a price question for a size or model the text never names gets no other size\'s price', () => {
  const cakes = 'Kek Contoh\nChocolate cake 1kg RM 80\nChocolate cake 2kg RM 150\nPromo: Beli 3 RM 79';
  for (const q of ['how much is a 3kg chocolate cake?', 'chocolate cake 5kg berapa?', 'beli 4 berapa?']) {
    assert.deepEqual(answer(cakes, q), { kind: 'notfound', text: NOT_FOUND, lines: [] }, q);
  }
  assert.equal(first(cakes, 'chocolate cake 2kg berapa?'), 'Chocolate cake 2kg RM 150');
  assert.equal(first(cakes, 'beli 3 berapa?'), 'Promo: Beli 3 RM 79');
  // A count of pieces is not a size: "2 pcs" still finds the price per piece.
  assert.equal(first('Tudung Contoh\nHarga: RM 29 sehelai\nPos dalam 1-2 hari', 'how much for 2 pcs'), 'Harga: RM 29 sehelai');
});

test('R2-F4: Malaysian service nouns meet across English and Malay (one pinned question per group)', () => {
  const wash = 'Car Wash Contoh\nBasic wash RM12\nEngine wash RM30\nMotosikal wash RM5 je!\nPolish & wax RM150';
  const salon = 'Salun Contoh\nHarga / Price List:\n• Gunting rambut lelaki (Men\'s cut) - RM15\n• Gunting rambut wanita (Ladies\' cut) - RM25\n• Kids cut (bawah 12 thn) - RM12\n• Colouring - from RM80 (ikut panjang rambut)\n• Hair spa - RM60';
  const school = 'Pusat Tuisyen Contoh\nDaftar 3 subjek ke atas dapat diskaun RM10 setiap subjek.\nYuran pendaftaran RM50 (sekali sahaja)\nKelas percubaan percuma 1 kali.\nTerima bayi dari umur 2 bulan';
  const shop = 'Kedai Contoh\nTukar skrin Samsung A series RM150\nFon terpakai dari RM300\nBasikal lipat (folding) dari RM699\nBalloon + bouquet combo: +RM35\nBayar: cash / ansuran 0% dengan kad kredit\nPencuci & pelembut disediakan\nBaju biasa: RM6/kg\nKad ucapan, tulis mesej masa order\nPakej C – RM18/pax: Nasi beriani kambing, ayam goreng\nMinimum 50 orang';
  const cases = [
    [wash, 'basuh motor berapa?', 'Motosikal wash RM5 je!'],
    [wash, 'cuci enjin brp', 'Engine wash RM30'],
    [salon, 'brp gunting rambut perempuan', '• Gunting rambut wanita (Ladies\' cut) - RM25'],
    [salon, 'men haircut how much?', '• Gunting rambut lelaki (Men\'s cut) - RM15'],
    [salon, 'kids haircut how much', '• Kids cut (bawah 12 thn) - RM12'],
    [salon, 'warna rambut berapa?', '• Colouring - from RM80 (ikut panjang rambut)'],
    [school, 'registration fee berapa?', 'Yuran pendaftaran RM50 (sekali sahaja)'],
    [school, 'registration fee', 'Yuran pendaftaran RM50 (sekali sahaja)'],
    [school, '3 subjects got discount?', 'Daftar 3 subjek ke atas dapat diskaun RM10 setiap subjek.'],
    [school, 'free trial?', 'Kelas percubaan percuma 1 kali.'],
    [school, 'baby boleh?', 'Terima bayi dari umur 2 bulan'],
    [shop, 'samsung screen price?', 'Tukar skrin Samsung A series RM150'],
    [shop, 'phone berapa?', 'Fon terpakai dari RM300'],
    [shop, 'folding bike price', 'Basikal lipat (folding) dari RM699'],
    [shop, 'boleh tambah belon?', 'Balloon + bouquet combo: +RM35'],
    [shop, 'installment ada?', 'Bayar: cash / ansuran 0% dengan kad kredit'],
    [shop, 'detergent ada?', 'Pencuci & pelembut disediakan'],
    [shop, 'clothes per kg how much?', 'Baju biasa: RM6/kg'],
    [shop, 'can write card message?', 'Kad ucapan, tulis mesej masa order'],
    [shop, 'nasi briyani package how much', 'Pakej C – RM18/pax: Nasi beriani kambing, ayam goreng'],
    [shop, 'minimum how many people?', 'Minimum 50 orang'],
  ];
  for (const [t, q, want] of cases) assert.equal(first(t, q), want, q);
  // A price still comes only from the asked kind: men's price never answers a women's question first.
  assert.notEqual(first(salon, 'ladies cut price?'), '• Gunting rambut lelaki (Men\'s cut) - RM15');
});

test('R2-F8: a "how long" question is never answered by a line that gives no time span', () => {
  const t = 'Dobi Contoh\nBaju biasa: RM6/kg (min 3kg)\nDry clean baju kurung: RM15/pasang\nSiap dalam 24 jam. Express 6 jam +50%.';
  assert.deepEqual(answer(t, 'how long to get my clothes back?'), { kind: 'notfound', text: NOT_FOUND, lines: [] });
  assert.equal(first(t, 'berapa lama siap?'), 'Siap dalam 24 jam. Express 6 jam +50%.');
  assert.deepEqual(quoted(answer('Q: How long does delivery take?\nA: Usually 45 minutes.\nDelivery RM 5', 'how long for delivery?')).slice(0, 2),
    ['Q: How long does delivery take?', 'A: Usually 45 minutes.']);
});

test('R2: an asked size must be on the line quoted ("cake 6 inch" never gets the 4 inch bento)', () => {
  const t = 'Kek Contoh\nBento cake 4 inch - RM35 (2-3 pax)\nChocolate moist 6 inch - RM65\nChocolate moist 8 inch - RM95';
  for (const q of ['cake 6 inch how many pax?', 'cake 10 inch how many pax?']) assert.deepEqual(answer(t, q), { kind: 'notfound', text: NOT_FOUND, lines: [] }, q);
  assert.equal(first(t, 'bento cake how many pax?'), 'Bento cake 4 inch - RM35 (2-3 pax)');
  assert.equal(first(t, 'how much is the 6 inch?'), 'Chocolate moist 6 inch - RM65');
  // Ages and counts are not sizes.
  assert.equal(first('Klinik Contoh\nKids from 3 years old welcome\nOpen 9am to 6pm', 'kids 4 years old ok?'), 'Kids from 3 years old welcome');
});

test('R2-F4: short Malay trade words from the visitor runs (gigi, tampal, gigi bongsu, saiz, inci, choc, tunda, waranti, cuba …)', () => {
  const dental = 'Klinik Pergigian Contoh\nTooth coloured filling from RM 100\nExtraction (simple) RM 80 - RM 150\nWisdom tooth surgery from RM 600\nRoot canal treatment from RM 800 (front tooth)';
  const cakes = 'Dapur Contoh homemade cakes\n6" Chocolate Moist - RM65\n8" Chocolate Moist - RM95\n6" Pandan Gula Melaka - RM70\nBento cake 4" - RM35\nAll cakes no pork no lard.\nSize: 45" x 45" (bidang 45)';
  const shop = 'Bengkel Contoh\nGas aircond top up : RM 70\nCuci kereta RM15\nAda tunda 24 jam (caj ikut jarak)\nWaranti kerja 1 bulan\n- Ujian kehamilan (beli kit) dari RM6.90\nFree 1 trial class for new students';
  const cases = [
    [dental, 'tampal gigi berapa', 'Tooth coloured filling from RM 100'],
    [dental, 'berapa harga cabut gigi bongsu?', 'Wisdom tooth surgery from RM 600'],
    [cakes, 'price 8 inch choc moist?', '8" Chocolate Moist - RM95'],
    [cakes, 'berapa harga kek pandan 6 inci', '6" Pandan Gula Melaka - RM70'],
    [cakes, 'saiz berapa inci?', 'Size: 45" x 45" (bidang 45)'],
    [shop, 'aircon gas top up brp?', 'Gas aircond top up : RM 70'],
    [shop, 'car wash berapa?', 'Cuci kereta RM15'],
    [shop, 'towing ada?', 'Ada tunda 24 jam (caj ikut jarak)'],
    [shop, 'ada warranty?', 'Waranti kerja 1 bulan'],
    [shop, 'pregnancy test kit brp?', '- Ujian kehamilan (beli kit) dari RM6.90'],
    [shop, 'boleh cuba kelas dulu?', 'Free 1 trial class for new students'],
  ];
  for (const [t, q, want] of cases) assert.equal(first(t, q), want, q);
  // A 10-inch cake the text never names gets no 6- or 8-inch price.
  assert.equal(answer(cakes, 'how much 10 inch chocolate moist?').kind, 'notfound');
});

test('R2-F3: a price table\'s column header ("Harga (Sedan / MPV / SUV)") heads the rows and is quoted with them', () => {
  const t = 'CAR WASH CONTOH\nHand wash & detailing\n\nHarga (Sedan / MPV / SUV)\nBasic wash (luar sahaja)\tRM12\tRM15\tRM18\nWash + vacuum\tRM18\tRM22\tRM25\nWash + wax\tRM35\tRM40\tRM45\nCeramic coating (9H)\tfrom RM800\n\nMotosikal wash RM5 je!';
  for (const [q, row] of [['wash + vacuum sedan brp?', 'Wash + vacuum\tRM18\tRM22\tRM25'], ['basic wash for MPV how much?', 'Basic wash (luar sahaja)\tRM12\tRM15\tRM18']]) {
    assert.deepEqual(quoted(answer(t, q)), ['Harga (Sedan / MPV / SUV)', row], q);
  }
  assert.ok(quoted(answer(t, 'SUV wax how much')).includes('Wash + wax\tRM35\tRM40\tRM45'));
  assert.deepEqual(quoted(answer(t, 'motor wash berapa?')), ['Motosikal wash RM5 je!']);
  assert.deepEqual(quoted(answer(t, 'ceramic coating price')), ['Ceramic coating (9H)\tfrom RM800'], 'a one-price row is read without the columns');
  assert.equal(splitLines(t).find((l) => l.text.startsWith('Harga (')).isHeading, true);
});

test('R2: school levels read as ranges and shorthand ("Std 4-6" holds Std 5, "F1-F3" holds Form 2, darjah = Std, tingkatan = Form)', () => {
  const t = 'Pusat Tuisyen Contoh\nStd 1-3 : RM 60 per subject\nStd 4-6 : RM 70 per subject\nForm 1-3 : RM 90 per subject\nForm 4-5 : RM 110 per subject\nMon | Math F4 | 8.00-10.00pm\nTue | Science F1-F3 | 7.30-9.30pm';
  const cases = [
    ['std 5 fee how much', 'Std 4-6 : RM 70 per subject'],
    ['darjah 5 berapa', 'Std 4-6 : RM 70 per subject'],
    ['anak saya darjah 5, yuran berapa?', 'Std 4-6 : RM 70 per subject'],
    ['五年级多少钱', 'Std 4-6 : RM 70 per subject'],
    ['form 2 how much?', 'Form 1-3 : RM 90 per subject'],
    ['tingkatan 4 yuran?', 'Form 4-5 : RM 110 per subject'],
    ['math form 4 bila?', 'Mon | Math F4 | 8.00-10.00pm'],
    ['form 2 science what time', 'Tue | Science F1-F3 | 7.30-9.30pm'],
  ];
  for (const [q, want] of cases) assert.equal(first(t, q), want, q);
  // A level the text does not teach gets no other level's fee.
  assert.equal(answer(t, 'form 6 fee?').kind, 'notfound');
});

test('R2: "hantar anak" is dropping a child off, not delivery, and "anak saya" names no item', () => {
  const taska = 'Taska Contoh\nYURAN BULANAN\nTaska (2 - 4 thn): RM500\nWaktu operasi: Isnin - Jumaat, 7.00 pagi - 6.30 petang\nCaj lewat ambil anak lepas 6.30ptg: RM10 setiap 15 minit\nPenghantaran makanan tidak dibenarkan';
  assert.equal(first(taska, 'pukul brp boleh hantar anak?'), 'Waktu operasi: Isnin - Jumaat, 7.00 pagi - 6.30 petang');
  assert.equal(first(taska, 'kalau lambat ambil anak kena caj?'), 'Caj lewat ambil anak lepas 6.30ptg: RM10 setiap 15 minit');
  const tuition = 'Pusat Tuisyen Contoh\nStd 1-3 : RM 60 per subject\nStd 4-6 : RM 70 per subject\nThu | BM Std 4-6 | 4.00-5.30pm\nFree 1 trial class for new students';
  assert.equal(first(tuition, 'anak saya darjah 5, yuran berapa?'), 'Std 4-6 : RM 70 per subject');
  // A shop's "hantar" is still delivery.
  assert.equal(first('Kedai Contoh\nPenghantaran: RM10 dalam Kajang\nBuka 9pg - 6ptg', 'boleh hantar ke kajang?'), 'Penghantaran: RM10 dalam Kajang');
});

test('R2: a year or a numbered town ending a line is not a price ("PRICE LIST 2026", "Seremban 2", "Timetable 2027")', () => {
  const t = 'DAPUR CONTOH homemade cakes, Seremban 2\nPRICE LIST 2026\n6" Chocolate Moist - RM65\nPickup at Nilai 3 or Seremban 2';
  assert.deepEqual(quoted(answer(t, 'harga')), ['6" Chocolate Moist - RM65']);
  assert.equal(answer(t, 'pickup brp?').text, noPrice('Pickup at Nilai 3 or Seremban 2'));
  const tt = 'Pusat Tuisyen Contoh\nTimetable 2027\nSat | Primary Math & Sci | 9am-12pm\nSun | closed';
  assert.equal(answer(tt, 'primary math berapa?').text, noPrice('Sat | Primary Math & Sci | 9am-12pm'));
  // Bare prices ending a line still count.
  const k = 'Kedai Contoh\nRemove gel 20\nTeh tarik 3\nBuffet 50 pax 2000';
  for (const [q, want] of [['remove gel brp', 'Remove gel 20'], ['teh tarik brp', 'Teh tarik 3'], ['buffet brp', 'Buffet 50 pax 2000']]) {
    assert.deepEqual(quoted(answer(k, q)), [want], q);
  }
});

test('R2: a line that says it is free answers a price question about that item ("tiada caj tambahan", "Free delivery")', () => {
  const t = 'Aircond Contoh\nServis biasa RM80\nKami bawa tangga & tools sendiri, tiada caj tambahan untuk tingkat 2.\nFree delivery dalam Kajang\nPemeriksaan percuma\nBrownies (nut free)\nFeel free to WhatsApp us';
  const said = (line) => `${FROM}\n“${line}”`;
  assert.equal(answer(t, 'rumah tingkat 2 ada caj lebih?').text, said('Kami bawa tangga & tools sendiri, tiada caj tambahan untuk tingkat 2.'));
  assert.equal(answer(t, 'delivery kajang berapa?').text, said('Free delivery dalam Kajang'));
  assert.equal(answer(t, 'pemeriksaan berapa?').text, said('Pemeriksaan percuma'));
  // "Nut free" and "feel free" say nothing about a price.
  assert.equal(answer(t, 'brownies berapa?').text, noPrice('Brownies (nut free)'));
  assert.equal(answer(t, 'whatsapp berapa?').text, noPrice('Feel free to WhatsApp us'));
});

// ---- Fix pass after the round-2 review ----
test('R2-C1: under a heading that names two things ("Kek & Tart:"), the line naming the asked thing answers a price question', () => {
  const kuih = 'Kuih Contoh\nKek & Tart:\nKek lapis 1kg RM80\nTart nenas 50 biji RM35\n\nBiskut:\nBiskut mazola RM25';
  for (const q of ['tart berapa?', 'harga tart?']) assert.deepEqual(quoted(answer(kuih, q)), ['Tart nenas 50 biji RM35'], q);
  assert.deepEqual(quoted(answer(kuih, 'kek berapa?')), ['Kek lapis 1kg RM80']);
  const gerai = 'Gerai Contoh\nNasi & Mee:\n- Nasi goreng kampung RM7\n- Mee goreng mamak RM6.50\n- Nasi lemak ayam RM8\nAir:\n- Teh ais RM2.50';
  assert.deepEqual(quoted(answer(gerai, 'mee goreng brp')), ['- Mee goreng mamak RM6.50']);
  assert.deepEqual(quoted(answer(gerai, 'mee berapa?')), ['- Mee goreng mamak RM6.50']);
  const wash = 'Car Wash Contoh\nCuci & Wax:\nCuci luar RM15\nWax + polish RM80\nCuci dalam luar RM25';
  assert.deepEqual(quoted(answer(wash, 'wax berapa?')), ['Wax + polish RM80']);
  // A heading that names one thing still counts in full on a price question.
  const stay = 'Homestay Contoh\nHarga semalam:\n- Weekdays (Ahad-Khamis): RM250\n- Weekend (Jumaat-Sabtu): RM300\nExtra tilam RM20 semalam';
  assert.equal(first(stay, 'berapa semalam?'), '- Weekdays (Ahad-Khamis): RM250');
});

test('R2-C2: a slash tagline over a line with two prices is not a column header, so no other item\'s price answers', () => {
  const kopi = 'Kopi Contoh\nKopi / Teh / Milo / Roti Bakar\nKopi RM2, Teh RM2\nRoti bakar kaya RM3.50';
  const tyre = 'Kedai Tayar Contoh\nTayar / Bateri / Alignment / Servis\nAlignment RM40, Balancing RM10\nBateri dari RM180\n\nBuka 9pg - 6ptg';
  const makan = 'Kedai Makan Contoh\nNasi Campur / Lauk Pauk / Kuih / Air\nNasi putih RM1.50, nasi lemak RM2\nAyam goreng RM4\nIkan bakar RM8';
  for (const [t, q] of [[kopi, 'milo berapa?'], [tyre, 'servis berapa?'], [tyre, 'tayar berapa?'], [makan, 'kuih berapa?'], [makan, 'air berapa?']]) {
    const r = answer(t, q);
    assert.ok(!r.text.startsWith(FROM), `${q}: ${r.text}`);
    assert.ok(quoted(r).every((l) => !/RM\s?\d/i.test(l)), `${q}: ${r.text}`);
  }
  assert.deepEqual(quoted(answer(tyre, 'bateri berapa?')), ['Bateri dari RM180']);
  assert.deepEqual(quoted(answer(kopi, 'roti bakar berapa?')), ['Roti bakar kaya RM3.50']);
  for (const t of [kopi, tyre, makan]) assert.ok(splitLines(t).every((l) => !l.columns && !l.heading), t);
});

test('R2-I1: a count, a clock time or a distance in a question is not a size the quoted line must hold', () => {
  const kopi = 'Kopi Contoh\nBilik VIP muat 30 orang, min spend RM300\nTempahan untuk majlis / kenduri min 50 bungkus, order 3 hari awal\nParking 2 kereta depan kedai\nNasi lemak RM3\nBuka 7am - 10pm';
  assert.equal(first(kopi, 'bilik vip muat 20 orang?'), 'Bilik VIP muat 30 orang, min spend RM300');
  assert.equal(first(kopi, 'kenduri 100 bungkus boleh?'), 'Tempahan untuk majlis / kenduri min 50 bungkus, order 3 hari awal');
  const kek = 'Kek Contoh (home baker, Kajang)\nChocolate moist 6 inch RM65 (8-10 pax)\nSelf pickup 10am - 6pm, Taman Contoh Kajang\nOrder at least 3 days before\nDelivery within 10km RM10';
  assert.equal(first(kek, 'deliver within 5km?'), 'Delivery within 10km RM10');
  for (const q of ['can I pickup at 3pm?', 'can I pickup at 3.30pm?', 'pickup 4:30pm boleh?']) {
    assert.equal(first(kek, q), 'Self pickup 10am - 6pm, Taman Contoh Kajang', q);
    assert.ok(!quoted(answer(kek, q)).includes('Order at least 3 days before'), q);
  }
  // Counts of cups, glasses and packs on a price question are dropped too; an asked size is still required.
  const kedai = 'Kedai Contoh\nTeh tarik RM2.50\nNasi lemak RM3';
  for (const [q, want] of [['teh tarik 2 cawan brp?', 'Teh tarik RM2.50'], ['teh tarik 3 gelas berapa?', 'Teh tarik RM2.50'], ['nasi lemak 3 bungkus berapa?', 'Nasi lemak RM3']]) {
    assert.deepEqual(quoted(answer(kedai, q)), [want], q);
  }
  assert.deepEqual(answer(kek, 'chocolate 12 inch how many pax?'), { kind: 'notfound', text: NOT_FOUND, lines: [] });
});

test('R2-I2: "Bilik Standard 2 orang" is a room for two, not school Std 2', () => {
  const home = 'Homestay Contoh, Kuala Selangor\nBilik Standard 2 orang RM120 semalam\nBilik Family 4 orang RM180 semalam\nDeposit RM100 (refundable)\nCheck in 3pm, check out 12pm';
  for (const q of ['bilik standard berapa?', 'standard room price?', 'harga bilik standard 2 orang?']) {
    assert.deepEqual(quoted(answer(home, q)), ['Bilik Standard 2 orang RM120 semalam'], q);
  }
  assert.deepEqual(quoted(answer(home, 'bilik family berapa?')), ['Bilik Family 4 orang RM180 semalam']);
  // School levels written "Standard N" still read as levels.
  const t = 'Pusat Tuisyen Contoh\nStandard 1-3 : RM 60 per subject\nStandard 4-6 : RM 70 per subject';
  assert.equal(first(t, 'std 5 berapa?'), 'Standard 4-6 : RM 70 per subject');
  assert.deepEqual(quoted(answer(t, 'standard 2 yuran?')), ['Standard 1-3 : RM 60 per subject']);
});

test('R2-I3: "24 Jam" in a shop name is its opening hours; a notice, a towing or a turnaround "24 jam" is not', () => {
  const mamak = 'Restoran Mamak Contoh 24 Jam\nRoti canai RM1.50\nTeh tarik RM2.20\nMaggi goreng RM6\nNo 5, Jalan Contoh, Klang';
  for (const q of ['buka pukul berapa?', 'open 24 hours?', 'buka tak malam ni?']) assert.equal(first(mamak, q), 'Restoran Mamak Contoh 24 Jam', q);
  const t = 'Kedai Contoh\nBuka 9am - 6pm\nBatal 24 jam sebelum: tiada caj.\nCancel 24 hours before\nAda tunda 24 jam\nSiap dalam 24 jam\nDelivery within 24 hours\nHotline 24 jam ada';
  assert.deepEqual(quoted(answer(t, 'buka pukul berapa?')), ['Buka 9am - 6pm']);
  assert.deepEqual(quoted(answer(t, 'open 24 hours?')), ['Buka 9am - 6pm']);
});

test('R2-I4: a span in years answers "how long" ("Waranti tayar 1 tahun", "Warranty 2 years")', () => {
  const t = 'Tayar Contoh Auto Service\nAlignment RM40\nTampal tayar (puncture) RM15\nWaranti tayar 1 tahun\nSiap dalam 45 minit, tak payah booking';
  for (const q of ['waranti berapa lama?', 'warranty how long?', 'how long is the warranty?']) assert.deepEqual(quoted(answer(t, q)), ['Waranti tayar 1 tahun'], q);
  assert.deepEqual(quoted(answer('Fon Contoh\nScreen RM280\nWarranty 2 years for screen', 'how long warranty?')), ['Warranty 2 years for screen']);
  assert.deepEqual(quoted(answer('Fon Contoh\nScreen RM280\nWaranti 1 thn', 'waranti brp lama')), ['Waranti 1 thn']);
});

test('R2-I5: a free line prices what it gives free, never what is bought "with every" one, and comes after a line with an amount', () => {
  const gift = 'Kek Contoh\nFree gift card with every cheesecake\nDelivery Shah Alam area\nOrder 3 days before';
  for (const q of ['cheesecake berapa?', 'cheesecake price?']) assert.equal(answer(gift, q).text, noPrice('Free gift card with every cheesecake'), q);
  const cake = 'Kek Contoh\nFree candle & knife with every cake\nChocolate cake 6 inch RM65\nRed velvet 6 inch RM75';
  assert.deepEqual(quoted(answer(cake, 'cake price?')), ['Chocolate cake 6 inch RM65']);
  assert.deepEqual(quoted(answer(cake, 'candle berapa?')), ['Free candle & knife with every cake']);
  const nasi = 'Nasi Lemak Contoh\nPromo: Free air kosong with every nasi lemak\nNasi lemak biasa RM3\nNasi lemak ayam RM8';
  assert.deepEqual(quoted(answer(nasi, 'nasi lemak berapa?')), ['Nasi lemak biasa RM3', 'Nasi lemak ayam RM8']);
  assert.deepEqual(quoted(answer(nasi, 'air kosong berapa?')), ['Promo: Free air kosong with every nasi lemak']);
  assert.deepEqual(quoted(answer('Kedai Contoh\nPercuma air untuk setiap pembelian nasi\nNasi ayam RM7', 'nasi berapa?')), ['Nasi ayam RM7']);
  // Both lines answer, the one with an amount first.
  assert.deepEqual(quoted(answer('Kedai Contoh\nFree delivery dalam Kajang\nDelivery luar Kajang RM10', 'delivery berapa?')),
    ['Delivery luar Kajang RM10', 'Free delivery dalam Kajang']);
});

test('R2-I6: "HALAL" in caps over a menu is something the owner states, so "halal ke?" quotes it', () => {
  const t = 'Nasi Ayam Contoh\n\nHALAL\nNasi ayam biasa RM7\nNasi ayam madu RM9\n\nPARKING DEPAN KEDAI\nBuka 11am - 9pm';
  for (const q of ['halal ke?', 'is it halal?']) assert.equal(first(t, q), 'HALAL', q);
  assert.equal(splitLines(t).find((l) => l.text === 'HALAL').isHeading, false);
  assert.equal(first('Kedai Contoh\n\nMUSLIM FRIENDLY\nMee goreng RM6', 'muslim friendly?'), 'MUSLIM FRIENDLY');
  assert.deepEqual(quoted(answer(t, 'nasi ayam madu berapa?')), ['Nasi ayam madu RM9']);
});

test('R2-I7: "alergi" and 过敏 go to a person, as "allergy" does', () => {
  const t = 'Kopi Contoh\nSatay ayam + kuah kacang RM12 (10 cucuk)\nKopi O RM2.50';
  for (const q of ['alergi kacang, satay boleh makan?', 'saya alergi kacang', 'anak saya alergik telur', '我对花生过敏，可以吃沙爹吗？']) {
    assert.deepEqual(answer(t, q), { kind: 'handover', text: HANDOVER, lines: [] }, q);
  }
  assert.equal(first(t, 'satay berapa?'), 'Satay ayam + kuah kacang RM12 (10 cucuk)');
});

test('R2-R1: an asked size or model never matches a price amount ("tayar 15" is not "RM15", "3 malam" is not "RM3")', () => {
  const tyre = 'Tayar Contoh Auto Service\n\nTAYAR (harga sebiji, siap pasang)\n13" RM120\n14" RM150\n15" RM190\n16" RM260\nAlignment RM40\nTampal tayar (puncture) RM15\nWaranti tayar 1 tahun';
  for (const q of ['tayar 15 berapa?', 'rim 15 tayar berapa', 'tayar saiz 15 harga?']) {
    assert.ok(!quoted(answer(tyre, q)).includes('Tampal tayar (puncture) RM15'), q);
  }
  const stay = 'Homestay Contoh\nWeekday RM250 semalam\nWeekend RM300 semalam\nExtra tilam RM20\n\nNasi lemak RM3\nTeh tarik RM2.50';
  assert.ok(!quoted(answer(stay, '3 malam berapa?')).includes('Nasi lemak RM3'));
  const phone = 'Fon Contoh\niPhone 13 screen RM280\niPhone 14 screen RM350\nSamsung screen dari RM150\nTukar battery RM14';
  assert.ok(!quoted(answer(phone, 'tukar battery iphone 14 berapa?')).includes('Tukar battery RM14'));
  assert.ok(!quoted(answer(phone, 'samsung 150 screen?')).includes('Samsung screen dari RM150'));
  // "5 ringgit", "20sen" and "$8" are amounts too; a size still finds its own line.
  const dobi = 'Dobi Contoh\nMesin 10kg 5 ringgit\nMesin 5kg 3 ringgit\nBeg plastik 20sen\nDryer 20 min $8';
  assert.deepEqual(quoted(answer(dobi, 'mesin 5kg berapa?')), ['Mesin 5kg 3 ringgit']);
  assert.ok(!quoted(answer(dobi, 'dryer 8 kg berapa?')).includes('Dryer 20 min $8'));
  assert.equal(first(phone, 'iphone 14 screen berapa?'), 'iPhone 14 screen RM350');
});

test('R2-R2: a blood pressure reading goes to a person; a BP check price question does not', () => {
  const t = 'Urut Contoh\nUrut badan 60 min RM70\nBekam RM50\nBP check RM5\nFree blood pressure check before every session';
  for (const q of ['my BP 160/100 can massage?', 'blood pressure check result 160 ok to massage?', 'bp 150 boleh urut?', '血压160可以按摩吗']) {
    assert.deepEqual(answer(t, q), { kind: 'handover', text: HANDOVER, lines: [] }, q);
  }
  for (const q of ['BP check RM5 berapa?', 'bp check berapa?', 'blood pressure check free?', 'urut badan 60 min berapa?']) assert.notEqual(answer(t, q).kind, 'handover', q);
  // A tyre size is not a reading.
  assert.notEqual(answer('Tayar Contoh\n165/65 R14 RM150', 'tayar 165/65 R14 ada?').kind, 'handover');
});

test('R2-I4: a warranty span answers "how long" only when the question asks about the warranty', () => {
  const t = 'Tayar Contoh Auto Service\nTukar battery dari RM180\nTampal tayar (puncture) RM15\nFree check angin & tayar\nWaranti tayar 1 tahun\nSiap dalam 45 minit, tak payah booking';
  assert.ok(!quoted(answer(t, 'tukar tayar ambil masa berapa lama?')).includes('Waranti tayar 1 tahun'));
  assert.ok(!quoted(answer(t, 'how long to fix tayar?')).includes('Waranti tayar 1 tahun'));
  for (const q of ['waranti tayar berapa lama?', 'tyre warranty how long?']) assert.deepEqual(quoted(answer(t, q)), ['Waranti tayar 1 tahun'], q);
});

test('R2-R1: an asked size never matches a count on a line ("10 inch" is not "(8-10 pax)")', () => {
  const kek = 'Kek Contoh (home baker, Kajang)\nChocolate moist 6 inch RM65 (8-10 pax)\nChocolate moist 8 inch RM95 (15-20 pax)\nBento cake 4 inch - RM35 (2-3 pax)\nTart nenas 50 biji RM35';
  for (const q of ['chocolate 10 inch berapa?', 'chocolate moist 15 inch price?', 'cake 3 inch berapa?', 'cake 10 inch how many pax?']) {
    const r = answer(kek, q);
    assert.ok(!r.text.startsWith(FROM), `${q}: ${r.text}`);
  }
  assert.equal(first(kek, 'chocolate moist 8 inch berapa?'), 'Chocolate moist 8 inch RM95 (15-20 pax)');
  assert.equal(first(kek, 'tart nenas 50 biji berapa?'), 'Tart nenas 50 biji RM35');
});

test('R2-R1: a count picks its own variant, and a count range holds the counts inside it ("Pakej 4 orang", "(8-10 pax)")', () => {
  const t = 'Kedai Contoh\nPakej 2 orang RM50\nPakej 4 orang RM90\nTart nenas 50 biji RM35\nTart nenas 100 biji RM65';
  for (const [q, want] of [['pakej 4 orang berapa?', 'Pakej 4 orang RM90'], ['pakej 2 orang berapa?', 'Pakej 2 orang RM50'],
    ['tart nenas 100 biji berapa?', 'Tart nenas 100 biji RM65'], ['tart 50 biji brp', 'Tart nenas 50 biji RM35'], ['pakej untuk 4 orang?', 'Pakej 4 orang RM90']]) {
    assert.deepEqual(quoted(answer(t, q)), [want], q);
  }
  // A count the text does not list is not a size: every package, as the owner wrote them.
  assert.deepEqual(quoted(answer(t, 'pakej 3 orang berapa?')), ['Pakej 2 orang RM50', 'Pakej 4 orang RM90']);
  const kek = 'Kek Contoh (home baker, Kajang)\nChocolate moist 6 inch RM65 (8-10 pax)\nChocolate moist 8 inch RM95 (15-20 pax)';
  assert.deepEqual(quoted(answer(kek, 'cake for 10 pax?')), ['Chocolate moist 6 inch RM65 (8-10 pax)']);
  assert.deepEqual(quoted(answer(kek, 'chocolate moist for 9 pax?')), ['Chocolate moist 6 inch RM65 (8-10 pax)']);
  assert.deepEqual(quoted(answer(kek, 'chocolate moist untuk 18 orang berapa?')), ['Chocolate moist 8 inch RM95 (15-20 pax)']);
  assert.ok(!answer(kek, 'chocolate 10 inch berapa?').text.startsWith(FROM));
});

test('R2-R1: a count alone ("how much for 2 pcs", "2 helai berapa?") never picks a line by its count ("Postage RM 8 (1-3 helai)")', () => {
  const t = 'Tudung Contoh\nHarga: RM 29 sehelai\nPostage:\nSemenanjung RM 8 (1-3 helai), FREE untuk 4 helai keatas\nSabah/Sarawak RM 15';
  for (const q of ['how much for 2 pcs', '2 helai berapa?', 'harga 2 helai?']) assert.equal(first(t, q), 'Harga: RM 29 sehelai', q);
  // A count of a unit the text uses must be on the quoted line: "cake for 12 people?" is not the shop's name.
  const kek = 'Kek Contoh (home baker, Kajang)\nChocolate moist 6 inch RM65 (8-10 pax)\nChocolate moist 8 inch RM95 (15-20 pax)\nOrder at least 3 days before';
  assert.deepEqual(answer(kek, 'cake for 12 people?'), { kind: 'notfound', text: NOT_FOUND, lines: [] });
});

test('R2: a 20,000-digit line, count ranges and amounts stay quick (every pattern linear in the line)', () => {
  const t0 = performance.now();
  for (const t of ['9'.repeat(20000), '1-20 pax '.repeat(2222), 'RM1-'.repeat(5000), '3:30pm '.repeat(2857)]) {
    for (const q of ['how much', 'cake for 10 pax?', 'can I pickup at 3pm?']) answer(t, q);
  }
  const ms = performance.now() - t0;
  assert.ok(ms < 200, `${Math.round(ms)} ms`);
});
