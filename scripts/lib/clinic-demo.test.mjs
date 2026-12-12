import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import {
  BRING, DENTISTS, FAQ, FRONT_DESK, HOLIDAYS, HOURS, HOURS_TEXT, PANELS, PARKING, PLACE, POLICIES, PRICE_LINE, TREATMENTS,
} from '../../demos/clinic/data.js';
import { fmtTime } from '../../demos/open-now.js';
import { CUSTOM_TAG, allowedTags, tagProblems } from './package-tags.mjs';
import { findPhoneNumbers } from './contact-rules.mjs';
import { splitNoPreference } from './css-motion.mjs';
import { contrastRatio } from './contrast.mjs';
import {
  bookDays, dayBoard, exampleBookings, exampleTaken, freeStarts, icsFor, loadBookings, makeBooking, saveBookings, STORAGE_KEY,
} from '../../demos/clinic/booking.js';
import {
  allStarts, deskColumns, deskDays, dayLabel, dayLabelLong, makeStore, openDays, parseParams, removeBooking, replaceBooking, resolveSlot, sortMine,
  stepAfterReason, toggleArrived, toothacheNote,
} from '../../demos/clinic/book.js';
import { reply } from '../../demos/clinic/chat.js';

const wa = readFileSync(new URL('../../demos/whatsapp/businesses.js', import.meta.url), 'utf8');

test('facts agree with the WhatsApp clinic', () => {
  for (const [name, does] of [['Dr. Aina', 'family dentistry'], ['Dr. Wei Ling', "children's dentistry"], ['Dr. Ravi', 'fillings and whitening']]) {
    assert.ok(wa.includes(`name: '${name}', does: ${does.includes("'") ? `"${does}"` : `'${does}'`}`), name);
    assert.equal(DENTISTS.find((d) => d.name === name).does, does);
  }
  assert.ok(wa.includes('const MON_SAT_9_6 = [null, [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080]]'));
  assert.deepEqual(HOURS, [null, ...Array(6).fill([540, 1080])]);
  const list = wa.match(/const CLINIC_HOLIDAYS = (\[.*?\]);/)[1].replaceAll("'", '"');
  assert.deepEqual(HOLIDAYS, JSON.parse(list));
});

test('data: five treatments, no price figure, no banned words', () => {
  assert.equal(TREATMENTS.length, 5);
  const all = JSON.stringify({ TREATMENTS, DENTISTS, PANELS, POLICIES });
  assert.doesNotMatch(all, /\bRM\s?\d|specialist|painless|pain-free|guaranteed|promo|discount|\bbest\b/i);
  assert.ok(PANELS.every((p) => /Contoh/.test(p)));
});

const wed = (h = 8, m = 0) => new Date(2026, 11, 9, h, m);
const taken = (day, min, id) => exampleTaken(day, min, id);

test('exampleTaken is deterministic and about 1 in 4', () => {
  let n = 0, hit = 0;
  for (let d = 1; d <= 28; d++) for (let min = 540; min < 1080; min += 30) for (const x of DENTISTS) {
    n++;
    const t = exampleTaken(`2026-12-${String(d).padStart(2, '0')}`, min, x.id);
    assert.equal(t, exampleTaken(`2026-12-${String(d).padStart(2, '0')}`, min, x.id));
    if (t) hit++;
  }
  assert.ok(hit / n > 0.18 && hit / n < 0.32, String(hit / n));
});

test('exampleBookings lists exactly the taken cells, with made-up names', () => {
  const day = new Date(2026, 11, 9);
  const list = exampleBookings(day);
  const cells = [];
  for (const d of DENTISTS) for (let min = 540; min < 1080; min += 30) if (taken(day, min, d.id)) cells.push(`${d.id}${min}`);
  assert.deepEqual(list.map((b) => `${b.dentist}${b.min}`).sort(), cells.sort());
  for (const b of list) {
    assert.match(b.name, /^[A-Z][a-z]+ Contoh$/);
    assert.equal(b.minutes, 30);
  }
});

test('freeStarts: fillings with Dr. Ravi stay inside hours and avoid taken cells', () => {
  const starts = freeStarts(wed(), wed(), 'fillings', 'ravi', []);
  assert.ok(starts.length > 0);
  for (const { min, dentist } of starts) {
    assert.ok(min >= 540 && min <= 1020);
    assert.equal(dentist, 'ravi');
    assert.ok(!taken(wed(), min, 'ravi') && !taken(wed(), min + 30, 'ravi'));
  }
});
test('freeStarts: same day needs 60 minutes of notice; late evening has none', () => {
  assert.deepEqual(freeStarts(wed(), wed(17, 30), 'checkup', 'any', []), []);
  const s = freeStarts(wed(), wed(11, 0), 'toothache', 'any', []);
  assert.ok(s.every((x) => x.min >= 720));
  assert.deepEqual(freeStarts(new Date(2026, 11, 13), wed(), 'checkup', 'any', []), []);
  assert.deepEqual(freeStarts(new Date(2026, 11, 25), wed(), 'checkup', 'any', []), []);
  assert.deepEqual(freeStarts(wed(), wed(), 'whitening', 'aina', []), []);
});
test('bookDays skips holidays and Sundays', () => {
  const days = bookDays(new Date(2026, 11, 24, 17, 30), 'checkup', 'any', []);
  assert.equal(days.length, 6);
  assert.deepEqual(days.slice(0, 3).map((d) => d.getDate()), [26, 28, 29]);
});

test('double booking: a booked visit blocks every half-hour it covers, and "any" moves to the other dentist', () => {
  const day = wed();
  const ainaStarts = freeStarts(day, day, 'fillings', 'aina', []).map((x) => x.min);
  const raviStarts = freeStarts(day, day, 'fillings', 'ravi', []).map((x) => x.min);
  const s = ainaStarts.find((m) => raviStarts.includes(m));
  assert.ok(s !== undefined, 'a start where both are free');
  const before = freeStarts(day, day, 'fillings', 'any', []).find((x) => x.min === s);
  assert.equal(before.dentist, 'aina');
  const b = makeBooking({ treatment: 'fillings', dentist: 'aina', day: '2026-12-09', min: s, name: 'Nurul Contoh', email: 'nurul@example.com', who: 'me', returning: false, note: '' }, day);
  const after = freeStarts(day, day, 'fillings', 'aina', [b]).map((x) => x.min);
  for (const m of [s - 30, s, s + 30]) assert.ok(!after.includes(m), String(m));
  const any = freeStarts(day, day, 'fillings', 'any', [b]).find((x) => x.min === s);
  assert.equal(any.dentist, 'ravi');
  assert.equal(b.arrived, false);
});

test('malformed saved entries are dropped and never crash', () => {
  const good = makeBooking({ treatment: 'checkup', dentist: 'aina', day: '2026-12-09', min: 600, name: 'Nurul Contoh', email: 'nurul@example.com' }, wed());
  const st = { getItem: () => JSON.stringify([null, 5, {}, { day: '2026-12-09' }, { day: '2026-12-09', dentist: 'aina', min: 600, treatment: 'nope' }, good]) };
  const list = loadBookings(st);
  assert.deepEqual(list, [good]);
  assert.doesNotThrow(() => freeStarts(wed(), wed(), 'checkup', 'any', list));
  assert.doesNotThrow(() => dayBoard(wed(), list));
});

test('storage never throws and round-trips', () => {
  assert.deepEqual(loadBookings({ getItem() { throw new Error('no'); } }), []);
  assert.deepEqual(loadBookings({ getItem: () => '{bad' }), []);
  assert.deepEqual(loadBookings({ getItem: () => null }), []);
  assert.doesNotThrow(() => saveBookings({ setItem() { throw new Error('full'); } }, [{}]));
  const m = new Map();
  const st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const b = makeBooking({ treatment: 'checkup', dentist: 'aina', day: '2026-12-09', min: 600, name: 'Nurul Contoh', email: 'nurul@example.com' }, wed());
  saveBookings(st, [b]);
  assert.ok(m.has('kgc-demo-bookings'));
  assert.deepEqual(loadBookings(st), [b]);
});

test('icsFor makes a calendar file', () => {
  const b = makeBooking({ treatment: 'fillings', dentist: 'ravi', day: '2026-12-09', min: 600, name: 'Nurul Contoh', email: 'nurul@example.com' }, wed());
  const ics = icsFor(b);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Kuala_Lumpur:20261209T100000'));
  assert.ok(ics.includes('SUMMARY:Fillings · Klinik Gigi Contoh (demo)'));
  assert.ok(ics.includes('LOCATION:Taman Contoh\\, Selangor (made-up)'));
  assert.ok(!/[^\r]\n/.test(ics));
  assert.ok(ics.includes('(demo)'));
  assert.equal(ics.split('@').length - 1, 1);
  assert.match(ics.split('\r\n').find((l) => l.includes('@')), /^UID:/);
});

test('dayBoard: three columns, visitor bookings marked mine', () => {
  const day = wed();
  const s = freeStarts(day, day, 'checkup', 'aina', [])[0].min;
  const b = makeBooking({ treatment: 'checkup', dentist: 'aina', day: '2026-12-09', min: s, name: 'Nurul Contoh', email: 'nurul@example.com' }, day);
  const board = dayBoard(day, [b]);
  assert.deepEqual(board.map((c) => c.dentist), ['aina', 'weiling', 'ravi']);
  const mine = board.flatMap((c) => c.rows).filter((r) => r.mine);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].id, b.id);
  assert.equal(mine[0].minutes, 45);
  for (const r of board.flatMap((c) => c.rows).filter((r) => !r.mine)) assert.match(r.label, / Contoh · /);
});

// ---- chat ----
test('chat answers', () => {
  assert.match(reply('dentist yang cakap 中文'), /Dr\. Wei Ling/);
  assert.match(reply('do you take Insurans Contoh'), /^Yes, Insurans Contoh is on our panel list/);
  assert.match(reply('which panels do you take'), /panel list/);
  assert.match(reply('pukul berapa buka'), /Monday to Saturday/);
  assert.match(reply('harga scaling berapa'), /before any treatment/);
  assert.equal(reply('can I pay by transfer'), POLICIES[0]);
  assert.match(reply('what should I bring'), /\bIC\b/);
  assert.match(reply('how do I book'), /Book page/);
  assert.match(reply('is there parking'), /parking/i);
  assert.match(reply('I am late for my visit'), /15 minutes/);
  assert.match(reply('what services do you have'), /Whitening consultation/);
});
test('chat: nothing risky and no invented names', () => {
  const qs = [
    'hi', 'what services do you have', 'how much is whitening', 'berapa harga', 'where are you', 'is there parking', 'can I pay by card',
    'do you take Panel Contoh Sdn Bhd', 'panel list', 'insurance', 'a dentist who speaks tamil', 'mandarin dentist', 'bahasa melayu', 'cantonese',
    'do you see children', 'my child is 3', 'cancel my visit', 'I am late', 'can I book online', 'book a check-up', 'what time do you close',
    'open on sunday', 'is it open on holiday', 'toothache', 'does whitening hurt', 'whitening price', 'best dentist?', 'specialist?', 'is it painless',
    'any discount', 'any promo', 'who is the dentist', 'tell me about Dr. Ravi', 'near the LRT', 'what to bring', 'first visit', 'braces?', 'do you sell cars',
    'gigi saya sakit', 'tempah janji',
  ];
  const names = DENTISTS.map((d) => d.name);
  for (const q of qs) {
    const t = reply(q);
    assert.doesNotMatch(t, /\bRM\s?\d|specialist|painless|pain-free/i, q);
    for (const n of t.match(/Dr\. [A-Z][a-z]+(?: Ling)?/g) ?? []) assert.ok(names.includes(n), `${q}: ${n}`);
    let rest = t;
    for (const p of PANELS) rest = rest.replaceAll(p, '');
    assert.doesNotMatch(rest, /Insurans|Takaful|Jaminan|Kad Kesihatan|Panel Contoh/, q);
  }
});

test('chat: cancel, reschedule and first-visit questions are not hours questions', () => {
  assert.match(reply('can I cancel within 24 hours'), /24 hours' notice/);
  assert.match(reply('can I reschedule to another time'), /Book page/);
  assert.doesNotMatch(reply('can I reschedule to another time'), /Monday to Saturday/);
  assert.match(reply('is this my first time'), /\bIC\b/);
  for (const q of ['what time do you open', 'pukul berapa buka', 'are you open on sunday']) assert.match(reply(q), /Monday to Saturday/, q);
  assert.match(reply('berapa harga'), /before any treatment/);
});

test('chat: pain also points to the first free time on the Book page; pain still comes first', () => {
  for (const q of ['I have a toothache', 'my tooth hurts, are you open now?', 'gigi saya sakit']) {
    const a = reply(q);
    assert.match(a, /^Sorry you're in pain/, q);
    assert.match(a, /first free time on the Book page/, q);
    assert.match(a, /hello@example\.com/, q);
    assert.match(a, /nearest hospital/, q);
  }
});

test('chat: how long a visit takes comes from TREATMENTS', () => {
  const mins = (id) => TREATMENTS.find((t) => t.id === id).minutes;
  assert.match(reply('how long does a filling take'), new RegExp(`Fillings: ${mins('fillings')} minutes`));
  assert.match(reply('how long is a check-up?'), new RegExp(`Check-up & cleaning: ${mins('checkup')} minutes`));
  assert.match(reply("how long is my child's check-up"), new RegExp(`Children's check-up: ${mins('child')} minutes`));
  assert.match(reply('how long does whitening take'), new RegExp(`Whitening consultation: ${mins('whitening')} minutes`));
  const all = reply('how long is a visit');
  for (const t of TREATMENTS) assert.ok(all.includes(`${t.name}: ${t.minutes} minutes`), t.name);
  assert.match(reply('how long are you open on saturday'), /Monday to Saturday/, 'opening hours stay opening hours');
});

test('chat: parking close by is parking; "change the time" is a change', () => {
  for (const q of ['is there parking close by', 'parking near the clinic?', 'is the car park open']) assert.equal(reply(q), PARKING, q);
  for (const q of ['can I change the time of my visit', 'change time please']) {
    assert.match(reply(q), /change or cancel on the Book page/, q);
    assert.doesNotMatch(reply(q), /Monday to Saturday/, q);
  }
  assert.match(reply('is it close by the LRT'), /Taman Contoh/);
});

// ---------------------------------------------------------------- the five pages (Task 6)
// Pages are read lazily so a missing page fails its own tests, not the whole file.
const PAGES = ['index.html', 'treatments.html', 'dentists.html', 'new-patients.html', 'book.html'];
const NAV = [['Treatments', 'treatments.html'], ['Dentists', 'dentists.html'], ['New patients', 'new-patients.html'], ['Book', 'book.html']];
// role="status" nodes each page may have.
const STATUS_NODES = { 'index.html': [], 'treatments.html': [], 'dentists.html': [], 'new-patients.html': ['previsit-summary', 'panel-result'], 'book.html': ['book-status'] };
const BANNED = /specialist|painless|pain-free|best dentist|\bbest\b|guaranteed|promo|discount|testimonial|★/i;
const cache = new Map();
const readPage = (p) => {
  if (!cache.has(p)) {
    const html = readFileSync(new URL(`../../demos/clinic/${p}`, import.meta.url), 'utf8');
    cache.set(p, { html, root: parse(html) });
  }
  return cache.get(p);
};
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const cssOf = (root) => root.querySelectorAll('style').map((s) => s.text).join('\n');
const initials = (name) => name.replace(/^Dr\.?\s+/, '').split(/\s+/).map((w) => w[0]).join('');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** ['2027-02-06', '2027-02-07'] -> ['6–8 Feb'] style groups of consecutive days. */
const holidayGroups = (list) => {
  const groups = [];
  for (const s of list) {
    const [y, m, d] = s.split('-').map(Number);
    const t = Date.UTC(y, m - 1, d);
    const g = groups.at(-1);
    if (g && t - g.last === 86400000 && g.m === m) Object.assign(g, { last: t, to: d });
    else groups.push({ last: t, from: d, to: d, m });
  }
  return groups.map((g) => (g.from === g.to ? `${g.from} ${MON[g.m - 1]}` : `${g.from}–${g.to} ${MON[g.m - 1]}`));
};

test('pages: banner, noindex, title, one main, chat and scripts on all five', () => {
  for (const p of PAGES) {
    const { html, root } = readPage(p);
    const banner = root.querySelector('.demo-banner');
    assert.ok(banner, `${p}: banner`);
    assert.match(squash(banner.text), /a made-up business, not a real one/, p);
    assert.match(squash(banner.text), /Black tags show which Vision Forge package each part comes with/, p);
    assert.ok(banner.querySelector('button.tags-toggle[type="button"]'), `${p}: Hide tags button`);
    assert.equal(banner.querySelector('button.tags-toggle').getAttribute('aria-pressed'), undefined, `${p}: label changes, so no aria-pressed`);
    assert.ok(banner.querySelector('a[href="../../small-business.html"]'), `${p}: back link`);
    assert.equal(root.querySelector('meta[name="robots"]')?.getAttribute('content'), 'noindex', p);
    assert.equal(root.querySelector('html').getAttribute('lang'), 'en', p);
    assert.match(root.querySelector('title').text, /Klinik Gigi Contoh \(demo\)/, p);
    assert.equal(root.querySelectorAll('main').length, 1, `${p}: one main`);
    assert.ok(!root.querySelector('header').closest('main') && !root.querySelector('footer').closest('main'), `${p}: header and footer outside main`);
    assert.ok(!root.querySelector('.chat').closest('main'), `${p}: chat outside main`);
    for (const s of ['chat.js', 'site.js']) assert.ok(html.includes(`<script type="module" src="${s}"></script>`), `${p}: ${s}`);
    assert.deepEqual(root.querySelectorAll('[aria-live]').map((e) => e.id), ['chat-log'], `${p}: the chat log is the only live region`);
    assert.equal(root.querySelector('#chat-log').getAttribute('aria-live'), 'polite');
    assert.deepEqual(root.querySelectorAll('[role="status"]').map((e) => e.id), STATUS_NODES[p], `${p}: status nodes`);
  }
});

test('pages: the same header, nav, status line, chat widget and footer on every page', () => {
  const strip = (el) => el.toString().replace(/ aria-current="page"/g, '');
  const home = readPage('index.html').root;
  for (const p of PAGES) {
    const { root } = readPage(p);
    const header = root.querySelector('header.top');
    const nav = header.querySelector('nav.links');
    assert.deepEqual(nav.querySelectorAll('a').map((a) => [squash(a.text), a.getAttribute('href')]), NAV, p);
    assert.ok(nav.getAttribute('aria-label'), `${p}: nav label`);
    const current = root.querySelectorAll('[aria-current="page"]');
    assert.equal(current.length, 1, `${p}: one current link`);
    if (p === 'index.html') assert.ok(current[0].classList.contains('brand') && current[0].getAttribute('href') === 'index.html');
    else assert.equal(current[0].getAttribute('href'), p, `${p}: current nav link`);
    assert.equal(strip(header), strip(home.querySelector('header.top')), `${p}: header matches home`);
    assert.equal(root.querySelector('.chat').toString(), home.querySelector('.chat').toString(), `${p}: chat matches home`);
    assert.equal(root.querySelector('footer').toString(), home.querySelector('footer').toString(), `${p}: footer matches home`);
  }
  const header = home.querySelector('header.top');
  const btn = header.querySelector('button.menu-btn');
  assert.ok(btn, 'a menu button for phones');
  assert.equal(btn.getAttribute('type'), 'button');
  assert.equal(btn.getAttribute('aria-expanded'), 'false');
  assert.equal(btn.getAttribute('aria-controls'), header.querySelector('nav.links').id);
  assert.match(squash(btn.text), /Menu/);
  assert.match(squash(header.querySelector('a.head-book[href="book.html"]').text), /^Book a visit$/);
  const status = header.querySelector('#status-line');
  assert.ok(status, 'open-now line in the header');
  assert.ok(squash(status.text).includes(HOURS_TEXT), 'static status fallback states the hours');
  const foot = squash(home.querySelector('footer').text);
  for (const w of [HOURS_TEXT, 'closed on Sundays and public holidays', 'made up', 'hello@example.com', PLACE]) assert.ok(foot.includes(w), w);
  assert.ok(home.querySelector('footer a[href="mailto:hello@example.com"]'));
  assert.ok(home.querySelector('footer a[href="../../small-business.html"]'));
  const quick = home.querySelectorAll('.quick button[data-ask]').map((b) => squash(b.text));
  assert.deepEqual(quick, ['Hours', 'Services', 'Booking', 'Location'], 'the quick asks stay');
  for (const b of home.querySelectorAll('.quick button[data-ask]')) assert.notEqual(reply(b.getAttribute('data-ask')), reply('do you sell cars'));
});

test('pages: every section in main starts with one package tag, and every tag is allowed', () => {
  const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
  const allowed = allowedTags(read);
  for (const p of PAGES) {
    const { html, root } = readPage(p);
    const sections = root.querySelectorAll('main section');
    assert.ok(sections.length >= 2, `${p}: sections`);
    for (const s of sections) {
      assert.ok(s.firstElementChild?.classList.contains('pkg'), `${p} #${s.id}: starts with its tag`);
      assert.equal(s.querySelectorAll('.pkg').length, 1, `${p} #${s.id}: one tag`);
      const name = squash(s.firstElementChild.text).replace(/^Package: /, '');
      const want = p === 'book.html' && s.id === 'book' ? CUSTOM_TAG : 'Business Website';
      assert.equal(name, want, `${p} #${s.id}`);
      assert.ok(s.querySelector('h1, h2'), `${p} #${s.id}: has a heading`);
    }
    assert.equal(squash(root.querySelector('.chat-head .pkg').text), 'Package: AI Chatbot Widget', p);
    assert.deepEqual(tagProblems(html, allowed), [], p);
    const css = cssOf(root);
    assert.match(css, /\.pkg\s*\{[^}]*background:\s*#0b0b0c[^}]*color:\s*#f2f0eb/, p);
    assert.match(css, /\.no-tags \.pkg\s*\{\s*display:\s*none/, p);
  }
  assert.ok(readPage('book.html').root.querySelector('section#book'), 'book section');
});

test('pages: no price, no phone, only example.com email, no photos, no banned words', () => {
  for (const p of PAGES) {
    const { html, root } = readPage(p);
    assert.doesNotMatch(html, /\bRM\s?\d/, `${p}: no price`);
    assert.doesNotMatch(html, /RM\s?\d/, `${p}: the WhatsApp test's stricter check`);
    assert.deepEqual(findPhoneNumbers(html), [], p);
    assert.doesNotMatch(html, /tel:|sms:|wa\.me|api\.whatsapp\.com/i, p);
    for (const a of root.querySelectorAll('a[href^="mailto:"]')) assert.match(a.getAttribute('href'), /^mailto:hello@example\.com/, p);
    for (const m of html.match(/[\w.+-]+@[\w-]+(\.[a-z]{2,})+\b/gi) ?? []) assert.match(m, /@example\.com$/, `${p}: ${m}`);
    assert.equal(root.querySelectorAll('img, picture, video').length, 0, `${p}: drawn, never photos`);
    assert.doesNotMatch(html, BANNED, p);
    assert.ok(squash(root.querySelector('body').text).includes('made-up business'), p);
  }
  assert.ok(squash(readPage('book.html').root.querySelector('body').text).includes('nothing is sent'));
});

test('pages: links between the pages and in-page anchors all land', () => {
  const ok = new Set([...PAGES, '../../small-business.html', '../whatsapp/#clinic', '../office-ai/']);
  assert.ok(existsSync(new URL('../../demos/office-ai/index.html', import.meta.url)), 'office assistant demo exists');
  for (const p of PAGES) {
    const { root } = readPage(p);
    const ids = new Set(root.querySelectorAll('[id]').map((e) => e.id));
    for (const a of root.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href');
      if (href.startsWith('mailto:')) continue;
      if (href.startsWith('#')) { assert.ok(ids.has(href.slice(1)), `${p}: ${href}`); continue; }
      const [file, hash] = href.split('#');
      const page = file.split('?')[0];
      assert.ok(ok.has(page) || ok.has(href), `${p}: ${href}`);
      if (hash && PAGES.includes(page)) assert.ok(readPage(page).root.querySelector(`#${hash}`), `${p}: ${href}`);
      const q = new URLSearchParams(file.split('?')[1] ?? '');
      if (q.has('reason')) assert.ok(TREATMENTS.some((t) => t.id === q.get('reason')), href);
      if (q.has('dentist')) assert.ok(DENTISTS.some((d) => d.id === q.get('dentist')), href);
    }
  }
});

test('home: kept hero words, help tiles that open booking with a reason, why list, dentists, hours, new here, contact', () => {
  const { root } = readPage('index.html');
  assert.equal(squash(root.querySelector('main h1').text), 'Gentle dental care for the whole family.');
  assert.match(squash(root.querySelector('main').text), /Check-ups, cleaning, fillings and whitening in Taman Contoh\. Friendly dentists, no rush\./);
  assert.ok(root.querySelector('.hero a[href="book.html"]'), 'hero Book link');
  const tiles = root.querySelectorAll('section#help a.tile');
  assert.deepEqual(tiles.map((a) => a.getAttribute('href')), ['checkup', 'toothache', 'child', 'whitening'].map((r) => `book.html?reason=${r}`));
  assert.deepEqual(tiles.map((a) => squash(a.querySelector('b').text)), ['Check-up', 'Toothache today', "Child's first visit", 'Whitening']);
  assert.equal(squash(root.querySelector('section#help h2').text), 'How can we help?');
  const why = squash(root.querySelector('section#why').text);
  assert.equal(squash(root.querySelector('section#why h2').text), 'What you can expect here');
  for (const w of [PRICE_LINE, 'Saturday', "children's corner", 'step-free', 'BM', 'English', '中文', 'Tamil']) assert.ok(why.includes(w), w);
  const people = root.querySelectorAll('section#team .person');
  assert.deepEqual(people.map((x) => squash(x.querySelector('b').text)), DENTISTS.map((d) => d.name));
  assert.deepEqual(people.map((x) => squash(x.querySelector('small').text).toLowerCase()), DENTISTS.map((d) => d.does));
  assert.ok(root.querySelector('section#team a[href="dentists.html"]'));
  const rows = root.querySelectorAll('section#hours .hours > div').map((d) => d.querySelectorAll('span').map((s) => squash(s.text)));
  const [o, c] = HOURS[1];
  assert.ok(HOURS.slice(1).every((h) => h[0] === o && h[1] === c) && HOURS[0] === null, 'Mon–Sat share one row');
  assert.deepEqual(rows, [['Monday – Saturday', `${fmtTime(o)} – ${fmtTime(c)}`], ['Sunday & public holidays', 'Closed']]);
  const hoursText = squash(root.querySelector('section#hours').text);
  for (const g of holidayGroups(HOLIDAYS)) assert.ok(hoursText.includes(g), g);
  assert.ok(root.querySelector('section#new a[href="new-patients.html"]'), 'New here? strip');
  const contact = root.querySelector('section#contact');
  assert.ok(contact.querySelector('a[href="../whatsapp/#clinic"]'), 'WhatsApp demo link stays');
  assert.ok(contact.querySelector('a[href^="mailto:hello@example.com"]'));
  assert.ok(squash(contact.text).includes(PLACE) && squash(contact.text).includes(PARKING));
});

test('treatments: one section per treatment with minutes, steps, aftercare, dentists, price line and Book this', () => {
  const { root } = readPage('treatments.html');
  const ids = TREATMENTS.map((t) => t.id);
  assert.deepEqual(root.querySelectorAll('main section').map((s) => s.id).filter((id) => ids.includes(id)), ids, 'in data order');
  const names = DENTISTS.map((d) => d.name);
  for (const t of TREATMENTS) {
    const s = root.querySelectorAll(`section#${t.id}`);
    assert.equal(s.length, 1, t.id);
    const sec = s[0];
    assert.equal(squash(sec.querySelector('h2').text), t.name, t.id);
    assert.equal(squash(sec.querySelector('.mins').text), `${t.minutes} min`, t.id);
    assert.deepEqual(sec.querySelectorAll('ol.steps li').map((li) => squash(li.text)), t.steps, t.id);
    assert.equal(squash(sec.querySelector('.aftercare').text), t.aftercare, t.id);
    const who = squash(sec.querySelector('.who').text);
    for (const n of names) assert.equal(who.includes(n), t.dentists.includes(DENTISTS.find((d) => d.name === n).id), `${t.id}: ${n}`);
    assert.equal(squash(sec.querySelector('.price-line').text), PRICE_LINE, t.id);
    assert.equal(squash(sec.querySelector(`a[href="book.html?reason=${t.id}"]`).text), 'Book this', t.id);
    assert.ok(squash(sec.querySelector('.what').text).length > 20, `${t.id}: says what it is`);
  }
  assert.match(squash(root.querySelector('section#toothache .who').text), /first free dentist/);
  assert.match(squash(root.querySelector('section#toothache').text), /For a medical emergency, go to the nearest hospital/);
});

test('treatments: whitening has a drawn shade guide with the label, and site.js names its shades', async () => {
  const { SHADES } = await import('../../demos/clinic/site.js');
  const { root } = readPage('treatments.html');
  const w = root.querySelector('section#whitening');
  const guide = w.querySelector('.shade');
  assert.ok(guide, 'shade guide inside the whitening section');
  assert.ok(guide.querySelector('svg'), 'a drawn tooth');
  assert.match(squash(guide.text), /Illustration, not a patient\. Results differ from person to person\./);
  const range = guide.querySelector('input#shade');
  assert.equal(range.getAttribute('type'), 'range');
  assert.ok(root.querySelector('label[for="shade"]'));
  assert.equal(range.getAttribute('min'), '0');
  assert.equal(Number(range.getAttribute('max')), SHADES.length - 1);
  const start = SHADES[Number(range.getAttribute('value'))];
  assert.equal(squash(guide.querySelector('#shade-name').text), start.name);
  assert.equal(range.getAttribute('aria-valuetext'), start.name);
  assert.deepEqual(guide.querySelectorAll('.swatches li').map((li) => squash(li.text)), SHADES.map((s) => s.name));
  assert.ok(SHADES.every((s) => /^#[0-9a-f]{6}$/i.test(s.color)));
});

test('dentists: each dentist with what they do, languages, days, initials and a booking link; plus Farah', () => {
  const { root } = readPage('dentists.html');
  const cards = root.querySelectorAll('article.doc');
  assert.deepEqual(cards.map((c) => squash(c.querySelector('h2').text)), DENTISTS.map((d) => d.name));
  DENTISTS.forEach((d, i) => {
    const c = cards[i];
    const t = squash(c.text);
    assert.equal(squash(c.querySelector('.avatar').text), initials(d.name), d.id);
    assert.equal(c.querySelector('.avatar').getAttribute('aria-hidden'), 'true');
    assert.ok(squash(c.querySelector('.does').text).includes(`Special interest: ${d.does}`), d.id);
    assert.equal(squash(c.querySelector('.langs').text), d.languages.join(', '), d.id);
    assert.ok(t.includes('in clinic Monday to Saturday'), d.id);
    assert.equal(squash(c.querySelector(`a[href="book.html?dentist=${d.id}"]`).text), `Book with ${d.name}`, d.id);
    const does = TREATMENTS.filter((x) => x.dentists.includes(d.id)).map((x) => x.name);
    assert.deepEqual(c.querySelectorAll('.treats li').map((li) => squash(li.text)), does, d.id);
  });
  const desk = root.querySelector('section#front-desk');
  assert.ok(squash(desk.text).includes(FRONT_DESK));
  assert.equal(squash(desk.querySelector('.avatar').text), FRONT_DESK[0]);
  const glance = squash(root.querySelector('.glance').text);
  for (const lang of new Set(DENTISTS.flatMap((d) => d.languages))) {
    const who = DENTISTS.filter((d) => d.languages.includes(lang)).map((d) => d.name);
    assert.ok(glance.includes(lang), lang);
    for (const n of who) assert.ok(glance.includes(n), `${lang}: ${n}`);
  }
});

test('new patients: first visit, what to bring, children, nervous, pre-visit form, panels, policies and the FAQ', () => {
  const { root } = readPage('new-patients.html');
  const ids = root.querySelectorAll('main section').map((s) => s.id);
  for (const id of ['first-visit', 'bring', 'children', 'nervous', 'pre-visit', 'panels', 'policies', 'faq']) assert.ok(ids.includes(id), id);
  assert.deepEqual(root.querySelectorAll('section#first-visit h3').map((h) => squash(h.text)), ['Before', 'At the clinic', 'After']);
  assert.deepEqual(root.querySelectorAll('section#bring li').map((li) => squash(li.text)), BRING);
  assert.match(squash(root.querySelector('section#children').text), /Dr\. Wei Ling/);
  const panels = root.querySelector('section#panels');
  assert.deepEqual(panels.querySelectorAll('ul.panels li').map((li) => squash(li.text)), PANELS);
  assert.match(squash(panels.text), /made-up list/);
  const search = panels.querySelector('input#panel-search');
  assert.ok(search && root.querySelector('label[for="panel-search"]'), 'Check my panel box');
  assert.ok(!search.hasAttribute('name'), 'the box never submits its text');
  assert.equal(panels.querySelector('#panel-result').getAttribute('role'), 'status');
  assert.ok(panels.querySelector('a[href^="mailto:hello@example.com"]'));
  assert.deepEqual(root.querySelectorAll('section#policies li').map((li) => squash(li.text)), POLICIES);
  const faq = root.querySelectorAll('section#faq details').map((d) => [squash(d.querySelector('summary').text), squash(d.querySelector('p').text)]);
  assert.deepEqual(faq, FAQ.map((f) => [f.q, f.a]));
  const form = root.querySelector('section#pre-visit form#previsit');
  assert.ok(form, 'pre-visit form');
  assert.equal(form.querySelector('#pv-name').getAttribute('value'), 'Nurul Contoh');
  assert.ok(squash(form.querySelector('#pv-meds').text).length > 0, 'prefilled medicines answer');
  assert.deepEqual(form.querySelectorAll('#pv-reason option').map((o) => squash(o.text)), TREATMENTS.map((t) => t.name));
  for (const el of form.querySelectorAll('input, select, textarea')) {
    assert.ok(root.querySelector(`label[for="${el.id}"]`), `${el.id} has a label`);
    assert.ok(!el.hasAttribute('name'), `${el.id} has no name, so nothing can be submitted`);
  }
  assert.match(squash(root.querySelector('section#pre-visit').text), /nothing is sent/i);
  assert.equal(root.querySelector('section#pre-visit #previsit-summary').getAttribute('role'), 'status');
});

test('book: a static shell for the booking flow, with a no-JavaScript email line and the policies', () => {
  const { root } = readPage('book.html');
  const book = root.querySelector('section#book');
  assert.equal(squash(book.querySelector('h1').text), 'Book a visit');
  const app = book.querySelector('#book-app');
  assert.ok(app, '#book-app inside the booking section');
  assert.ok(app.hasAttribute('hidden'), 'hidden until book.js starts');
  const tablist = app.querySelector('[role="tablist"]');
  assert.ok(tablist, 'tablist');
  const tabs = tablist.querySelectorAll('[role="tab"]');
  assert.deepEqual(tabs.map((t) => squash(t.text)), ['Patient', 'Front desk']);
  assert.deepEqual(tabs.map((t) => t.getAttribute('aria-selected')), ['true', 'false']);
  assert.deepEqual(tabs.map((t) => t.getAttribute('tabindex')), ['0', '-1']);
  for (const t of tabs) {
    const panel = app.querySelector(`#${t.getAttribute('aria-controls')}`);
    assert.equal(panel?.getAttribute('role'), 'tabpanel');
    assert.equal(panel.getAttribute('aria-labelledby'), t.id);
  }
  assert.equal(app.querySelector('#book-status').getAttribute('role'), 'status');
  assert.equal(root.querySelectorAll('section#book section').length, 0, 'no nested sections');
  assert.ok(root.querySelector('script[type="module"][src="book.js"]'), 'book.js is loaded');
  const ns = root.querySelectorAll('noscript').map((n) => n.innerHTML).join(' ');
  assert.match(ns, /href="mailto:hello@example\.com/);
  assert.match(squash(book.text), /nothing is sent/);
  const text = squash(root.querySelector('main').text);
  for (const pol of POLICIES) assert.ok(text.includes(pol), pol);
});

test('site.js: open-now, tags, menu, panel check, shade guide and pre-visit summary; no network, no storage, text only', async () => {
  const js = readFileSync(new URL('../../demos/clinic/site.js', import.meta.url), 'utf8');
  for (const re of [/from '\.\.\/open-now\.js'/, /from '\.\.\/tags\.js'/, /from '\.\/data\.js'/, /initTags\(\)/, /openStatus\(HOURS, myNow\(\), HOLIDAYS\)/,
    /panel-search/, /panel-result/, /'shade'/, /shade-name/, /previsit/, /aria-expanded/, /preventDefault\(\)/]) assert.match(js, re);
  const code = js.replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/);
  assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|document\.cookie/);
  assert.doesNotMatch(code, /innerHTML|insertAdjacentHTML|outerHTML|document\.write/);
  assert.match(code, /setInterval\(\w+, 60000\)/, 'the status line refreshes every minute');
  const { panelMatch, previsitSummary, PANEL_FALLBACK } = await import('../../demos/clinic/site.js');
  assert.equal(PANEL_FALLBACK, 'We can check for you: hello@example.com');
  assert.deepEqual(panelMatch('insurans').matches, ['Insurans Contoh']);
  assert.match(panelMatch('INSURANS contoh').text, /^Yes, Insurans Contoh is on our panel list/);
  assert.match(panelMatch('I have a Takaful Contoh card').text, /Takaful Contoh/);
  assert.equal(panelMatch('Some Other Insurer').text, PANEL_FALLBACK);
  assert.equal(panelMatch('').text, '');
  assert.deepEqual(panelMatch('contoh').matches, PANELS);
  for (const p of PANELS) assert.ok(panelMatch(p).matches.includes(p), p);
  for (const q of ['contoh', 'insurans', 'xyz company']) {
    let rest = panelMatch(q).text;
    for (const p of PANELS) rest = rest.replaceAll(p, '');
    assert.doesNotMatch(rest, /Insurans|Takaful|Jaminan|Kad Kesihatan|Panel Contoh/, q);
  }
  const rows = previsitSummary({ name: '  Nurul Contoh ', meds: '', reason: 'Fillings', note: '' });
  assert.deepEqual(rows.map((r) => r[0]), ['Name', 'Medicines or allergies', 'Visit for', 'For the dentist']);
  assert.equal(rows[0][1], 'Nurul Contoh');
  assert.equal(rows[2][1], 'Fillings');
  assert.ok(rows[1][1] && rows[3][1], 'blank answers get a word, not an empty line');
});

test('pages: clinic look, readable colours, visible focus rings, motion only on request, menu under 560 px', () => {
  for (const p of PAGES) {
    const { html, root } = readPage(p);
    const css = cssOf(root);
    const vars = Object.fromEntries([...css.match(/:root\s*\{[^}]*\}/)[0].matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2].toLowerCase()]));
    assert.deepEqual([vars.teal, vars['teal-2'], vars.mint, vars.ink, vars.mute, vars.white], ['#0f766e', '#115e59', '#e6f4f1', '#10201e', '#4b5f5c', '#ffffff'], p);
    assert.ok(html.includes('family=Plus+Jakarta+Sans') && /font-family:\s*'Plus Jakarta Sans'/.test(css), `${p}: Plus Jakarta Sans`);
    for (const [fg, bg] of [['ink', 'white'], ['mute', 'white'], ['mute', 'mint'], ['mute', 'tint'], ['teal', 'white'], ['teal', 'mint'], ['teal', 'tint'], ['white', 'teal'], ['teal-2', 'mint']]) {
      assert.ok(contrastRatio(vars[fg], vars[bg]) >= 4.5, `${p}: ${fg} on ${bg}`);
    }
    // Focus rings: the default ring on the light page, white inside the teal band, light in the black banner.
    assert.match(css, /(^|\s|\})\s*:focus-visible\s*\{\s*outline:\s*3px solid var\(--teal\)/m, p);
    for (const bg of ['white', 'mint', 'tint']) assert.ok(contrastRatio(vars.teal, vars[bg]) >= 3, `${p}: ring on ${bg}`);
    const ring = (sel) => css.match(new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} :focus-visible\\s*\\{\\s*outline-color:\\s*([^;}]+)`))?.[1].trim();
    const hex = (v) => (v?.startsWith('var(') ? vars[v.match(/var\(--([\w-]+)\)/)[1]] : v);
    assert.ok(contrastRatio(hex(ring('.band')), vars.teal) >= 3, `${p}: ring in the teal band`);
    assert.ok(contrastRatio(hex(ring('.demo-banner')), '#0b0b0c') >= 3, `${p}: ring in the banner`);
    for (const band of root.querySelectorAll('.band')) assert.match(css, /\.band\s*\{[^}]*background:\s*var\(--teal(-2)?\)/, `${p}: .band is teal (${band.id})`);
    const { outside } = splitNoPreference(css);
    assert.doesNotMatch(outside, /transition:\s*(?!none)/, p);
    assert.doesNotMatch(outside, /animation(-name)?:\s*(?!none)/, p);
    assert.doesNotMatch(outside, /scroll-behavior:\s*smooth/, p);
    // The nav folds behind the menu button under 560 px; without JavaScript the links simply show.
    assert.match(css, /@media \(max-width: 559\.98px\)\s*\{[^@]*nav\.links\s*\{[^}]*display:\s*none/, p);
    assert.match(css, /nav\.links\.open\s*\{\s*display:\s*flex/, p);
    const ns = root.querySelectorAll('head noscript').map((n) => n.innerHTML).join(' ');
    assert.match(ns, /\.js-only\s*\{\s*display:\s*none !important/, p);
    assert.match(ns, /nav\.links\s*\{\s*display:\s*flex !important/, p);
    assert.ok(root.querySelector('.menu-btn').classList.contains('js-only'), `${p}: the menu button needs JavaScript`);
    // 320 px: no fixed width wider than a small phone outside min-width media blocks.
    const narrow = css.replace(/@media \(min-width:[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    for (const m of narrow.matchAll(/(?<![-\w])(?:min-)?width:\s*(\d+)px/g)) assert.ok(Number(m[1]) <= 300, `${p}: ${m[0]}`);
    for (const m of narrow.matchAll(/minmax\(\s*(\d+)px/g)) assert.ok(Number(m[1]) <= 280, `${p}: ${m[0]}`);
  }
});

test('book.js: URL parameters only through URLSearchParams, no network, ics only on click, text only', () => {
  const js = readFileSync(new URL('../../demos/clinic/book.js', import.meta.url), 'utf8');
  const code = js.replace(/\/\/.*$/gm, '');
  for (const re of [/from '\.\/booking\.js'/, /from '\.\/data\.js'/, /from '\.\.\/open-now\.js'/, /new URLSearchParams\(search\)/, /new Blob\(/, /URL\.createObjectURL/, /URL\.revokeObjectURL/, /myNow\(\)/]) assert.match(code, re);
  assert.doesNotMatch(code, /location\.(hash|href|pathname)|document\.URL/, 'only location.search, only through URLSearchParams');
  assert.match(code, /URLSearchParams\(search\)[\s\S]*parseParams\(window\.location\.search\)|parseParams\(window\.location\.search\)/);
  assert.doesNotMatch(code, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/);
  assert.doesNotMatch(code, /innerHTML|insertAdjacentHTML|outerHTML|document\.write/);
  assert.doesNotMatch(code, /window\.confirm|\bconfirm\(|\balert\(/);
  assert.doesNotMatch(code, /aria-live|role: 'alert'|role="alert"/);
  // The calendar file is made inside downloadIcs, which only the "Add to calendar" click handler calls.
  assert.equal(code.match(/createObjectURL/g).length, 1);
  assert.equal(code.match(/downloadIcs\(/g).length, 2, 'one definition, one call');
  assert.match(code, /text: 'Add to calendar', onclick: \(\) => downloadIcs\(b\)/);
  assert.match(code, /guard|typeof document !== 'undefined'/);
  assert.match(code, /storage|localStorage/);
  const html = readFileSync(new URL('../../demos/clinic/book.html', import.meta.url), 'utf8');
  assert.doesNotMatch(code + html, /\bRM\s?\d/);
});

test('book.js: parseParams ignores unknown values; stepAfterReason skips ahead', () => {
  assert.deepEqual(parseParams('?reason=fillings&dentist=ravi'), { reason: 'fillings', dentist: 'ravi' });
  assert.deepEqual(parseParams('?reason=<b>x</b>&dentist=nobody'), { reason: null, dentist: null });
  assert.deepEqual(parseParams(''), { reason: null, dentist: null });
  assert.deepEqual(stepAfterReason('checkup', null), { step: 'dentist', dentist: null });
  assert.deepEqual(stepAfterReason('checkup', 'ravi'), { step: 'day', dentist: 'ravi' });
  assert.deepEqual(stepAfterReason('whitening', 'aina'), { step: 'dentist', dentist: null }, 'Dr. Aina does not do whitening');
  assert.deepEqual(stepAfterReason('toothache', 'ravi'), { step: 'day', dentist: 'any' }, 'toothache is the first free dentist');
  assert.equal(stepAfterReason('nope', null).step, 'reason');
  assert.match(toothacheNote(true), /first free dentist/);
  assert.match(toothacheNote(true), /come to the clinic or go to a hospital today/);
  assert.match(toothacheNote(false), /first free dentist/);
  assert.doesNotMatch(toothacheNote(false), /come to the clinic/);
  assert.match(toothacheNote(false), /clinic or a hospital today/);
});

test('book.js: the front desk can show every day the patient flow offers, and every booked day', () => {
  const now = new Date(2026, 11, 7, 19, 0); // Mon 7 Dec 2026, 7pm Malaysia time: today is over
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  assert.deepEqual(deskDays(now, []).map(iso), openDays(now, 6).map(iso));
  for (const t of TREATMENTS) {
    for (const d of bookDays(now, t.id, 'any', [], 6)) {
      const slot = freeStarts(d, now, t.id, 'any', [])[0];
      const b = makeBooking({ treatment: t.id, dentist: slot.dentist, day: d, min: slot.min, name: 'Nurul Contoh', email: 'nurul@example.com' }, now);
      assert.ok(deskDays(now, [b]).map(iso).includes(iso(d)), `${t.id} on ${iso(d)}`);
    }
  }
  const far = { id: 'far', treatment: 'checkup', dentist: 'aina', day: '2027-01-20', min: 600 };
  const past = { id: 'past', treatment: 'checkup', dentist: 'aina', day: '2026-12-01', min: 600 };
  const near = { id: 'near', treatment: 'checkup', dentist: 'aina', day: '2026-12-08', min: 600 };
  const days = deskDays(now, [far, past, near, { ...far, id: 'far2', min: 660 }]).map(iso);
  assert.ok(days.includes('2027-01-20'), 'a booked far day appears');
  assert.ok(!days.includes('2026-12-01'), 'past bookings do not');
  assert.equal(new Set(days).size, days.length, 'no day twice');
  assert.deepEqual(days, days.slice().sort(), 'in date order');
  const js = readFileSync(new URL('../../demos/clinic/book.js', import.meta.url), 'utf8');
  const desk = js.slice(js.indexOf('function renderDesk'));
  assert.match(desk, /deskDays\(now, bookings\)/);
  assert.doesNotMatch(desk, /openDays\(/);
  const confirm = js.slice(js.indexOf('function confirmBooking'), js.indexOf('function downloadIcs'));
  assert.match(confirm, /state\.deskDay = b\.day/, 'the desk opens on the day just booked');
});

test('book.js: day labels, open days, desk rows', () => {
  const now = new Date(2026, 11, 14, 10, 0); // Mon 14 Dec 2026
  assert.equal(dayLabel(new Date(2026, 11, 14), now), 'Today');
  assert.equal(dayLabel('2026-12-15', now), 'Tomorrow');
  assert.equal(dayLabel('2026-12-16', now), 'Wed 16 Dec');
  assert.equal(dayLabelLong('2026-12-15', now), 'Tomorrow, Tue 15 Dec');
  assert.equal(dayLabelLong('2026-12-16', now), 'Wed 16 Dec');
  const xmas = openDays(new Date(2026, 11, 22), 6).map((d) => d.getDate());
  assert.deepEqual(xmas, [22, 23, 24, 26, 28, 29], 'no Sunday, no 25 Dec');
  for (const d of openDays(now, 20)) assert.ok(d.getDay() !== 0 && !HOLIDAYS.includes(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`));
  const mine = [{ id: 'x1', treatment: 'checkup', dentist: 'aina', day: '2026-12-16', min: 600, name: 'Nurul Contoh', email: 'nurul@example.com', arrived: true }];
  const cols = deskColumns('2026-12-16', mine);
  assert.deepEqual(cols.map((c) => c.dentist), DENTISTS.map((d) => d.id), 'one column per dentist, in order');
  for (const c of cols) assert.deepEqual(c.rows.map((r) => r.min), c.rows.map((r) => r.min).slice().sort((a, b) => a - b));
  const me = cols.flatMap((c) => c.rows).filter((r) => r.mine);
  assert.equal(me.length, 1);
  assert.deepEqual([me[0].patient, me[0].treatment, me[0].arrived, me[0].id, me[0].returning], ['Nurul Contoh', 'Check-up & cleaning', true, 'x1', false]);
  assert.equal(cols.find((c) => c.dentist === 'aina').rows.some((r) => r.mine), true);
  const ret = deskColumns('2026-12-16', [{ ...mine[0], returning: true }]).flatMap((c) => c.rows).find((r) => r.mine);
  assert.equal(ret.returning, true);
  assert.ok(cols.flatMap((c) => c.rows).filter((r) => !r.mine).every((r) => /Contoh$/.test(r.patient)));
});

test('book.js: allStarts lists every cell with taken ones marked; sortMine; ', () => {
  const now = new Date(2026, 11, 14, 10, 0);
  const day = new Date(2026, 11, 16);
  const all = allStarts(day, now, 'checkup', 'any', []);
  assert.equal(all.length, 17);
  assert.equal(all[0].min, 540);
  assert.equal(all.at(-1).min, 1020, '45-minute visit: last start 5.00pm');
  const free = freeStarts(day, now, 'checkup', 'any', []).map((s) => s.min);
  assert.deepEqual(all.filter((s) => s.free).map((s) => s.min), free);
  const rav = allStarts(day, now, 'whitening', 'ravi', []);
  assert.equal(rav.length, 18);
  const taken = rav.filter((s) => !s.free);
  assert.ok(taken.length > 0 && taken.every((s) => exampleTaken(day, s.min, 'ravi')), 'greyed cells are the example taken ones');
  const mineB = makeBooking({ treatment: 'whitening', dentist: 'ravi', day: '2026-12-16', min: rav.find((s) => s.free).min, name: 'N Contoh', email: 'n@example.com' }, now);
  assert.equal(allStarts(day, now, 'whitening', 'ravi', [mineB]).find((s) => s.min === mineB.min).free, false);
  const sameDay = allStarts(new Date(2026, 11, 14), now, 'whitening', 'ravi', []);
  assert.equal(sameDay[0].min, 660, 'same-day times start 60 minutes ahead');
  assert.deepEqual(allStarts(new Date(2026, 11, 20), now, 'checkup', 'any', []), [], 'Sunday');
  const mk = (day, min) => ({ id: `${day}-${min}`, treatment: 'checkup', dentist: 'aina', day, min });
  const list = [mk('2026-12-16', 1020), mk('2026-12-16', 600), mk('2026-12-13', 600), mk('2026-12-14', 540), mk('2026-12-15', 540)];
  assert.deepEqual(sortMine(list, now).map((b) => b.id), ['2026-12-14-540', '2026-12-15-540', '2026-12-16-600', '2026-12-16-1020']);
});

test('book.js: list helpers and the double-booking re-check', () => {
  const now = new Date(2026, 11, 14, 10, 0);
  const a = { id: 'a', treatment: 'checkup', dentist: 'aina', day: '2026-12-16', min: 600, arrived: false };
  const b = { ...a, id: 'b', min: 660 };
  assert.deepEqual(replaceBooking([a], b, 'a').map((x) => x.id), ['b']);
  assert.deepEqual(replaceBooking([a], b, null).map((x) => x.id).sort(), ['a', 'b']);
  assert.deepEqual(removeBooking([a, b], 'a').map((x) => x.id), ['b']);
  assert.equal(toggleArrived([a], 'a')[0].arrived, true);
  assert.equal(toggleArrived(toggleArrived([a], 'a'), 'a')[0].arrived, false);
  // A start that is free, then taken by a booking another tab saved.
  const day = new Date(2026, 11, 16);
  const start = freeStarts(day, now, 'whitening', 'ravi', [])[0];
  assert.equal(resolveSlot(day, now, 'whitening', 'ravi', start.min, []), 'ravi');
  const other = makeBooking({ treatment: 'whitening', dentist: 'ravi', day: '2026-12-16', min: start.min, name: 'Other Contoh', email: 'o@example.com' }, now);
  assert.equal(resolveSlot(day, now, 'whitening', 'ravi', start.min, [other]), null);
  assert.equal(resolveSlot(day, now, 'whitening', 'any', start.min, [other]), null, 'only Dr. Ravi does whitening');
  // "any": falls to another dentist when the preferred one has just been taken (computed, not guessed).
  const hit = freeStarts(day, now, 'checkup', 'any', []).find((s) => freeStarts(day, now, 'checkup', 'any', [
    makeBooking({ treatment: 'checkup', dentist: s.dentist, day: '2026-12-16', min: s.min, name: 'X Contoh', email: 'x@example.com' }, now)]).some((t) => t.min === s.min));
  assert.ok(hit, 'a start where another dentist stays free');
  const taken = makeBooking({ treatment: 'checkup', dentist: hit.dentist, day: '2026-12-16', min: hit.min, name: 'X Contoh', email: 'x@example.com' }, now);
  const alt = resolveSlot(day, now, 'checkup', 'any', hit.min, [taken], hit.dentist);
  assert.ok(alt && alt !== hit.dentist);
});

test('book.js: makeStore survives storage that throws, and keeps bookings for the visit', () => {
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); } };
  const s = makeStore(broken);
  assert.deepEqual(loadBookings(s), []);
  const now = new Date(2026, 11, 14, 10, 0);
  const b = makeBooking({ treatment: 'checkup', dentist: 'aina', day: '2026-12-16', min: 600, name: 'N Contoh', email: 'n@example.com' }, now);
  saveBookings(s, [b]);
  assert.equal(s.failed, true);
  assert.deepEqual(loadBookings(s).map((x) => x.id), [b.id]);
  const data = new Map();
  const ok = makeStore({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) });
  saveBookings(ok, [b]);
  assert.equal(ok.failed, false);
  assert.ok(data.has(STORAGE_KEY));
  data.set(STORAGE_KEY, '[]'); // another tab changes it: the store reads the real one
  assert.deepEqual(loadBookings(ok), []);
});

test('example bookings include a display-only Follow-up visit; dayBoard labels it', () => {
  assert.ok(!TREATMENTS.some((t) => /follow/i.test(t.name)), 'not a bookable treatment');
  const day = new Date(2026, 11, 9);
  const list = exampleBookings(day);
  assert.deepEqual(exampleBookings(day), list, 'deterministic');
  assert.ok(list.some((b) => b.treatment === 'followup'));
  const labels = dayBoard(day, []).flatMap((c) => c.rows.map((r) => r.label));
  assert.ok(labels.some((l) => / · Follow-up visit$/.test(l)), 'dayBoard shows the label');
  for (const dent of ['aina', 'weiling', 'ravi']) {
    const mine = [];
    for (let d = 1; d <= 24; d++) mine.push(...exampleBookings(new Date(2026, 11, d)).filter((b) => b.dentist === dent));
    assert.ok(new Set(mine.map((b) => b.treatment)).size >= 2, `${dent} has more than one kind of example visit`);
  }
});

test('book page: the Front desk time column never breaks a time', () => {
  const html = readFileSync(new URL('../../demos/clinic/book.html', import.meta.url), 'utf8');
  assert.match(html, /\.desk \.time\s*\{[^}]*white-space:\s*nowrap/);
  assert.match(html, /\.desk li\s*\{[^}]*grid-template-columns:\s*minmax\(64px, max-content\) 1fr/);
});

test('tags toggle: the label changes, so no aria-pressed', () => {
  const js = readFileSync(new URL('../../demos/tags.js', import.meta.url), 'utf8');
  assert.doesNotMatch(js, /aria-pressed/);
  assert.match(js, /Show tags/);
  assert.match(js, /vf-demo-tags/);
});

test('chat: changing the date or moving a visit is a change too, in English or Malay', () => {
  for (const q of ['can I change the time?', 'can I change the date?', 'can I move my appointment?', 'boleh tukar masa?', 'nak tukar tarikh']) {
    assert.match(reply(q), /change or cancel on the Book page/, q);
    assert.doesNotMatch(reply(q), /Monday to Saturday/, q);
  }
});

// Review: bare "move my" and "tukar" caught a stiff jaw, a new filling, dentures and another dentist.
test('chat: moving a jaw or replacing a filling is not a change of booking', () => {
  for (const q of ["I can't move my jaw", 'it clicks when I move my jaw', 'tukar tampalan lama, boleh?', 'nak tukar gigi palsu', 'boleh tukar dentist?']) {
    assert.doesNotMatch(reply(q), /change or cancel on the Book page/, q);
  }
  for (const q of ['can I move my booking?', 'move my visit to Friday', 'nak tukar temujanji', 'tukar appointment boleh?']) {
    assert.match(reply(q), /change or cancel on the Book page/, q);
  }
});

test('booking for my child: the child\'s name is asked, kept and shown on the front desk', async () => {
  const { patientName } = await import('../../demos/clinic/booking.js');
  const { detailsProblem } = await import('../../demos/clinic/book.js');
  const base = { treatment: 'child', dentist: 'weiling', day: '2026-12-09', min: 600, name: 'Nurul Contoh', email: 'nurul@example.com' };
  const kid = makeBooking({ ...base, who: 'child', child: '  Adam Contoh ' }, wed());
  assert.equal(kid.child, 'Adam Contoh');
  assert.equal(patientName(kid), 'Adam Contoh');
  const mine = makeBooking({ ...base, who: 'me', child: 'Adam Contoh' }, wed());
  assert.equal(mine.child, '', 'no child name when the visit is for me');
  assert.equal(patientName(mine), 'Nurul Contoh');
  const row = dayBoard(wed(), [kid]).find((c) => c.dentist === 'weiling').rows.find((r) => r.mine);
  assert.match(row.label, /^Adam Contoh · /);

  const ok = { who: 'child', name: 'Nurul Contoh', child: 'Adam Contoh', email: 'nurul@example.com' };
  assert.equal(detailsProblem(ok), null);
  assert.deepEqual(detailsProblem({ ...ok, child: '' }), ['child', "Please type your child's name."]);
  assert.equal(detailsProblem({ ...ok, who: 'me', child: '' }), null);
  assert.deepEqual(detailsProblem({ ...ok, name: '' }), ['name', 'Please type your name.']);
  assert.deepEqual(detailsProblem({ ...ok, email: 'x' }), ['email', 'Please type an email address like nurul@example.com.']);

  const src = readFileSync(new URL('../../demos/clinic/book.js', import.meta.url), 'utf8');
  assert.match(src, /el\('label', \{ for: 'f-child', text: "Child's name" \}\)/, 'a labelled child name field');
  assert.match(src, /childField\.hidden = v !== 'child'/, 'shown only for a child visit');
  // Review: screen readers announce "required" only from the attribute, so it follows the field in and out.
  assert.match(src, /childIn\.required = state\.who === 'child'/, 'required when the page opens on a child visit');
  assert.match(src, /childIn\.required = v === 'child'/, 'required follows the switch');
  assert.match(src, /rows\.push\(\["Child's name", b\.child\]\)/, 'the summary shows it');
});

test('pages: plain facts, no testimonial-like lines or soft promises about how a visit will feel', () => {
  const SOFT = [
    /take their time/i, /feels? like a game/i, /most people start/i, /many people are/i, /at (their|your) pace/i,
    /will go slowly/i, /feel at home/i, /friendly check/i, /good for a first visit/i,
  ];
  for (const p of PAGES) {
    const t = squash(readPage(p).root.querySelector('main').text);
    for (const re of SOFT) assert.doesNotMatch(t, re, `${p}: ${re}`);
  }
  const src = readFileSync(new URL('../../demos/clinic/book.js', import.meta.url), 'utf8');
  for (const re of SOFT) assert.doesNotMatch(src, re, `book.js: ${re}`);
  assert.ok(squash(readPage('dentists.html').root.text).includes('She shows your child each tool before she uses it.'));
  assert.ok(squash(readPage('index.html').root.querySelector('section#why').text).includes("A children's corner in the waiting room."));
});
