// The made-up businesses in the WhatsApp demo. Every fact a bot states is listed in that business's `facts`
// (shown on the page as "What the assistant knows"); the café's and the clinic's match their own demo pages.
import { fmtDay, fmtTime, isoDay, openDays, slots, taken } from './calendar.js';
import { money, rm, cartText, cartTotal, FALLBACK_TEXT } from './engine.js';

// Checked before the hours words: "close to the LRT" asks where we are, and "traffic jam" is not "jam" (o'clock).
const LOCATION_NEAR = { id: 'where', keys: [], re: /\bclose to\b/ };
const TRAFFIC = { id: 'traffic', keys: ['traffic'] };
const TRAFFIC_ANSWER = { text: FALLBACK_TEXT, person: true };

const H60 = { every: 60, lead: 60, lastGap: 60 };
const P15 = { every: 15, lead: 30, lastGap: 15 };
const pad = (n) => String(n).padStart(2, '0');
const fromIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const dayOptions = (hours, holidays, now, skipTaken = false) =>
  openDays(hours, holidays, now, { ...H60, skipTaken }).map((d) => ({ id: isoDay(d), label: fmtDay(d) }));
const timeOptions = (hours, iso, now, withTaken) => {
  const day = fromIso(iso);
  return slots(hours, day, now, H60).map((m) => {
    const busy = withTaken && taken(day, m);
    return { id: String(m), label: busy ? `${fmtTime(m)} · taken` : fmtTime(m), ...(busy ? { disabled: true } : {}) };
  });
};
const range = (n) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }));

// ---------------------------------------------------------------- Kopi Contoh (café)
const CAFE_HOURS = [[480, 1200], [450, 1080], null, [450, 1080], [450, 1080], [450, 1080], [480, 1200]];
const CAFE_ITEMS = [
  { id: 'kopi-o', name: 'Kopi O', price: 350, keys: ['kopi o', 'kopi'] },
  { id: 'kaya-toast', name: 'Kaya butter toast', price: 600, keys: ['kaya toast', 'kaya', 'toast', 'roti'] },
  { id: 'flat-white', name: 'Flat white', price: 1100, keys: ['flat white'] },
  { id: 'eggs', name: 'Half-boiled eggs', price: 450, keys: ['half boiled', 'egg', 'telur'] },
  { id: 'chiffon', name: 'Pandan chiffon', price: 750, keys: ['chiffon', 'pandan', 'kek', 'cake'] },
  { id: 'teh-tarik', name: 'Iced teh tarik', price: 500, keys: ['teh tarik', 'teh'] },
];
const HAMPER = { name: 'CNY Kopi Hamper', price: 11800, ships: '12 Jan' };
const CAFE_HOURS_TEXT = [
  'Monday 7.30am – 6pm', 'Tuesday closed', 'Wednesday – Friday 7.30am – 6pm', 'Saturday – Sunday 8am – 8pm',
];

const cafe = {
  id: 'cafe',
  name: 'Kopi Contoh',
  kind: 'Café',
  staff: 'Mei, Kopi Contoh team',
  greeting: 'Hi! This is the Kopi Contoh assistant. Ask me anything, or pick an option below.',
  hours: CAFE_HOURS,
  holidays: [],
  facts: [
    { label: 'Menu', lines: CAFE_ITEMS.map((x) => `${x.name} — ${money(x.price)}`) },
    { label: 'CNY hamper', lines: [`${HAMPER.name} — ${money(HAMPER.price)}, pre-order, ships from ${HAMPER.ships}`] },
    { label: 'Hours', lines: CAFE_HOURS_TEXT },
    { label: 'Where', lines: ['Taman Contoh, Selangor (a made-up place)'] },
    { label: 'Note', lines: ['Example prices for this demo.'] },
  ],
  menu: [
    { id: 'menu', label: 'Menu & prices' },
    { id: 'order', label: 'Order for pickup' },
    { id: 'table', label: 'Book a table' },
    { id: 'hamper', label: 'CNY hamper' },
    { id: 'hours', label: 'Opening hours' },
  ],
  intents: [
    { id: 'person', keys: ['person', 'human', 'staff', 'manager', 'boss', 'complain', 'orang'] },
    { id: 'hamper', keys: ['hamper', 'cny', 'chinese new year', 'tahun baru cina', 'gift'] },
    { id: 'table', keys: ['table', 'reserve', 'reservation', 'book', 'tempah', 'meja', 'seat'] },
    { id: 'order', keys: ['order', 'pickup', 'pick up', 'takeaway', 'take away', 'tapau', 'bungkus', 'pesan'] },
    LOCATION_NEAR,
    TRAFFIC,
    { id: 'hours', keys: ['hour', 'open', '=close', '=closes', 'closed', 'closing', 'buka', 'tutup', 'pukul', 'what time', '=jam'] },
    { id: 'where', keys: ['where', 'address', 'location', 'alamat', 'mana', 'direction', 'map'] },
    {
      id: 'menu',
      keys: ['menu', 'price', 'how much', 'berapa', 'harga', 'kopi', 'coffee', 'toast', 'kaya', 'drink', 'food',
        'makan', 'minum', 'teh', 'egg', 'chiffon', 'cake', 'flat white'],
    },
    { id: 'greet', keys: ['hi', 'hello', 'hai', 'helo', 'hey', 'salam', 'good morning', 'selamat'] },
  ],
  answers: {
    menu: `Our menu: ${CAFE_ITEMS.map((x) => `${x.name} ${money(x.price)}`).join(' · ')}.`,
    hours: "We're open Monday 7.30am to 6pm, closed on Tuesday, Wednesday to Friday 7.30am to 6pm, and Saturday and Sunday 8am to 8pm.",
    where: "We're in Taman Contoh, Selangor (a made-up place for this demo).",
    traffic: TRAFFIC_ANSWER,
    greet: 'Hi! Ask me about the menu, opening hours or where we are, or order for pickup.',
  },
  flows: {
    order: {
      steps: [
        { key: 'cart', kind: 'cart', ask: 'What would you like?', items: CAFE_ITEMS },
        {
          key: 'time',
          kind: 'pick',
          ask: 'When will you pick it up?',
          options: (ctx, now) => {
            const [day] = openDays(CAFE_HOURS, [], now, P15, 1);
            const today = isoDay(day) === isoDay(now);
            return slots(CAFE_HOURS, day, now, P15).slice(0, 8).map((m) => ({
              id: `${isoDay(day)}T${pad(Math.floor(m / 60))}:${pad(m % 60)}`,
              label: today ? fmtTime(m) : `${fmtDay(day)}, ${fmtTime(m)}`,
            }));
          },
        },
        {
          key: 'ok',
          kind: 'confirm',
          ask: (ctx) => `${cartText(CAFE_ITEMS, ctx.cart)}, total ${money(cartTotal(CAFE_ITEMS, ctx.cart))}, pickup ${when(ctx)}. Place the order?`,
        },
      ],
      done: (ctx, now, chat) => {
        const ref = `K-${1043 + chat.records.filter((r) => r.ref).length}`;
        const items = cartText(CAFE_ITEMS, ctx.cart);
        const total = money(cartTotal(CAFE_ITEMS, ctx.cart));
        return {
          say: [`Done! Order ${ref}: ${items}. Total ${total}. Pickup ${when(ctx)}. Pay at the counter when you collect.`],
          record: { kind: 'order', ref, summary: `${ref} · Pickup · ${items} · ${total} · ${when(ctx)}` },
        };
      },
    },
    table: {
      steps: [
        {
          key: 'party',
          kind: 'pick',
          ask: 'How many people?',
          options: () => [...['2', '3', '4', '5', '6'].map((n) => ({ id: n, label: n })), { id: '7+', label: '7 or more' }],
        },
        { key: 'day', kind: 'pick', ask: 'Which day?', when: (ctx) => ctx.party !== '7+', options: (ctx, now) => dayOptions(CAFE_HOURS, [], now) },
        { key: 'time', kind: 'pick', ask: 'What time?', when: (ctx) => ctx.party !== '7+', options: (ctx, now) => timeOptions(CAFE_HOURS, ctx.day, now, false) },
        {
          key: 'ok',
          kind: 'confirm',
          when: (ctx) => ctx.party !== '7+',
          ask: (ctx) => `A table for ${ctx.party} on ${ctx.dayLabel} at ${ctx.timeLabel}. Shall I book it?`,
        },
      ],
      done: (ctx) => {
        if (ctx.party === '7+') return { say: ["For 7 or more, the team will sort it out with you. I've passed this on."], person: true };
        return {
          say: [`Booked: a table for ${ctx.party} on ${ctx.dayLabel} at ${ctx.timeLabel}. See you then!`],
          record: { kind: 'booking', summary: `Table for ${ctx.party} · ${ctx.dayLabel}, ${ctx.timeLabel}` },
        };
      },
    },
    hamper: {
      steps: [
        {
          key: 'qty',
          kind: 'pick',
          ask: `The ${HAMPER.name} is ${money(HAMPER.price)}, a pre-order that ships from ${HAMPER.ships}. How many?`,
          options: () => range(3),
        },
        { key: 'ok', kind: 'confirm', ask: (ctx) => `${ctx.qty} × ${HAMPER.name}, ${money(HAMPER.price * Number(ctx.qty))}. Confirm the pre-order?` },
      ],
      done: (ctx) => {
        const line = `${ctx.qty} × ${HAMPER.name}`;
        const total = money(HAMPER.price * Number(ctx.qty));
        return {
          say: [
            `Noted: ${line}, ${total}. It's a pre-order and ships from ${HAMPER.ships}.`,
            { kind: 'link', text: 'Finish the pre-order in our online shop (demo)', href: '../shop/#/p/cny-hamper' },
          ],
          record: { kind: 'order', summary: `Hamper pre-order · ${line} · ${total}` },
        };
      },
    },
  },
  examples: [
    {
      name: 'Siti Contoh', ago: 12, history: { count: 3, noun: 'order', daysAgo: 21 },
      log: [['customer', 'Nak tapau 2 kopi o dengan 1 kaya toast'], ['bot', 'Done! Order K-1041: 2 × Kopi O, 1 × Kaya butter toast for pickup. Pay at the counter when you collect.']],
      record: { kind: 'order', ref: 'K-1041', summary: 'K-1041 · Pickup · 2 × Kopi O, 1 × Kaya butter toast' },
    },
    {
      name: 'Wei Jie Contoh', ago: 40, history: { count: 1, noun: 'order', daysAgo: 60 },
      log: [['customer', 'Table for 6 this Saturday evening?'], ['bot', 'Booked: a table for 6 on Saturday at 7pm. See you then!']],
      record: { kind: 'booking', summary: 'Table for 6 · Saturday, 7pm' },
    },
    {
      name: 'Priya Contoh', ago: 75, person: true,
      log: [['customer', 'Do you cater for an office party of 30?'], ['bot', FALLBACK_TEXT]],
    },
  ],
};

// ---------------------------------------------------------------- shared by the clinic and the workshop
const MON_SAT_9_6 = [null, [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080]];
const HOURS_KEYS = ['hour', 'open', '=close', '=closes', 'closed', 'closing', 'buka', 'tutup', 'pukul', 'what time', '=jam', 'sunday', 'ahad', 'holiday', 'cuti'];
const WHERE_KEYS = ['where', 'address', 'location', 'alamat', 'mana', 'direction', 'map'];
const PERSON_KEYS = ['person', 'human', 'staff', 'manager', 'boss', 'complain', 'orang'];
const GREET_KEYS = ['hi', 'hello', 'hai', 'helo', 'hey', 'salam', 'good morning', 'selamat'];
const WHERE_TEXT = "We're in Taman Contoh, Selangor (a made-up place for this demo).";
const pick = (key, ask, options, when) => ({ key, kind: 'pick', ask, options, ...(when ? { when } : {}) });

// ---------------------------------------------------------------- Klinik Gigi Contoh (dental clinic)
export const CLINIC_SERVICES = [
  { id: 'checkup', name: 'Check-up & cleaning', from: 120 },
  { id: 'fillings', name: 'Fillings', from: 150 },
  { id: 'whitening', name: 'Whitening', from: 600 },
];
const DENTISTS = [
  { id: 'aina', name: 'Dr. Aina', does: 'family dentistry' },
  { id: 'weiling', name: 'Dr. Wei Ling', does: "children's dentistry" },
  { id: 'ravi', name: 'Dr. Ravi', does: 'fillings and whitening' },
];
const CLINIC_HOLIDAYS = ['2026-12-25', '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08'];
const PAIN_TEXT = "Sorry you're in pain. I've told the team and someone will reply here soon. For a medical emergency, go to the nearest hospital.";
const CLINICAL_TEXT = "Our dentists can answer that. I've passed your question to the team.";
const TREATMENT = 'whitening|whiten|fillings?|cleaning|clean|scaling|check-?up|tampal|putih';
const CLINICAL_RE = new RegExp(
  '^(?!.*\\b(my|i\'?m|i am|im|i have|in pain|hurting|gigi saya)\\b)(?:' +
    '.*?\\b(does|do|will|would|is|are|can)\\b[^.?!,]*\\b(hurt|hurts|painful|pain)\\b' +
    '|.*\\bhow (painful|sakit)\\b' +
    `|.*\\b(${TREATMENT})\\b[^.?!,]*\\b(hurt|hurts|painful|sakit)\\b)`,
);
// Safe / side effects / suitable / medicines are for the dentists too, but only when the question names something dental
// ("is the car park safe?" and "selamat pagi" are not), as in the clinic page's chat.
const SAFETY_RE = new RegExp(
  '^(?=.*\\b(safe|side effects?|suitable|selamat(?! (pagi|petang|tengah|malam|siang|datang))|panadol|paracetamol|painkillers?|' +
    'antibiotics?|medicines?|medication|ubat)\\b)' +
    '(?=.*\\b(whiten(ing)?|fillings?|clean(ing)?|scaling|check-?up|tooth|teeth|gum|gums|gigi|gusi|braces|x-?rays?|tampal|putih)\\b)',
);
const withWhom = (ctx) => (ctx.dentist === 'any' ? 'the first free dentist' : ctx.dentistLabel);

const CLINIC_PRICE_TEXT = 'Prices depend on what the dentist finds; they tell you the price before any treatment. Would you like to book a check-up?';
// Price questions ("what do you charge", "murah tak"): no RM figure, ever (pinned rule for clinic bots).
const CLINIC_PRICE_ASK =
  'Prices depend on the treatment, and the dentist confirms the price at your check-up, before any treatment. Would you like to book a check-up, or see our services?';
const clinic = {
  id: 'clinic',
  name: 'Klinik Gigi Contoh',
  kind: 'Dental clinic',
  staff: 'Farah, front desk',
  greeting: 'Hi! This is the Klinik Gigi Contoh assistant. Ask me anything, or pick an option below.',
  hours: MON_SAT_9_6,
  holidays: CLINIC_HOLIDAYS,
  facts: [
    { label: 'Services', lines: CLINIC_SERVICES.map((x) => x.name) },
    { label: 'Dentists', lines: DENTISTS.map((d) => `${d.name} — ${d.does}`) },
    { label: 'Hours', lines: ['Monday – Saturday 9am – 6pm', 'Sunday & public holidays closed', 'Public holidays in this demo: 25 Dec, 1 Jan, 6–8 Feb'] },
    { label: 'Where', lines: ['Taman Contoh, Selangor (a made-up place)'] },
  ],
  menu: [
    { id: 'services', label: 'Services' },
    { id: 'book', label: 'Book a visit' },
    { id: 'hours', label: 'Opening hours' },
  ],
  intents: [
    // A question about whether a treatment hurts is clinical; the page has no answer, so a person takes it.
    // It only fires when nobody says it is theirs (my, I'm, I have, hurting...), and its search stops at a comma,
    // so "can you help, my tooth hurts" is still pain.
    { id: 'clinical', keys: [], re: CLINICAL_RE },
    // Symptoms a price word must not pull away from a person: "my tooth is cracked, how much?" is pain.
    { id: 'pain', keys: ['pain', 'toothache', 'sakit', 'emergency', 'urgent', 'bleed', 'berdarah', 'swollen', 'swell', 'bengkak', 'hurt',
      'fever', 'demam', 'crack', 'broke', 'patah', 'loose', 'goyang', 'sensitive', 'ngilu', 'abscess', 'nanah', 'itch'] },
    // After pain: "my gum is bleeding, is it safe?" is pain.
    { id: 'clinical', keys: [], re: SAFETY_RE },
    { id: 'person', keys: PERSON_KEYS },
    LOCATION_NEAR,
    TRAFFIC,
    { id: 'book', keys: ['book', 'appointment', 'temujanji', 'slot', 'reserve', 'schedule', 'tempah', 'visit'] },
    { id: 'hours', keys: HOURS_KEYS },
    { id: 'where', keys: WHERE_KEYS },
    // After pain and clinical, so "my tooth hurts, how much?" still goes to a person.
    {
      id: 'price',
      // Whole words where a prefix would catch other words: "feel", "charger", "kosong".
      keys: ['price', 'cost', 'how much', 'berapa', 'harga', '=fee', '=fees', '=charge', 'charges', 'rate', 'quote', '=kos', 'murah', 'mahal',
        'expensive', 'cheap'],
    },
    {
      id: 'services',
      keys: ['service', 'check', 'clean', 'scaling', 'filling', 'tampal', 'whiten', 'putih', 'child', 'kid', 'anak', 'dentist', 'doktor',
        'doctor'],
    },
    { id: 'greet', keys: GREET_KEYS },
  ],
  answers: {
    clinical: { text: CLINICAL_TEXT, person: true },
    traffic: TRAFFIC_ANSWER,
    pain: { text: PAIN_TEXT, person: true },
    price: CLINIC_PRICE_ASK,
    services: `${CLINIC_SERVICES.map((x) => x.name).join(' · ')}. Our dentists: ${DENTISTS.map((d) => `${d.name} (${d.does})`).join(', ')}. ${CLINIC_PRICE_TEXT}`,
    hours: "We're open Monday to Saturday, 9am to 6pm, and closed on Sundays and public holidays.",
    where: WHERE_TEXT,
    greet: 'Hi! Ask me about our services, opening hours or where we are, or book a visit.',
  },
  flows: {
    book: {
      steps: [
        pick('service', 'What would you like to come in for?', () => CLINIC_SERVICES.map((x) => ({ id: x.id, label: x.name }))),
        pick('dentist', 'Any dentist you prefer?', () => [...DENTISTS.map((d) => ({ id: d.id, label: d.name })), { id: 'any', label: 'Any dentist' }]),
        pick('day', 'Which day?', (ctx, now) => dayOptions(MON_SAT_9_6, CLINIC_HOLIDAYS, now, true)),
        pick('time', 'What time?', (ctx, now) => timeOptions(MON_SAT_9_6, ctx.day, now, true)),
        { key: 'ok', kind: 'confirm', ask: (ctx) => `${ctx.serviceLabel} with ${withWhom(ctx)} on ${ctx.dayLabel} at ${ctx.timeLabel}. Book it?` },
      ],
      done: (ctx, now) => ({
        say: ctx.day === isoDay(now)
          ? [`Booked: ${ctx.serviceLabel} with ${withWhom(ctx)} today (${ctx.dayLabel}) at ${ctx.timeLabel}. See you later today!`]
          : [
            `Booked: ${ctx.serviceLabel} with ${withWhom(ctx)} on ${ctx.dayLabel} at ${ctx.timeLabel}. We'll remind you the day before.`,
            {
              kind: 'preview',
              text: `Reminder: you have a visit at Klinik Gigi Contoh tomorrow, ${ctx.dayLabel}, at ${ctx.timeLabel} with ${withWhom(ctx)}. Reply here if you need to change it.`,
            },
          ],
        record: { kind: 'booking', summary: `${ctx.serviceLabel} · ${withWhom(ctx)} · ${ctx.dayLabel}, ${ctx.timeLabel}` },
      }),
    },
  },
  examples: [
    {
      name: 'Jenny Contoh', ago: 8, history: { count: 2, noun: 'visit', daysAgo: 180 },
      log: [['customer', 'Can I book a check-up for my son?'], ['bot', "Booked: Check-up & cleaning with Dr. Wei Ling. We'll remind you the day before."]],
      record: { kind: 'booking', summary: 'Check-up & cleaning · Dr. Wei Ling' },
    },
    {
      name: 'Rahman Contoh', ago: 25, history: { count: 1, noun: 'visit', daysAgo: 400 }, person: true,
      log: [['customer', 'Sakit gigi teruk sejak semalam'], ['bot', PAIN_TEXT]],
    },
    {
      name: 'Grace Contoh', ago: 120,
      log: [['customer', 'Do you do whitening? How much?'], ['bot', CLINIC_PRICE_TEXT]],
    },
  ],
};

// ---------------------------------------------------------------- Bengkel Contoh (car workshop)
const WORKSHOP_SERVICES = [
  { id: 'minor', name: 'Minor service' },
  { id: 'major', name: 'Major service' },
  { id: 'tyres', name: 'Tyre change', unit: 'a tyre' },
  { id: 'brakes', name: 'Brake pads (front)' },
  { id: 'aircond', name: 'Aircond check' },
];
const SIZES = [
  { id: 'small', label: 'Small car', noun: 'a small car' },
  { id: 'sedan', label: 'Sedan', noun: 'a sedan' },
  { id: 'suv', label: 'SUV', noun: 'an SUV' },
  { id: 'mpv', label: 'MPV', noun: 'an MPV' },
];
/** Example price ranges in whole ringgit, [low, high] per car size. */
export const WORKSHOP_PRICES = {
  minor: { small: [150, 180], sedan: [170, 210], suv: [190, 240], mpv: [190, 240] },
  major: { small: [450, 550], sedan: [500, 620], suv: [580, 720], mpv: [580, 720] },
  tyres: { small: [180, 220], sedan: [220, 280], suv: [280, 380], mpv: [260, 340] },
  brakes: { small: [160, 200], sedan: [180, 240], suv: [220, 300], mpv: [220, 300] },
  aircond: { small: [60, 60], sedan: [60, 60], suv: [60, 60], mpv: [60, 60] },
};
export const JOBS = {
  'J-2041': 'Ready to collect. Minor service, small car: RM 150 to pay at the counter.',
  'J-2043': "Waiting for parts (brake pads). We'll message you here when they arrive.",
  'J-2045': 'Being washed now, ready in about 30 minutes.',
};
/** "RM 170–210", "RM 1,120–1,520" or "RM 60". */
const priceRange = ([lo, hi]) => (lo === hi ? rm(lo) : `${rm(lo)}–${hi.toLocaleString('en-US')}`);
const lowest = (id) => Math.min(...Object.values(WORKSHOP_PRICES[id]).map(([lo]) => lo));
const serviceName = (id) => WORKSHOP_SERVICES.find((x) => x.id === id).name;
const sizeOf = (id) => SIZES.find((x) => x.id === id);
/** The quote line for a service, car size and (for tyres) count. */
function quoteText(ctx) {
  const unit = WORKSHOP_PRICES[ctx.service][ctx.size];
  const what = `${serviceName(ctx.service)}${ctx.tyres ? ` × ${ctx.tyres}` : ''} for ${sizeOf(ctx.size).noun}`;
  if (ctx.tyres) {
    const n = Number(ctx.tyres);
    return `${what}: ${n} × ${priceRange(unit)} = ${priceRange([unit[0] * n, unit[1] * n])}`;
  }
  return `${what}: ${priceRange(unit)}`;
}
const quoteRange = (ctx) => {
  const [lo, hi] = WORKSHOP_PRICES[ctx.service][ctx.size];
  const n = Number(ctx.tyres ?? 1);
  return priceRange([lo * n, hi * n]);
};
const fixed = (ctx) => ctx.service === 'aircond';
const carSteps = [
  pick('service', 'Which service?', () => WORKSHOP_SERVICES.map((x) => ({ id: x.id, label: x.name }))),
  pick('size', 'What size is your car?', () => SIZES.map((x) => ({ id: x.id, label: x.label }))),
  pick('tyres', 'How many tyres?', () => ['1', '2', '4'].map((n) => ({ id: n, label: n })), (ctx) => ctx.service === 'tyres'),
];
const jobOf = (text) => {
  const m = String(text).match(/\bj?\s*-?\s*(\d{4})\b/i);
  if (!m) return null;
  const id = `J-${m[1]}`;
  return JOBS[id] ? id : 'other';
};

const workshop = {
  id: 'workshop',
  name: 'Bengkel Contoh',
  kind: 'Car workshop',
  staff: 'Kumar, service advisor',
  greeting: 'Hi! This is the Bengkel Contoh assistant. Ask me anything, or pick an option below.',
  hours: MON_SAT_9_6,
  holidays: [],
  facts: [
    {
      label: 'Services',
      lines: WORKSHOP_SERVICES.map((x) => (x.id === 'aircond' ? `${x.name} — ${rm(lowest(x.id))}` : `${x.name} — from ${rm(lowest(x.id))}${x.unit ? ` ${x.unit}` : ''}`)),
    },
    {
      label: 'Price ranges by car size',
      lines: WORKSHOP_SERVICES.map((x) => `${x.name}: ${SIZES.map((z) => `${z.label} ${priceRange(WORKSHOP_PRICES[x.id][z.id])}`).join(' · ')}`),
    },
    { label: 'Jobs in today', lines: Object.entries(JOBS).map(([id, status]) => `${id}: ${status}`) },
    { label: 'Hours', lines: ['Monday – Saturday 9am – 6pm', 'Sunday closed'] },
    { label: 'Where', lines: ['Taman Contoh, Selangor (a made-up place)'] },
    { label: 'Note', lines: ['Example prices for this demo. Final price after we inspect the car.'] },
  ],
  menu: [
    { id: 'quote', label: 'Get a price' },
    { id: 'book', label: 'Book a service' },
    { id: 'ready', label: 'Is my car ready?' },
    { id: 'hours', label: 'Opening hours' },
  ],
  intents: [
    { id: 'person', keys: [...PERSON_KEYS, 'mechanic', 'mekanik', 'foreman'] },
    { id: 'ready', keys: ['ready', 'siap', 'collect', 'ambil', 'status'], re: /\bj\s*-?\s*\d{4}\b/ },
    { id: 'book', keys: ['book', 'appointment', 'tempah', 'hantar', 'send my car', 'slot'] },
    LOCATION_NEAR,
    TRAFFIC,
    { id: 'hours', keys: HOURS_KEYS },
    {
      id: 'quote',
      keys: ['quote', 'price', 'how much', 'berapa', 'harga', 'cost', 'kos', 'service', 'tyre', 'tayar', 'brake', 'brek',
        'aircond', 'oil', 'minyak'],
    },
    { id: 'where', keys: WHERE_KEYS },
    { id: 'greet', keys: GREET_KEYS },
  ],
  answers: {
    hours: "We're open Monday to Saturday, 9am to 6pm, and closed on Sundays.",
    where: WHERE_TEXT,
    traffic: TRAFFIC_ANSWER,
    greet: 'Hi! Ask me for a price, book a service, or check if your car is ready.',
  },
  flows: {
    quote: {
      steps: carSteps,
      done: (ctx) => ({ say: [`${quoteText(ctx)}.${fixed(ctx) ? '' : ' Final price after we inspect the car.'}`] }),
    },
    book: {
      steps: [
        ...carSteps,
        pick('day', 'Which day?', (ctx, now) => dayOptions(MON_SAT_9_6, [], now, true)),
        pick('time', 'What time?', (ctx, now) => timeOptions(MON_SAT_9_6, ctx.day, now, true)),
        {
          key: 'ok',
          kind: 'confirm',
          ask: (ctx) => `${serviceName(ctx.service)}${ctx.tyres ? ` × ${ctx.tyres}` : ''} for ${sizeOf(ctx.size).noun} on ${ctx.dayLabel} at ${ctx.timeLabel}. Book it?`,
        },
      ],
      done: (ctx) => {
        const what = `${serviceName(ctx.service)}${ctx.tyres ? ` × ${ctx.tyres}` : ''} for ${sizeOf(ctx.size).noun}`;
        const price = fixed(ctx) ? `Price ${quoteRange(ctx)}.` : `Price range ${quoteRange(ctx)}; final price after we inspect the car.`;
        return {
          say: [`Booked: ${what} on ${ctx.dayLabel} at ${ctx.timeLabel}. ${price}`],
          record: { kind: 'booking', summary: `${what} · ${ctx.dayLabel}, ${ctx.timeLabel} · ${quoteRange(ctx)}` },
        };
      },
    },
    ready: {
      steps: [
        {
          key: 'job',
          kind: 'pick',
          ask: "What's your job number? It's on your receipt, like J-2041.",
          options: () => [...Object.keys(JOBS).map((id) => ({ id, label: id })), { id: 'other', label: 'Another number', again: 'Please type your job number, like J-2041.' }],
          freeText: (text) => jobOf(text),
        },
      ],
      done: (ctx) => (ctx.job === 'other'
        ? { say: ["I can't find that job number. I've passed it to the team."], person: true }
        : { say: [`${ctx.job}: ${JOBS[ctx.job]}`] }),
    },
  },
  examples: [
    {
      name: 'Hafiz Contoh', ago: 5, history: { count: 4, noun: 'service', daysAgo: 150 },
      log: [['customer', 'J-2041 siap?'], ['bot', `J-2041: ${JOBS['J-2041']}`]],
    },
    {
      name: 'Ah Seng Contoh', ago: 30, history: { count: 2, noun: 'service', daysAgo: 200 },
      log: [['customer', 'Nak book minor service for my sedan'], ['bot', 'Booked: Minor service for a sedan on Thursday at 10am. Price range RM 170–210; final price after we inspect the car.']],
      record: { kind: 'booking', summary: 'Minor service for a sedan · Thursday, 10am · RM 170–210' },
    },
    {
      name: 'Divya Contoh', ago: 90, person: true,
      log: [['customer', 'My car makes a strange noise on the highway'], ['bot', FALLBACK_TEXT]],
    },
  ],
};

/** "today at 10:30am", or "Wed 9 Dec, 7:30am" when the pickup is on another day (its label then has a date). */
const when = (ctx) => (ctx.timeLabel.includes(',') ? ctx.timeLabel : `today at ${ctx.timeLabel}`);

export const BUSINESSES = { cafe, clinic, workshop };
export const BIZ_IDS = Object.keys(BUSINESSES);
