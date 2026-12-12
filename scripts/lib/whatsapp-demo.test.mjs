import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { findPhoneNumbers } from './contact-rules.mjs';
import assert from 'node:assert/strict';
import { fmtTime, fmtDay, isoDay, openDays, slots, taken } from '../../demos/whatsapp/calendar.js';
import {
  money, rm, norm, matchIntent, start, step, chatTag, takeOver, staffReply, handBack,
  historyText, exampleChats, inbox, today, FALLBACK_TEXT,
} from '../../demos/whatsapp/engine.js';
import { BUSINESSES } from '../../demos/whatsapp/businesses.js';

// ---- Calendar ----
const CAFE_HOURS = [[480, 1200], [450, 1080], null, [450, 1080], [450, 1080], [450, 1080], [480, 1200]];
const WEEKDAYS_9_6 = [null, [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080]];
const H60 = { every: 60, lead: 60, lastGap: 60 };
const days = (list) => list.map(fmtDay);

test('fmtTime: minutes since midnight as a short clock time', () => {
  assert.equal(fmtTime(450), '7:30am');
  assert.equal(fmtTime(600), '10am');
  assert.equal(fmtTime(720), '12pm');
  assert.equal(fmtTime(765), '12:45pm');
  assert.equal(fmtTime(1080), '6pm');
});
test('fmtDay and isoDay use the local date', () => {
  assert.equal(fmtDay(new Date(2026, 11, 9)), 'Wed 9 Dec');
  assert.equal(isoDay(new Date(2026, 11, 9)), '2026-12-09');
  assert.equal(isoDay(new Date(2027, 0, 1, 23, 59)), '2027-01-01');
});
test('slots run from opening to an hour before closing', () => {
  const s = slots(CAFE_HOURS, new Date(2026, 11, 7), new Date(2026, 11, 6, 9, 0), H60);
  assert.equal(s.length, 10);
  assert.equal(s[0], 450);
  assert.equal(s.at(-1), 990);
});
test('slots on today start at now + lead', () => {
  const s = slots(CAFE_HOURS, new Date(2026, 11, 5), new Date(2026, 11, 5, 10, 10), H60);
  assert.equal(s[0], 720);
  assert.equal(s.at(-1), 1140);
});
test('a closed day has no slots', () => {
  assert.deepEqual(slots(CAFE_HOURS, new Date(2026, 11, 8), new Date(2026, 11, 1, 9, 0), H60), []);
});
test('openDays skips a day with no slot left and a closed day', () => {
  assert.deepEqual(days(openDays(CAFE_HOURS, [], new Date(2026, 11, 7, 17, 30), H60)), [
    'Wed 9 Dec', 'Thu 10 Dec', 'Fri 11 Dec', 'Sat 12 Dec', 'Sun 13 Dec',
  ]);
});
test('openDays skips Sundays and listed public holidays', () => {
  assert.deepEqual(days(openDays(WEEKDAYS_9_6, ['2026-12-25'], new Date(2026, 11, 24, 8, 0), H60)), [
    'Thu 24 Dec', 'Sat 26 Dec', 'Mon 28 Dec', 'Tue 29 Dec', 'Wed 30 Dec',
  ]);
});
test('openDays returns midnight dates and honours n', () => {
  const d = openDays(WEEKDAYS_9_6, [], new Date(2026, 11, 7, 8, 0), H60, 2);
  assert.equal(d.length, 2);
  assert.equal(d[0].getHours(), 0);
});
test('taken: a fixed rule from the date and the hour', () => {
  assert.equal(taken(new Date(2026, 11, 9), 600), false);
  assert.equal(taken(new Date(2026, 11, 9), 720), true);
});

// ---- Engine helpers for tests ----
const cafe = BUSINESSES.cafe;
const idOf = (chat, label) => {
  const c = chat.choices.find((x) => x.label === label) ?? chat.choices.find((x) => x.label.startsWith(label));
  if (!c) throw new Error(`no choice "${label}" in: ${chat.choices.map((x) => x.label).join(' | ')}`);
  return c.id;
};
/** Apply inputs in order: a string presses the button with that label, an object is passed as is. */
function go(biz, chat, inputs, now) {
  let said = [];
  for (const input of inputs) {
    ({ chat, said } = step(biz, chat, typeof input === 'string' ? { choice: idOf(chat, input) } : input, now));
  }
  return { chat, said };
}
const botTexts = (chat) => chat.log.filter((m) => m.from === 'bot').map((m) => m.text);
const lastBot = (chat) => botTexts(chat).at(-1);
const SAT_10AM = new Date(2026, 11, 5, 10, 0);

// ---- Engine and café ----
test('money and rm format prices', () => {
  assert.equal(money(350), 'RM 3.50');
  assert.equal(money(23600), 'RM 236.00');
  assert.equal(rm(150), 'RM 150');
  assert.equal(rm(1120), 'RM 1,120');
});
test('norm pads, lowercases and strips punctuation', () => assert.equal(norm('Buka pukul berapa?!'), ' buka pukul berapa '));
test('start greets and offers the menu', () => {
  const chat = start(cafe, SAT_10AM);
  assert.match(lastBot(chat), /Kopi Contoh/);
  const ids = chat.choices.map((c) => c.id);
  for (const id of ['menu', 'order', 'table', 'hamper', 'person']) assert.ok(ids.includes(id), id);
  assert.equal(chatTag(chat), null);
});
test('typed questions in English and Malay find the right intent', () => {
  const cases = {
    'what time do you open': 'hours', 'buka pukul berapa': 'hours', 'berapa harga kopi o': 'menu',
    'nak order': 'order', 'tapau 2 kopi': 'order', 'book a table for 4': 'table', 'cny hamper': 'hamper',
    'where are you': 'where', 'can I talk to a person': 'person', 'sometimes': null, 'hi there': 'greet',
    'is the highway exit near': null,
  };
  for (const [q, want] of Object.entries(cases)) assert.equal(matchIntent(cafe, q), want, q);
});
test('a typed question gets its answer and the menu again', () => {
  const { chat, said } = go(cafe, start(cafe, SAT_10AM), [{ text: 'buka pukul berapa?' }], SAT_10AM);
  assert.equal(said.length, 1);
  assert.match(said[0].text, /Tuesday/);
  assert.ok(chat.choices.some((c) => c.id === 'order'));
  assert.equal(chatTag(chat), 'question');
});
test('unknown questions go to a person and invent nothing', () => {
  const { chat, said } = go(cafe, start(cafe, SAT_10AM), [{ text: 'do you sell durian' }], SAT_10AM);
  assert.equal(said.length, 1);
  assert.match(said[0].text, /passed your message/);
  assert.doesNotMatch(said[0].text, /RM/);
  assert.equal(chatTag(chat), 'person');
});
test('pickup order: cart, time, confirm, done', () => {
  const { chat } = go(cafe, start(cafe, SAT_10AM), [
    'Order for pickup', 'Kopi O', '2', 'Kaya butter toast', '1', "That's all",
  ], SAT_10AM);
  assert.equal(chat.choices[0].label, '10:30am');
  const done = go(cafe, chat, ['10:30am', 'Yes, confirm'], SAT_10AM).chat;
  assert.match(lastBot(done), /K-1043/);
  assert.match(lastBot(done), /RM 13\.00/);
  assert.equal(done.records.length, 1);
  assert.equal(done.records[0].kind, 'order');
  assert.equal(chatTag(done), 'order');
  assert.equal(done.flow, null);
});
test('pickup on a closed day offers the next open day', () => {
  const tue8pm = new Date(2026, 11, 8, 20, 0);
  const { chat } = go(cafe, start(cafe, tue8pm), ['Order for pickup', 'Kopi O', '1', "That's all"], tue8pm);
  assert.equal(chat.choices[0].label, 'Wed 9 Dec, 7:30am');
});
test('table booking never offers Tuesday and ends in a booking', () => {
  const mon530 = new Date(2026, 11, 7, 17, 30);
  const { chat } = go(cafe, start(cafe, mon530), ['Book a table', '4'], mon530);
  assert.deepEqual(chat.choices.filter((c) => c.id !== 'back').map((c) => c.label), [
    'Wed 9 Dec', 'Thu 10 Dec', 'Fri 11 Dec', 'Sat 12 Dec', 'Sun 13 Dec',
  ]);
  const done = go(cafe, chat, ['Sat 12 Dec', '7pm', 'Yes, confirm'], mon530).chat;
  assert.match(lastBot(done), /table for 4 on Sat 12 Dec at 7pm/);
  assert.equal(chatTag(done), 'booking');
});
test('seven or more people go to a person', () => {
  const { chat } = go(cafe, start(cafe, SAT_10AM), ['Book a table', '7 or more'], SAT_10AM);
  assert.equal(chatTag(chat), 'person');
  assert.equal(chat.flow, null);
});
test('hamper pre-order links to the shop', () => {
  const { chat } = go(cafe, start(cafe, SAT_10AM), ['CNY hamper', '2', 'Yes, confirm'], SAT_10AM);
  const texts = botTexts(chat).join(' ');
  assert.match(texts, /RM 236\.00/);
  assert.match(texts, /12 Jan/);
  const link = chat.log.find((m) => m.kind === 'link');
  assert.equal(link.href, '../shop/#/p/cny-hamper');
  assert.equal(chat.records[0].kind, 'order');
});
test('mid-flow nonsense re-asks with the same options', () => {
  const { chat: before } = go(cafe, start(cafe, SAT_10AM), ['Book a table'], SAT_10AM);
  const { chat, said } = step(cafe, before, { text: 'blah blah' }, SAT_10AM);
  assert.match(said[0].text, /pick one of the options/);
  assert.deepEqual(chat.choices, before.choices);
  assert.equal(chat.flow.id, 'table');
});
test('typing an option, its number or a new question works mid-flow', () => {
  const { chat: inFlow } = go(cafe, start(cafe, SAT_10AM), ['Book a table'], SAT_10AM);
  assert.equal(step(cafe, inFlow, { text: '4' }, SAT_10AM).chat.flow.ctx.party, '4');
  const asked = step(cafe, inFlow, { text: 'where are you?' }, SAT_10AM);
  assert.match(asked.said[0].text, /Taman Contoh/);
  assert.equal(asked.chat.flow.id, 'table');
  assert.deepEqual(asked.chat.choices, inFlow.choices);
});
test('stale or disabled choices do nothing', () => {
  const chat = start(cafe, SAT_10AM);
  const stale = step(cafe, chat, { choice: 'not-a-choice' }, SAT_10AM);
  assert.equal(stale.chat, chat);
  assert.deepEqual(stale.said, []);
  const off = { ...chat, choices: [{ id: 'x', label: 'X', disabled: true }] };
  assert.deepEqual(step(cafe, off, { choice: 'x' }, SAT_10AM).said, []);
});
test('Change restarts the flow; Back to start returns to the menu', () => {
  const { chat } = go(cafe, start(cafe, SAT_10AM), ['CNY hamper', '2', 'Change'], SAT_10AM);
  assert.deepEqual(chat.flow.ctx, {});
  assert.ok(chat.choices.some((c) => c.label === '3'));
  const back = go(cafe, chat, ['Back to start'], SAT_10AM).chat;
  assert.equal(back.flow, null);
  assert.ok(back.choices.some((c) => c.id === 'order'));
});
test('take over silences the bot; hand back clears needs-a-person', () => {
  let { chat } = go(cafe, start(cafe, SAT_10AM), [{ text: 'do you sell durian' }], SAT_10AM);
  chat = takeOver(chat);
  const quiet = step(cafe, chat, { text: 'hello?' }, SAT_10AM);
  assert.deepEqual(quiet.said, []);
  assert.equal(quiet.chat.log.at(-1).from, 'customer');
  chat = staffReply(cafe, quiet.chat, 'Sorry, no durian today!', SAT_10AM);
  assert.deepEqual([chat.log.at(-1).from, chat.log.at(-1).who], ['staff', cafe.staff]);
  chat = handBack(cafe, chat, SAT_10AM);
  assert.equal(chat.botOn, true);
  assert.equal(chatTag(chat), 'question');
  assert.ok(chat.choices.some((c) => c.id === 'order'));
});

// ---- Clinic and workshop ----
const clinic = BUSINESSES.clinic;
const workshop = BUSINESSES.workshop;
const MON_9AM = new Date(2026, 11, 7, 9, 0);

test('pain beats opening hours, in English and Malay', () => {
  for (const q of ['toothache, are you open now?', 'sakit gigi, buka tak hari ini?']) {
    assert.equal(matchIntent(clinic, q), 'pain', q);
    const { chat, said } = step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM);
    assert.match(said[0].text, /nearest hospital/);
    assert.equal(chatTag(chat), 'person');
  }
});
test('clinic: price questions get no RM figure and an offer to book', () => {
  for (const q of ['how much is whitening', 'berapa harga cuci gigi', 'price for fillings', 'whitening cost']) {
    const t = step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM).said[0].text;
    assert.doesNotMatch(t, /RM\s?\d/, q);
    assert.match(t, /before any treatment/, q);
    assert.match(t, /book/i, q);
  }
  const t = step(clinic, start(clinic, MON_9AM), { choice: 'services' }, MON_9AM).said[0].text;
  assert.doesNotMatch(t, /RM\s?\d/);
  assert.match(t, /before any treatment/);
  assert.match(t, /book/i);
});
test('clinic: menu labels and no RM figure in facts, greeting or inbox lines', () => {
  assert.deepEqual(clinic.menu.map((m) => m.label), ['Services', 'Book a visit', 'Opening hours']);
  const lines = [...clinic.facts.flatMap((f) => f.lines), clinic.greeting, ...strings(exampleChats(clinic, SAT_10AM))];
  for (const l of lines) assert.doesNotMatch(l, /RM\s?\d/, l);
});
test('clinic answers services and hours from its facts', () => {
  assert.match(step(clinic, start(clinic, MON_9AM), { text: 'are you open on sunday' }, MON_9AM).said[0].text, /closed on Sundays/);
});
test('clinic booking skips Sundays and public holidays and shows taken slots', () => {
  const xmasEve = new Date(2026, 11, 24, 8, 0);
  const { chat } = go(clinic, start(clinic, xmasEve), ['Book a visit', 'Fillings', 'Dr. Ravi'], xmasEve);
  assert.deepEqual(chat.choices.filter((c) => c.id !== 'back').map((c) => c.label), [
    'Thu 24 Dec', 'Sat 26 Dec', 'Mon 28 Dec', 'Tue 29 Dec', 'Wed 30 Dec',
  ]);
  const { chat: slotsChat } = go(clinic, chat, ['Sat 26 Dec'], xmasEve);
  const nine = slotsChat.choices.find((c) => c.label.startsWith('9am'));
  const ten = slotsChat.choices.find((c) => c.label.startsWith('10am'));
  assert.equal(nine.disabled, undefined);
  assert.equal(ten.disabled, true);
  assert.equal(ten.label, '10am · taken');
  const done = go(clinic, slotsChat, ['9am', 'Yes, confirm'], xmasEve).chat;
  assert.match(botTexts(done).at(-2), /Booked: Fillings with Dr\. Ravi on Sat 26 Dec at 9am/);
  const preview = done.log.at(-1);
  assert.equal(preview.kind, 'preview');
  assert.match(preview.text, /tomorrow, Sat 26 Dec, at 9am/);
  assert.equal(chatTag(done), 'booking');
});
test('workshop quotes come from the price table', () => {
  const quote = (inputs) => lastBot(go(workshop, start(workshop, MON_9AM), ['Get a price', ...inputs], MON_9AM).chat);
  assert.match(quote(['Minor service', 'Sedan']), /Minor service for a sedan: RM 170–210/);
  assert.match(quote(['Tyre change', 'SUV', '4']), /4 × RM 280–380 = RM 1,120–1,520/);
  const aircond = quote(['Aircond check', 'MPV']);
  assert.match(aircond, /RM 60\b/);
  assert.doesNotMatch(aircond, /–/);
});
test('tyres ask how many; other services do not', () => {
  const tyres = go(workshop, start(workshop, MON_9AM), ['Get a price', 'Tyre change', 'Sedan'], MON_9AM).chat;
  assert.deepEqual(tyres.choices.filter((c) => c.id !== 'back').map((c) => c.label), ['1', '2', '4']);
  const minor = go(workshop, start(workshop, MON_9AM), ['Get a price', 'Minor service', 'Sedan'], MON_9AM).chat;
  assert.equal(minor.flow, null);
});
test('is my car ready, by button or typed number', () => {
  const typed = step(workshop, start(workshop, MON_9AM), { text: 'bila siap J-2041?' }, MON_9AM);
  assert.match(typed.said.map((m) => m.text).join(' '), /Ready to collect/);
  assert.doesNotMatch(typed.said.map((m) => m.text).join(' '), /What's your job number/);
  assert.equal(typed.chat.flow, null);
  const { chat: asking } = go(workshop, start(workshop, MON_9AM), ['Is my car ready?'], MON_9AM);
  assert.match(step(workshop, asking, { text: 'j2043' }, MON_9AM).said.at(-1).text, /Waiting for parts/);
  assert.match(lastBot(go(workshop, asking, ['J-2045'], MON_9AM).chat), /Being washed/);
  const unknown = step(workshop, asking, { text: 'J-9999' }, MON_9AM).chat;
  assert.equal(chatTag(unknown), 'person');
});
test('workshop booking reaches a booking record with its price range', () => {
  const { chat } = go(workshop, start(workshop, MON_9AM), ['Book a service', 'Minor service', 'Sedan'], MON_9AM);
  const day = chat.choices[0].label;
  const free = go(workshop, chat, [day], MON_9AM).chat.choices.find((c) => !c.disabled && c.id !== 'back');
  const done = go(workshop, go(workshop, chat, [day], MON_9AM).chat, [free.label, 'Yes, confirm'], MON_9AM).chat;
  assert.match(lastBot(done), /Booked: Minor service for a sedan on .* Price range RM 170–210/);
  assert.equal(chatTag(done), 'booking');
});
test('no real car brands or models anywhere', () => {
  const all = JSON.stringify(workshop, (k, v) => (typeof v === 'function' ? undefined : v));
  assert.doesNotMatch(all, /myvi|axia|bezza|saga|proton|perodua|honda|toyota|nissan/i);
});

// ---- Example chats, inbox and data guards ----
test('historyText wording', () => {
  assert.equal(historyText(null), 'New customer');
  assert.equal(historyText({ count: 3, noun: 'order', daysAgo: 21 }), '3 past orders, last one 3 weeks ago');
  assert.equal(historyText({ count: 1, noun: 'visit', daysAgo: 9 }), '1 past visit, last one 9 days ago');
  assert.equal(historyText({ count: 4, noun: 'service', daysAgo: 150 }), '4 past services, last one 5 months ago');
});
test('every business has example chats with an order or booking, a question or a person', () => {
  for (const biz of Object.values(BUSINESSES)) {
    const tags = exampleChats(biz, SAT_10AM).map((x) => chatTag(x.chat));
    assert.ok(tags.length >= 3, biz.id);
    assert.ok(tags.includes('person'), biz.id);
    assert.ok(tags.some((t) => t === 'order' || t === 'booking'), biz.id);
  }
});
test('inbox puts needs-a-person first (the visitor first among them), then the visitor, then the newest', () => {
  const ex = exampleChats(cafe, SAT_10AM);
  const calm = { id: 'you', name: 'You', ago: 0, history: null, chat: start(cafe, SAT_10AM) };
  const order = inbox(calm, ex).map((x) => chatTag(x.chat) === 'person' ? `!${x.id}` : x.id);
  assert.ok(order[0].startsWith('!'));
  assert.equal(order.indexOf('you'), order.filter((x) => x.startsWith('!')).length);
  const rest = inbox(calm, ex).slice(order.indexOf('you') + 1).map((x) => x.ago);
  assert.deepEqual(rest, [...rest].sort((a, b) => a - b));
  const upset = { ...calm, chat: step(cafe, calm.chat, { text: 'do you sell durian' }, SAT_10AM).chat };
  assert.equal(inbox(upset, ex)[0].id, 'you');
});
test('today lists every record, newest first, with the customer name', () => {
  const visitor = { id: 'you', name: 'You', ago: 0, history: null, chat: go(cafe, start(cafe, SAT_10AM), ['CNY hamper', '1', 'Yes, confirm'], SAT_10AM).chat };
  const list = today([visitor, ...exampleChats(cafe, SAT_10AM)]);
  assert.equal(list[0].name, 'You');
  assert.ok(list.length >= 3);
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].at >= list[i].at);
});
test('example chats that need a person really would, if typed now', () => {
  for (const biz of Object.values(BUSINESSES)) {
    for (const x of exampleChats(biz, SAT_10AM)) {
      if (chatTag(x.chat) !== 'person') continue;
      const first = x.chat.log.find((m) => m.from === 'customer').text;
      assert.equal(chatTag(step(biz, start(biz, SAT_10AM), { text: first }, SAT_10AM).chat), 'person', first);
    }
  }
});

/** Every string reachable from a value, functions skipped. */
const strings = (v, out = []) => {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object' && !(v instanceof Date)) Object.values(v).forEach((x) => strings(x, out));
  return out;
};
/** Bot texts from one full run of every flow. */
function flowOutputs() {
  const runs = [
    [cafe, ['Order for pickup', 'Kopi O', '2', "That's all", '10:30am', 'Yes, confirm']],
    [cafe, ['Book a table', '4', 'Wed 9 Dec', '10:30am', 'Yes, confirm']],
    [cafe, ['CNY hamper', '3', 'Yes, confirm']],
    [clinic, ['Book a visit', 'Whitening', 'Any dentist', 'Mon 7 Dec', '9am', 'Yes, confirm']],
    [workshop, ['Book a service', 'Tyre change', 'MPV', '2', 'Mon 7 Dec', '10am', 'Yes, confirm']],
    [workshop, ['Is my car ready?', 'J-2043']],
  ];
  return runs.flatMap(([biz, inputs]) => {
    const { chat } = go(biz, start(biz, SAT_10AM), inputs, SAT_10AM);
    assert.equal(chat.flow, null, `${biz.id}: ${inputs[0]} did not finish`);
    return chat.log.map((m) => m.text);
  });
}
test('no phone numbers or call links in any business string or bot message', () => {
  const all = [...strings(BUSINESSES), ...flowOutputs(),
    ...Object.values(BUSINESSES).flatMap((b) => strings(exampleChats(b, SAT_10AM)))];
  for (const s of all) {
    assert.deepEqual(findPhoneNumbers(`<p>${s}</p>`), [], s);
    assert.doesNotMatch(s, /wa\.me|api\.whatsapp|tel:|sms:/i, s);
  }
});
test('every price in answers, examples and records is one of that business\'s facts', () => {
  const PRICE = /RM [\d,]+(?:\.\d{2})?(?:–[\d,]+)?/g;
  for (const biz of Object.values(BUSINESSES)) {
    const facts = biz.facts.flatMap((f) => f.lines).join(' | ');
    const said = [...strings(biz.answers), ...strings(exampleChats(biz, SAT_10AM))];
    for (const s of said) for (const p of s.match(PRICE) ?? []) assert.ok(facts.includes(p), `${biz.id}: ${p} in "${s}"`);
  }
});
test('café and clinic prices match their own demo pages', () => {
  const cafePage = readFileSync(new URL('../../demos/cafe/index.html', import.meta.url), 'utf8');
  for (const line of cafe.facts.find((f) => f.label === 'Menu').lines) {
    const [name, price] = line.split(' — ');
    assert.ok(cafePage.includes(name) && cafePage.includes(price), line);
  }
  const clinicPage = readFileSync(new URL('../../demos/clinic/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(clinicPage, /RM\s?\d/);
  for (const d of ['Dr. Aina', 'Dr. Wei Ling', 'Dr. Ravi']) assert.ok(clinicPage.includes(d), d);
});
test('examples use Contoh names', () => {
  for (const biz of Object.values(BUSINESSES)) {
    for (const x of exampleChats(biz, SAT_10AM)) assert.match(x.name, / Contoh$/);
  }
});

// ---- Review fixes ----
test('"buka pukul berapa" asks for opening hours at all three businesses', () => {
  for (const biz of Object.values(BUSINESSES)) {
    for (const q of ['buka pukul berapa', 'pukul berapa buka?', 'jam berapa tutup']) assert.equal(matchIntent(biz, q), 'hours', `${biz.id}: ${q}`);
  }
});
test('typing item names or a price question mid-order keeps the cart', () => {
  let { chat } = go(cafe, start(cafe, SAT_10AM), ['Order for pickup', 'Kopi O', '2'], SAT_10AM);
  ({ chat } = step(cafe, chat, { text: 'teh tarik' }, SAT_10AM));
  assert.equal(chat.flow.ctx.item, 'teh-tarik');
  ({ chat } = step(cafe, chat, { text: '1' }, SAT_10AM));
  ({ chat } = step(cafe, chat, { text: 'how much is a flat white?' }, SAT_10AM));
  assert.equal(chat.flow.id, 'order');
  assert.deepEqual(chat.flow.ctx.cart, [{ id: 'kopi-o', qty: 2 }, { id: 'teh-tarik', qty: 1 }]);
  ({ chat } = step(cafe, chat, { text: 'kaya toast please' }, SAT_10AM));
  assert.equal(chat.flow.ctx.item, 'kaya-toast');
});
test('confirm steps accept yes, ok, ya and no', () => {
  const atConfirm = go(cafe, start(cafe, SAT_10AM), ['CNY hamper', '1'], SAT_10AM).chat;
  for (const yes of ['yes', 'ok', 'Ya', 'confirm', 'boleh']) assert.equal(step(cafe, atConfirm, { text: yes }, SAT_10AM).chat.records.length, 1, yes);
  for (const no of ['no', 'tak', 'change']) assert.deepEqual(step(cafe, atConfirm, { text: no }, SAT_10AM).chat.flow.ctx, {}, no);
});
test('a day whose only free-looking slot is taken is not offered', () => {
  const tue330 = new Date(2026, 11, 1, 15, 30); // only 5pm left today, and (1 + 17) % 3 === 0: taken
  for (const biz of [clinic, workshop]) {
    const first = biz.id === 'clinic' ? ['Book a visit', 'Fillings', 'Dr. Ravi'] : ['Book a service', 'Minor service', 'Sedan'];
    const { chat } = go(biz, start(biz, tue330), first, tue330);
    assert.notEqual(chat.choices[0].label, 'Tue 1 Dec', biz.id);
    const day = chat.choices[0].label;
    assert.ok(go(biz, chat, [day], tue330).chat.choices.some((c) => c.id !== 'back' && !c.disabled), `${biz.id} ${day}`);
  }
});
test('a same-day clinic visit is not "reminded the day before"', () => {
  const mon9 = new Date(2026, 11, 7, 9, 0);
  const { chat } = go(clinic, start(clinic, mon9), ['Book a visit', 'Fillings', 'Dr. Ravi', 'Mon 7 Dec'], mon9);
  const free = chat.choices.find((c) => c.id !== 'back' && !c.disabled);
  const done = go(clinic, chat, [free.label, 'Yes, confirm'], mon9).chat;
  const text = botTexts(done).slice(-2).join(' ');
  assert.doesNotMatch(text, /day before|tomorrow/);
  assert.match(text, /today/);
});
test('everything the bot says about a job is in the facts panel', () => {
  const jobs = workshop.facts.find((f) => f.label === 'Jobs in today').lines.join(' | ');
  for (const id of ['J-2041', 'J-2043', 'J-2045']) {
    const said = step(workshop, start(workshop, MON_9AM), { text: id }, MON_9AM).said.at(-1).text;
    assert.ok(jobs.includes(said), said);
  }
});

// ---- Small answer fixes ----
test('a typed number matches the list as shown, taken slots included', () => {
  const asking = go(clinic, start(clinic, MON_9AM), ['Book a visit', 'Fillings', 'Dr. Ravi'], MON_9AM).chat;
  const day = asking.choices[0];
  const times = go(clinic, asking, [day.label], MON_9AM).chat;
  const shown = times.choices.filter((c) => c.id !== 'back');
  const i = shown.findIndex((c) => c.disabled);
  assert.ok(i >= 0 && i < shown.length - 1, 'needs a taken slot before a free one');
  const free = shown.findIndex((c, k) => k > i && !c.disabled);
  const next = step(clinic, times, { text: String(free + 1) }, MON_9AM).chat;
  assert.equal(next.flow.ctx.time, shown[free].id);
  const onTaken = step(clinic, times, { text: String(i + 1) }, MON_9AM).chat;
  assert.equal(onTaken.flow.i, times.flow.i);
});
test('"Another number" asks for the job number instead of giving up', () => {
  const { chat: asking } = go(workshop, start(workshop, MON_9AM), ['Is my car ready?'], MON_9AM);
  const { chat, said } = step(workshop, asking, { choice: 'other' }, MON_9AM);
  assert.match(said.map((m) => m.text).join(' '), /job number/i);
  assert.doesNotMatch(said.map((m) => m.text).join(' '), /can't find/);
  assert.ok(chat.flow);
  assert.notEqual(chatTag(chat), 'person');
  assert.match(lastBot(step(workshop, chat, { text: 'J-2043' }, MON_9AM).chat), /Waiting for parts/);
  assert.equal(chatTag(step(workshop, chat, { text: 'J-9999' }, MON_9AM).chat), 'person');
});
test('"closest" and "jammed" are not opening-hours questions', () => {
  for (const biz of [cafe, clinic, workshop]) {
    for (const q of ['which is your closest branch', 'my car door is jammed', 'the parking is jammed']) {
      assert.notEqual(matchIntent(biz, q), 'hours', `${biz.id}: ${q}`);
    }
    for (const q of ['what time do you close', 'are you closed on sunday', 'closing time?', 'jam berapa tutup']) {
      assert.equal(matchIntent(biz, q), 'hours', `${biz.id}: ${q}`);
    }
  }
});
test('"does whitening hurt" is not an emergency, but real pain still is', () => {
  assert.notEqual(matchIntent(clinic, 'Does whitening hurt'), 'pain');
  for (const q of ['my tooth hurts', 'my gums hurt a lot', 'it hurts when I chew', 'swollen face', 'bleeding gums',
    'can you help, my tooth hurts', 'Can you see me today, my tooth hurts so much', 'are you open today, im in pain',
    'do you take walk-ins, my gum is swollen and it hurts', 'my tooth is hurting', 'its hurting so much',
    'hurts when i chew', 'hurt', 'i am scared it will hurt']) {
    assert.equal(matchIntent(clinic, q), 'pain', q);
  }
});
test('the café menu has an Opening hours button with the café hours', () => {
  const chat = start(cafe, SAT_10AM);
  assert.ok(chat.choices.some((c) => c.label === 'Opening hours'));
  const { said } = go(cafe, chat, ['Opening hours'], SAT_10AM);
  assert.match(said[0].text, /Tuesday/);
});
test('a clinical "will it hurt" question is handed to a person, not answered with prices', () => {
  for (const q of ['does whitening hurt', 'will a filling hurt', 'will cleaning be painful', 'does a filling hurt?']) {
    const { chat, said } = step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM);
    assert.match(said[0].text, /^Our dentists can answer that\./, q);
    assert.equal(chatTag(chat), 'person', q);
  }
  for (const q of ['my tooth hurts', 'it hurts when I chew', 'swollen', 'bleeding']) {
    assert.match(step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM).said[0].text, /nearest hospital/, q);
  }
});

// ---- Review fixes (small-fixes) ----
test('treatment "will it hurt" questions hand over to a person wherever they sit in the message', () => {
  for (const q of ['Hi, does whitening hurt?', 'hello will a filling hurt', 'whitening hurts?',
    'Can I book a cleaning? Will it hurt?', 'How painful is whitening?', 'whitening sakit tak?']) {
    assert.equal(matchIntent(clinic, q), 'clinical', q);
    const { chat, said } = step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM);
    assert.equal(said[0].text, "Our dentists can answer that. I've passed your question to the team.", q);
    assert.equal(chatTag(chat), 'person', q);
    assert.doesNotMatch(said[0].text, /nearest hospital|RM/, q);
  }
});
test('"closes" counts as an hours word, "closest" does not', () => {
  for (const biz of [cafe, clinic, workshop]) {
    for (const q of ['when it closes ah', 'u closes at 6?']) assert.equal(matchIntent(biz, q), 'hours', `${biz.id}: ${q}`);
    assert.notEqual(matchIntent(biz, 'which is your closest branch'), 'hours');
  }
});
test('"close to" is a location question; a traffic jam is not an hours question', () => {
  for (const biz of [cafe, clinic, workshop]) {
    for (const q of ['is it close to the LRT?', 'are you close to Sunway?']) {
      assert.equal(matchIntent(biz, q), 'where', `${biz.id}: ${q}`);
    }
    assert.notEqual(matchIntent(biz, 'stuck in traffic jam'), 'hours', biz.id);
    const { chat } = step(biz, start(biz, MON_9AM), { text: 'stuck in traffic jam' }, MON_9AM);
    assert.equal(chatTag(chat), 'person', biz.id);
    assert.equal(matchIntent(biz, 'what time do you close today'), 'hours', biz.id);
  }
});
test('after "Another number" the message box is asked for, and an unreadable reply goes to a person', () => {
  const { chat: asking } = go(workshop, start(workshop, MON_9AM), ['Is my car ready?'], MON_9AM);
  const { chat, said } = step(workshop, asking, { choice: 'other' }, MON_9AM);
  assert.ok(said.some((m) => m.ask === 'type'), 'the message is marked as asking for typing');
  assert.equal(said.length, 1);
  for (const q of ['I lost my receipt', 'tak ingat']) {
    const r = step(workshop, chat, { text: q }, MON_9AM);
    assert.equal(chatTag(r.chat), 'person', q);
    assert.doesNotMatch(r.said.map((m) => m.text).join(' '), /pick one of the options/, q);
  }
  assert.match(lastBot(step(workshop, chat, { text: 'J-2041' }, MON_9AM).chat), /Ready to collect/);
  // a plain unreadable reply when no "Another number" was pressed still just re-asks
  assert.match(lastBot(step(workshop, asking, { text: 'blah blah' }, MON_9AM).chat), /pick one of the options/);
});
test('typing a taken slot (number or time) says it is taken and keeps the step', () => {
  const asking = go(clinic, start(clinic, MON_9AM), ['Book a visit', 'Fillings', 'Dr. Ravi'], MON_9AM).chat;
  const times = go(clinic, asking, [asking.choices[0].label], MON_9AM).chat;
  const shown = times.choices.filter((c) => c.id !== 'back');
  const i = shown.findIndex((c) => c.disabled);
  const clock = shown[i].label.split(' · ')[0];
  for (const text of [String(i + 1), clock]) {
    const r = step(clinic, times, { text }, MON_9AM);
    assert.equal(lastBot(r.chat), `${clock} is taken, please pick another time.`, text);
    assert.equal(r.chat.flow.i, times.flow.i);
  }
});
test('a typed number at the opening menu picks that menu option', () => {
  for (const biz of [cafe, clinic, workshop]) {
    const first = start(biz, MON_9AM).choices[0];
    const viaButton = step(biz, start(biz, MON_9AM), { choice: first.id }, MON_9AM);
    const viaNumber = step(biz, start(biz, MON_9AM), { text: '1' }, MON_9AM);
    assert.deepEqual(viaNumber.said.map((m) => m.text), viaButton.said.map((m) => m.text), biz.id);
    assert.notEqual(chatTag(viaNumber.chat), 'person', biz.id);
    const last = start(biz, MON_9AM).choices.length;
    assert.equal(chatTag(step(biz, start(biz, MON_9AM), { text: String(last) }, MON_9AM).chat), 'person', biz.id);
    assert.equal(chatTag(step(biz, start(biz, MON_9AM), { text: '99' }, MON_9AM).chat), 'person', biz.id);
  }
});

test('clinic: "what do you charge" / "murah tak" get the price answer (no RM, offer to book), not the hand-over', () => {
  for (const q of ['what do you charge', 'what do you charge?', 'murah tak', 'mahal tak?', 'is it expensive?', 'any charges?', 'rates?', 'kos berapa']) {
    assert.equal(matchIntent(clinic, q), 'price', q);
    const { chat, said } = step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM);
    const t = said[0].text;
    assert.doesNotMatch(t, /RM\s?\d/, q);
    assert.match(t, /^Prices depend on the treatment/, q);
    assert.match(t, /confirms the price at your check-up, before any treatment/, q);
    assert.match(t, /book a check-up/i, q);
    assert.equal(chat.person, false, `${q}: no hand-over`);
    assert.ok(chat.choices.some((c) => c.id === 'book') && chat.choices.some((c) => c.id === 'services'), `${q}: Book and Services buttons`);
  }
  for (const q of ['how much is whitening', 'berapa harga cuci gigi', 'price for fillings', 'whitening cost']) assert.equal(matchIntent(clinic, q), 'price', q);
  // Medical questions still go to a person.
  for (const q of ['does whitening hurt?', 'my tooth hurts, how much to fix?', 'sakit gigi, berapa harga?']) {
    assert.equal(step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM).chat.person, true, q);
  }
});

// Review: keys match the start of a word, so "fee" caught "feel" and symptoms with a price word skipped the hand-over.
test('clinic: "feel", "kosong" and "charger" are not price words; symptoms with a price word go to a person', () => {
  for (const q of ['I feel scared of the dentist', 'my gums feel itchy', 'kosong ke slot petang?', 'left my phone charger there']) {
    assert.notEqual(matchIntent(clinic, q), 'price', q);
  }
  for (const q of ['cost of extraction, I have a fever and swelling', 'how much is root canal? my tooth is cracked', 'my tooth broke, how much to fix',
    'my teeth are sensitive to cold, how much to fix', 'my tooth feels loose', 'gigi goyang, berapa?', 'gusi ada nanah, kos berapa', 'demam dan gigi ngilu']) {
    assert.equal(step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM).chat.person, true, q);
  }
  for (const q of ['fee?', 'fees for a check-up', 'any charges?', 'what do you charge', 'kos berapa']) assert.equal(matchIntent(clinic, q), 'price', q);
});

test('clinic: safety and medicine questions go to a person, like the clinic page chat', () => {
  for (const q of ['is whitening safe?', 'any side effects from scaling?', 'is it suitable for my teeth', 'can I take panadol after a filling?', 'ubat apa untuk gusi bengkak?']) {
    const { chat, said } = step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM);
    assert.equal(chat.person, true, q);
    assert.doesNotMatch(said[0].text, /RM\s?\d/, q);
  }
  for (const q of ['is whitening safe?', 'can I take panadol after a filling?']) {
    assert.match(step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM).said[0].text, /^Our dentists can answer that/, q);
  }
  // Safety words alone, with nothing dental, are not a question for the dentists.
  for (const q of ['is the car park safe?', 'selamat pagi', 'is it safe to park outside?']) {
    assert.doesNotMatch(step(clinic, start(clinic, MON_9AM), { text: q }, MON_9AM).said[0].text, /^Our dentists can answer that/, q);
  }
});
