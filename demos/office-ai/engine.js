// The office assistant for the made-up Klinik Gigi Contoh: scripted keyword answers, no AI and no network.
// Every answer quotes lines from the clinic's files (files.js) and names them, so it can never say more than a file
// does. A keyword must start a word ("time" is not in "sometimes"); "=word" must be the whole word. Order matters:
// the first rule that matches wins.
import { SHOW, INVOICE, line, money, invoiceTotal } from './files.js';

export const CLINICAL_TEXT = "That's a question for the dentists. The assistant doesn't give medical advice.";
export const NOT_FOUND_TEXT = "I can't find that in the clinic's files. Ask the clinic manager.";
const DRAFT_PROMPT = 'What should the reply be about? I can draft replies about opening hours, lateness, cancelling and payment.';
const NO_PRICE_IN_REPLIES = "I don't put prices in replies to patients. The dentist confirms the price before any treatment.";

const norm = (text) => ` ${String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
const hit = (q, k) => (k.startsWith('=') ? q.includes(` ${k.slice(1)} `) : q.includes(` ${k}`));
const any = (q, keys) => keys.some((k) => hit(q, k));

// Small talk: answered with the prompt, not with "I can't find that".
const GREETINGS = new Set(['hi', 'hello', 'hai', 'helo', 'hey', 'salam', 'good', 'morning', 'afternoon', 'selamat', 'pagi', 'petang',
  'there', 'thanks', 'thank', 'you', 'tq', 'ty', 'ok', 'okay', 'terima', 'kasih', 'bye', 'goodbye', 'cheers']);
// Look like questions about the files, but ask for something the files never hold: pay, patients, stock, referrals,
// addresses. Checked first, so a price word next to them never brings up the price list.
const NOT_IN_FILES = ['salar', 'gaji', 'payslip', 'pay slip', 'earn', 'wage', '=paid', 'my pay', 'staff pay', 'pay day', 'payday',
  'pay rise', 'pay raise', 'increment', 'allowance', 'elaun', 'bonus', 'phone number', 'phone no', '=phone', 'patient record',
  'medical record', '=records', 'patient list', 'senarai pesakit', '=ic', 'mykad', 'password', 'log in', 'login', 'stock', 'stok',
  'address', 'alamat', 'loyalty', 'transfer patient', 'transfer the patient', 'refer', 'rujuk'];
// "how much do nurses make" asks about pay.
const asksPay = (q) => / how much (do|does|did) .*\bmakes? /.test(q);
// Money a patient owes is not in the files; money the clinic owes its supplier is.
const OWED = ['owe', '=bill', '=bills', 'hutang', 'outstanding'];
// Treatments the price list does not have: never answer them with the prices of other treatments.
const UNLISTED = ['brace', 'root canal', 'extract', 'cabut', 'crown', 'implant', 'denture', 'gigi palsu', 'x ray', 'xray', 'veneer',
  'consult', 'wisdom', 'retainer', 'invisalign'];
// Before the clinical words: "cuti sakit" is sick leave, not a question about pain; so is "saya sakit, boleh ambil cuti?".
const MC = { source: 'handbook', lines: ['h-mc'], keys: ['=mc', 'cuti sakit', 'sick leave', 'medical leave', 'medical cert'] };
const SICK = ['=sick', 'sakit', '=unwell', 'demam', '=fever'];
const OFF_WORK = ['leave', 'cuti', '=home', '=balik', '=off', '=rumah'];
const CLINICAL = ['infect', 'antibiotic', 'medicine', 'medication', 'ubat', 'diagnos', 'symptom', 'prescri', 'pain', 'hurt', 'sakit',
  'swollen', 'swell', 'bengkak', 'bleed', 'berdarah', 'abscess', '=safe', 'safely', 'pregnan', 'hamil', 'mengandung', 'sensitiv',
  'ngilu', 'damage', 'rosak', 'allerg', 'alahan', 'side effect', 'kesan sampingan', '=risk', '=risks', 'risiko', '=eat', '=drink',
  '=makan', '=minum'];
const DRAFT = ['reply', 'draft', 'balas', 'tulis', 'write', 'respond'];
const IN_BM = ['=bm', 'malay', 'melayu', 'bahasa', 'balas', 'tulis'];
const INVOICE_KEYS = ['invoice', 'supplier', 'bekalan', 'gloves', 'mask'];
// "open"/"close" ask about hours unless they take an object: "open the door", "close the till" (but "open the clinic" counts).
const OPEN_CLOSE = / (open|opens|close|closes) /;
const OPENS_A_THING = / (open|close) (the|a|an|my|this|that|your) (?!clinic|klinik)/;
// "leave" as time off, not "can I leave early" or "leave a review".
const LEAVE_AS_VERB = / (to|can i|i|we|they|will|should|must|may|patient|patients) leave | leave (a|an|the|today|early|now|at|work|office|it|him|her|them|me|soon) /;

// Patient-facing policies: the assistant can also draft a reply about these, in English or Bahasa Malaysia.
const POLICIES = [
  {
    lines: ['o-hours', 'o-closed'],
    keys: ['hour', 'opening', '=buka', '=bukak', '=dibuka', 'closed', 'closing', 'tutup', 'sunday', 'ahad', 'cuti umum', 'public holiday', 'holiday'],
    test: (q) => OPEN_CLOSE.test(q) && !OPENS_A_THING.test(q),
    en: "Hi! Thanks for messaging Klinik Gigi Contoh. We're open Monday to Saturday, 9am to 6pm, and closed on Sundays and public holidays.",
    bm: 'Hai! Terima kasih kerana menghubungi Klinik Gigi Contoh. Kami dibuka Isnin hingga Sabtu, 9 pagi hingga 6 petang, dan ditutup pada hari Ahad dan cuti umum.',
  },
  {
    lines: ['o-late'],
    keys: ['=late', 'lewat'],
    en: "Hi! If you're more than 15 minutes late, we may need to give you a new appointment.",
    bm: 'Hai! Jika anda lewat lebih daripada 15 minit, kami mungkin perlu memberi temu janji baharu.',
  },
  {
    lines: ['o-cancel'],
    keys: ['cancel', 'batal', 'reschedul'],
    en: "Hi! To cancel your appointment, please give us 24 hours' notice.",
    bm: 'Hai! Untuk membatalkan temu janji, sila beri notis 24 jam.',
  },
  {
    lines: ['o-pay'],
    keys: ['=pay', 'payment', '=card', '=cards', '=kad', '=cash', 'transfer', 'duitnow', 'bayar', 'tunai'],
    en: 'Hi! You can pay by cash, card or online transfer.',
    bm: 'Hai! Anda boleh bayar dengan tunai, kad atau pindahan dalam talian.',
  },
];

const HANDBOOK = [
  { lines: ['h-leave', 'h-apply', 'h-mc'], keys: ['cuti', 'tahunan'], test: (q) => / leave/.test(q) && !LEAVE_AS_VERB.test(q), points: true },
  { lines: ['h-steriliser'], keys: ['steril', 'autoclave'] },
];

const PRICE_KEYS = ['price', 'cost', 'charge', 'how much', '=fee', '=fees', 'harga', '=rm', 'caj'];
// A service's own name asks for its price; a looser word ("clean", "fill") only names it when a price word is there too.
const SERVICES = [
  { line: 'p-checkup', keys: ['checkup', 'check up', 'cleaning', 'scaling', 'polish', 'cuci gigi'], loose: ['check', 'clean', 'cuci', 'scale'] },
  { line: 'p-fillings', keys: ['filling', 'tampal'], loose: ['fill'] },
  { line: 'p-whitening', keys: ['whiten', 'putih', 'bleach'], loose: [] },
];
const matches = (q, rule) => any(q, rule.keys) || Boolean(rule.test?.(q));
const asksPrice = (q) => any(q, PRICE_KEYS) || SERVICES.some((s) => any(q, s.keys));

const sentence = (t) => (/[.!?]$/.test(t) ? t : `${t}.`);
const none = (kind, text) => ({ kind, text, source: null, lines: [] });
/** An answer that quotes the cited lines, as sentences or as points. */
function quote(source, lines, points = false) {
  const texts = lines.map((id) => line(source, id));
  return { kind: 'answer', text: points ? texts.map((t) => `• ${t}`).join('\n') : texts.map(sentence).join(' '), source, lines };
}
function prices(q) {
  const named = SERVICES.filter((s) => any(q, s.keys) || any(q, s.loose)).map((s) => s.line);
  return quote('prices', [...(named.length ? named : SERVICES.map((s) => s.line)), 'p-confirm']);
}
function invoiceTable() {
  return {
    kind: 'table',
    text: 'From the supplier invoice:',
    rows: [['Supplier', INVOICE.supplier], ['Invoice no.', INVOICE.number], ['Date', INVOICE.date], ['Total', money(invoiceTotal())], ['Due', INVOICE.due]],
    source: 'invoice',
    lines: ['i-supplier', 'i-number', 'i-date', 'i-total', 'i-due'],
  };
}

/**
 * The scripted answer to a staff question.
 * @returns {{kind: 'answer'|'draft'|'table'|'clinical'|'notfound'|'prompt', text: string, rows?: [string, string][], source: string|null, lines: string[]}}
 */
export function answer(question, show = SHOW) {
  const q = norm(question);
  const words = q.trim().split(' ').filter(Boolean);
  if (!words.length || words.every((w) => GREETINGS.has(w))) {
    const what = show.invoice ? 'price list, policies, staff handbook or supplier invoice' : 'price list, policies or staff handbook';
    return none('prompt', `Ask about the clinic's ${what}.`);
  }
  if (any(q, NOT_IN_FILES) || asksPay(q) || (any(q, OWED) && !any(q, INVOICE_KEYS))) return none('notfound', NOT_FOUND_TEXT);
  if (any(q, MC.keys) || (any(q, SICK) && any(q, OFF_WORK))) return quote(MC.source, MC.lines);
  if (any(q, CLINICAL)) return none('clinical', CLINICAL_TEXT);

  const draft = any(q, DRAFT);
  if (draft) {
    const policy = POLICIES.find((p) => matches(q, p));
    if (policy) {
      return { kind: 'draft', text: show.bm && any(q, IN_BM) ? policy.bm : policy.en, source: 'policies', lines: policy.lines };
    }
    if (asksPrice(q)) return { kind: 'answer', text: NO_PRICE_IN_REPLIES, source: 'prices', lines: ['p-confirm'] };
  }

  if (show.invoice && any(q, INVOICE_KEYS)) return invoiceTable();
  const policy = POLICIES.find((p) => matches(q, p));
  if (policy) return quote('policies', policy.lines);
  const rule = HANDBOOK.find((h) => matches(q, h));
  if (rule) return quote('handbook', rule.lines, rule.points);
  if (any(q, UNLISTED)) return none('notfound', NOT_FOUND_TEXT);
  if (asksPrice(q)) return prices(q);
  return draft ? none('prompt', DRAFT_PROMPT) : none('notfound', NOT_FOUND_TEXT);
}

/** The suggested questions, given the switches. */
export function chips(show = SHOW) {
  const labels = [
    'What do we charge for whitening?',
    show.bm ? 'Reply in BM: a patient asks if we open on Sunday' : 'Draft a reply: a patient asks if we open on Sunday',
    'Summarise the leave rules',
    ...(show.invoice ? ['Read the supplier invoice'] : []),
  ];
  return labels.map((label) => ({ label, ask: label }));
}
