// The try-it demo's five made-up examples: each suggested question gets the line an owner would expect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, splitLines, clip, NOT_FOUND, HANDOVER, ALSO_HANDOVER } from '../../demos/try/engine.js';
import { EXAMPLES, GENERIC_QUESTIONS } from '../../demos/try/examples.js';
import { findPhoneNumbers } from './contact-rules.mjs';

const byId = Object.fromEntries(EXAMPLES.map((e) => [e.id, e]));
const quoted = (r) => [...r.text.matchAll(/“([^”]*)”/g)].map((m) => m[1]);

// For each example, in order: the first quoted line contains `line`; or the reply is not found / handed over.
const EXPECT = {
  cafe: [
    { line: 'Kopi O' },
    { line: 'Tuesday' },
    { line: 'pork-free' },
    { line: 'car park' },
    { kind: 'notfound' },
  ],
  clinic: [
    { line: 'Monday to Saturday' },
    { line: 'Book online' },
    { noPrice: 'whitening' },
    { line: 'car park' },
    { kind: 'handover' },
  ],
  workshop: [
    { line: 'Minor service: RM' },
    { line: 'Tyre change' },
    { line: 'Closed on Sundays' },
    { line: 'Walk in' },
    { kind: 'notfound' },
  ],
  tuition: [
    { line: 'SPM' },
    { line: 'Subjects:' },
    { line: 'Free trial class' },
    { line: 'Saturday' },
    { kind: 'notfound' },
  ],
  baker: [
    { line: 'Chocolate' },
    { refund: 'Deposit 50%' },
    { line: 'Delivery' },
    { line: 'days ahead' },
    { kind: 'notfound' },
  ],
};

test('five examples, five questions each, labels in order', () => {
  assert.deepEqual(EXAMPLES.map((e) => e.id), ['cafe', 'clinic', 'workshop', 'tuition', 'baker']);
  assert.deepEqual(EXAMPLES.map((e) => e.label), ['Café', 'Clinic', 'Workshop', 'Tuition', 'Home baker']);
  for (const e of EXAMPLES) {
    assert.equal(e.questions.length, 5, e.id);
    assert.equal(clip(e.text).cut, false, `${e.id} is under the limits`);
  }
  assert.deepEqual(GENERIC_QUESTIONS, ['What are your opening hours?', 'Where are you?', 'How do I pay?', 'Do you deliver?']);
});

test('every example is made up and has no phone number', () => {
  for (const e of EXAMPLES) {
    assert.match(e.name, /Contoh/, e.id);
    assert.ok(e.text.includes(e.name), `${e.id}: the text names the business`);
    assert.deepEqual(findPhoneNumbers(e.text), [], e.id);
  }
});

test('the café keeps the café demo facts', () => {
  const t = byId.cafe.text;
  for (const fact of ['Kopi O RM 3.50', 'Kaya butter toast RM 6.00', 'Flat white RM 11.00', 'Half-boiled eggs RM 4.50', 'Pandan chiffon RM 7.50',
    'Iced teh tarik RM 5.00', 'Jalan Contoh 3', 'Our kitchen is pork-free: no pork, no lard.']) assert.ok(t.includes(fact), fact);
});

test('each example question gets the line the owner would expect', () => {
  for (const e of EXAMPLES) {
    const lines = splitLines(e.text);
    e.questions.forEach((q, n) => {
      const want = EXPECT[e.id][n];
      const r = answer(e.text, q);
      const at = `${e.id} "${q}" → ${r.kind}: ${r.text}`;
      if (want.kind === 'notfound') return assert.deepEqual(r, { kind: 'notfound', text: NOT_FOUND, lines: [] }, at);
      if (want.kind === 'handover') return assert.deepEqual(r, { kind: 'handover', text: HANDOVER, lines: [] }, at);
      assert.ok(r.lines.length, at);
      const firstLine = lines[r.lines[0]].text;
      if (want.noPrice) {
        assert.equal(r.kind, 'answer', at);
        assert.match(r.text, /^Your text mentions “.*” but I can.t find its price\.$/, at);
        assert.match(firstLine.toLowerCase(), new RegExp(want.noPrice), at);
      } else if (want.refund) {
        assert.equal(r.kind, 'handover', at);
        assert.ok(firstLine.includes(want.refund), at);
        assert.ok(r.text.endsWith(ALSO_HANDOVER), at);
      } else {
        assert.equal(r.kind, 'answer', at);
        assert.ok(firstLine.includes(want.line), at);
      }
    });
  }
});

test('got halal? is not answered by the pork-free line', () => {
  assert.equal(answer(byId.cafe.text, 'got halal?').kind, 'notfound');
});

test('generic questions never invent', () => {
  for (const e of EXAMPLES) {
    for (const q of [...GENERIC_QUESTIONS, ...e.questions]) {
      const r = answer(e.text, q);
      const said = quoted(r);
      assert.deepEqual(said, r.lines.map((i) => splitLines(e.text)[i].text), `${e.id} "${q}"`);
      for (const n of r.text.match(/\d+(?:[.,]\d+)?/g) ?? []) assert.ok(said.some((s) => s.includes(n)), `${e.id} "${q}": ${n}`);
      if (GENERIC_QUESTIONS.includes(q)) assert.ok(['answer', 'notfound'].includes(r.kind), `${e.id} "${q}": ${r.kind}`);
    }
  }
});

test('an opening-hours question shows every day line, and only day lines', () => {
  const cafe = answer(byId.cafe.text, 'What are your opening hours?');
  assert.deepEqual(quoted(cafe), ['Monday 7.30am to 6pm', 'Tuesday: closed', 'Wednesday to Friday 7.30am to 6pm', 'Saturday and Sunday 8am to 8pm']);
  const tuition = answer(byId.tuition.text, 'What are your opening hours?');
  assert.ok(!quoted(tuition).some((l) => l.startsWith('4 classes')), 'a "1.5 hours each" line is not opening hours');
});

test('Where are you? quotes the address line first', () => {
  for (const id of ['cafe', 'clinic', 'workshop', 'tuition']) {
    assert.match(quoted(answer(byId[id].text, 'Where are you?'))[0], /^Address:/, id);
  }
});

test('M3: the home baker\'s "Where are you?" puts where they are before the delivery line', () => {
  for (const q of ['Where are you?', 'where are you located?', 'alamat?']) {
    const said = quoted(answer(byId.baker.text, q));
    assert.ok(said.length, q);
    assert.doesNotMatch(said[0], /^Delivery/, q);
    assert.match(said[0], /Taman Contoh/, q);
  }
});

test('M4: the workshop never answers an SUV question with the sedan price', () => {
  const t = byId.workshop.text;
  for (const q of ['minor service for SUV?', 'how much for SUV minor service?', 'berapa servis minor SUV?', 'how much to service my SUV?',
    'major service for an SUV']) {
    const r = answer(t, q);
    const at = `"${q}" → ${r.kind}: ${r.text}`;
    assert.ok(r.kind === 'notfound' || r.text.startsWith('Your text mentions'), at);
    assert.ok(!quoted(r).some((l) => /RM/.test(l)), at);
  }
  // With an SUV price in the text, that line is the one quoted.
  const suv = t.replace('- Major service', '- Minor service (SUV/MPV): RM 190 to 240\n- Major service');
  for (const q of ['minor service for SUV?', 'how much for SUV minor service?', 'berapa servis minor SUV?']) {
    assert.equal(quoted(answer(suv, q))[0], '- Minor service (SUV/MPV): RM 190 to 240', q);
  }
  assert.equal(quoted(answer(t, 'minor service?'))[0], '- Minor service: RM 170 to 210');
  // A word the text holds only in a list with no price ("Subjects: Maths, …") does not change the price.
  assert.equal(quoted(answer(byId.tuition.text, 'form 4 maths?'))[0], '- Form 4 and 5 (SPM): RM 120');
});

test('M8: the clinic hands over "is whitening safe?"', () => {
  assert.deepEqual(answer(byId.clinic.text, 'is whitening safe?'), { kind: 'handover', text: HANDOVER, lines: [] });
  assert.notEqual(answer(byId.clinic.text, 'is parking safe?').kind, 'handover');
});

test('the café never answers an iced drink with a hot one\'s price', () => {
  const cafe = EXAMPLES.find((e) => e.id === 'cafe').text;
  for (const q of ['berapa kopi o ais?', 'how much is iced coffee?']) assert.equal(answer(cafe, q).kind, 'notfound', q);
  assert.equal(answer(cafe, 'how much is iced teh tarik?').kind, 'answer');
});

test('everyday Malay and English words find the example lines', () => {
  const ex = (id) => EXAMPLES.find((e) => e.id === id).text;
  const top = (id, q) => splitLines(ex(id))[answer(ex(id), q).lines[0]]?.text;
  assert.equal(top('cafe', 'ada babi?'), 'Our kitchen is pork-free: no pork, no lard.');
  assert.equal(top('baker', 'what time can I pick up?'), 'Pickup from our home in Taman Contoh, 10am to 7pm.');
  assert.equal(top('workshop', 'berapa servis minor?'), '- Minor service: RM 170 to 210');
  assert.equal(top('tuition', 'ada kelas hari sabtu?'), '- Saturday 9am to 1pm');
});
