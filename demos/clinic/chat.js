import { makeReply, mountChat } from '../chat.js';
import { BRING, DENTISTS, FRONT_DESK, HOURS_TEXT, PANELS, PARKING, PLACE, POLICIES, PRICE_LINE, TREATMENTS } from './data.js';

// Demo chatbot for the made-up "Klinik Gigi Contoh": scripted answers only, no AI and
// no network calls. A real build would answer from the clinic's own documents.

// Order matters: the first entry whose keyword starts a word in the question wins, so
// pain comes before opening hours ("toothache, are you open now?"). Answers only state
// what the page itself says.
//
// "Does whitening hurt?" is a question for the dentists (the page has no answer), not pain. The pattern is the same
// idea as the WhatsApp clinic demo's: it fires only when nobody says the pain is theirs, and stops at a comma.
const TREATMENT = 'whitening|whiten|fillings?|cleaning|clean|scaling|check-?up|child|kid';
const CLINICAL_RE = new RegExp(
  '^(?!.*\\b(my|i\'?m|i am|im|i have|in pain|hurting|gigi saya)\\b)(?:' +
    '.*?\\b(does|do|will|would|is|are|can)\\b[^.?!,]*\\b(hurt|hurts|painful|pain)\\b' +
    '|.*\\bhow painful\\b' +
    `|.*\\b(${TREATMENT})\\b[^.?!,]*\\b(hurt|hurts|painful|sakit)\\b)`,
);
// "How long does a filling take?": the minutes from TREATMENTS. Children's check-up is tested before check-up.
const LONG_RE = /\b(how long|how many minutes|how much time|berapa lama)\b/;
const TREATMENT_WORDS = [
  ['child', /\b(child|children|kid|kids|anak)\b/],
  ['checkup', /\b(check ?-?up|cleaning|clean|scaling)\b/],
  ['fillings', /\bfillings?\b/],
  ['whitening', /\bwhiten(ing)?\b/],
  ['toothache', /\b(toothache|urgent)\b/],
];
const named = (raw) => {
  const ids = TREATMENT_WORDS.filter(([, re]) => re.test(raw)).map(([id]) => id);
  return ids.filter((id) => !(id === 'checkup' && ids.includes('child'))).map((id) => TREATMENTS.find((t) => t.id === id));
};
const minutesOf = (t) => `${t.name}: ${t.minutes} minutes`;

// A language the visitor names, and the label used in DENTISTS[].languages.
const LANGUAGES = [
  [/中文|华语|chinese|mandarin/, '中文'],
  [/tamil/, 'Tamil'],
  [/\bbm\b|malay|bahasa melayu/, 'BM'],
  [/english/, 'English'],
];

// Safety words count only when the question also names something dental ("selamat pagi", "is the car park safe" do not).
const SAFETY_RE = /\b(safe|side effects?|suitable|selamat)\b/;
const DENTAL_RE = /\b(whiten(ing)?|fillings?|clean(ing)?|scaling|check-?up|child(ren)?|tooth|teeth|gum|gums|gigi|gusi|braces|x-?rays?)\b/;

const SCRIPT = [
  {
    re: CLINICAL_RE,
    answer:
      "Our dentists can answer that one. Please email hello@example.com and the clinic will get back to you as soon as it can.",
  },
  {
    keys: ['pain', 'toothache', 'emergency', 'urgent', 'bleed', 'swollen', 'hurt', 'sakit', 'bengkak', 'berdarah'],
    answer:
      "Sorry you're in pain. You can book the first free time on the Book page, or email hello@example.com and the clinic will get back to you as soon as it can. For a medical emergency, go to the nearest hospital.",
  },
  {
    // Safe / suitable / side effects are for the dentists. After the pain entry: "is it safe, my gum is bleeding" is pain.
    when: (raw) => SAFETY_RE.test(raw) && DENTAL_RE.test(raw),
    answer:
      "Our dentists can answer that one. Please email hello@example.com and the clinic will get back to you as soon as it can.",
  },
  {
    // "parking close by" and "is the car park open" are parking, not opening hours or where.
    keys: ['parking', 'park', 'letak kereta'],
    answer: PARKING,
  },
  {
    // "close to the LRT" / "near Sunway" ask where, not when: checked before opening hours.
    keys: ['close to', 'close by', 'near'],
    answer: `We're in ${PLACE}.`,
  },
  {
    keys: [
      // Only a booking moves: "move my jaw" and "tukar gigi palsu" are not changes.
      'cancel', 'reschedule', 'change my', 'change the time', 'change time', 'change the date', 'change date', 'move my appointment',
      'move my booking', 'move my visit', 'tukar masa', 'tukar tarikh', 'tukar temujanji', 'tukar appointment', 'batal', 'lambat', 'am late',
      'm late', 'minutes late', 'running late',
    ],
    answer: `${POLICIES[1]} ${POLICIES[2]} You can change or cancel on the Book page.`,
  },
  {
    keys: ['bring', 'first visit', 'first time', 'new patient', '=ic', 'xray', 'x ray', 'documents'],
    answer: `For your first visit, please bring ${BRING.slice(0, -1).join(', ')} and ${BRING[BRING.length - 1]}.`,
  },
  {
    // Only when a visit is meant: "how long are you open" stays an opening-hours question.
    when: (raw) => LONG_RE.test(raw) && (named(raw).length > 0 || /\b(visit|appointment|treatment)s?\b/.test(raw)),
    answer: (raw) => {
      const ts = named(raw);
      return ts.length
        ? `${ts.map(minutesOf).join('. ')}.`
        : `Here is how long each visit takes. ${TREATMENTS.map(minutesOf).join('. ')}.`;
    },
  },
  {
    keys: ['hour', 'open', '=close', '=closes', 'time', 'sunday', 'weekend', 'holiday', 'buka', 'tutup', 'pukul', 'what time'],
    answer: `We're open ${HOURS_TEXT}, and closed on Sundays and public holidays.`,
  },
  {
    keys: ['book', 'appointment', 'slot', 'reserve', 'schedule', 'tempah', 'temujanji'],
    answer: `You can book on the Book page of this site: pick the reason, the dentist, the day and a time. Or email hello@example.com and ${FRONT_DESK} at the front desk will confirm by email.`,
  },
  {
    keys: ['chinese', 'mandarin', 'cantonese', 'tamil', 'malay', 'language', 'speak', 'cakap', 'bahasa'],
    when: (raw) => raw.includes('中文') || raw.includes('华语'),
    answer: (raw) => {
      const asked = LANGUAGES.filter(([re]) => re.test(raw)).map(([, name]) => name);
      const lines = asked.length
        ? asked.map((lang) => {
            const who = DENTISTS.filter((d) => d.languages.includes(lang)).map((d) => d.name);
            return `${who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]} speak` : `${who[0]} speaks`} ${lang}`;
          })
        : DENTISTS.map((d) => `${d.name} speaks ${d.languages.join(', ')}`);
      return lines.join('. ') + '. For another language, please email hello@example.com.';
    },
  },
  {
    keys: ['panel', 'insurance', 'insurans', 'takaful', 'claim'],
    when: (raw) => PANELS.some((p) => raw.includes(p.toLowerCase())),
    answer: (raw) => {
      const hit = PANELS.find((p) => raw.includes(p.toLowerCase()));
      return hit
        ? `Yes, ${hit} is on our panel list (a made-up list for this demo). Please bring your card.`
        : `Our made-up panel list for this demo: ${PANELS.join(', ')}. For any other card, please email hello@example.com.`;
    },
  },
  {
    keys: ['child', 'kid', 'anak', 'baby', 'toddler'],
    answer:
      "Yes, we see children. Dr. Wei Ling does children's check-ups (30 minutes), and we have a children's corner. Book on the Book page.",
  },
  {
    keys: ['pay', 'payment', 'cash', 'transfer', 'bayar'],
    answer: POLICIES[0],
  },
  {
    keys: ['price', 'cost', 'how much', 'fee', 'charge', 'rm', 'berapa', 'harga'],
    answer: `Prices depend on what the dentist finds. ${PRICE_LINE} Would you like to book a check-up?`,
  },
  {
    keys: ['dentist', 'doktor', 'doctor'],
    answer: DENTISTS.map((d) => `${d.name} (${d.does})`).join(', ') + `. ${FRONT_DESK} is at the front desk.`,
  },
  {
    keys: ['where', 'address', 'location', 'find you', 'direction'],
    answer: `We're in ${PLACE}.`,
  },
  {
    keys: ['service', 'treat', 'whiten', 'filling', 'clean', 'scaling', 'check'],
    answer: `We offer ${TREATMENTS.map((t) => t.name).join(', ')}, for adults and children.`,
  },
  {
    keys: ['hello', 'hi', 'hey', 'salam', 'good morning'],
    answer: 'Hi! Ask me about opening hours, our services, booking or where we are.',
  },
];

const PROMPT = 'Ask me about opening hours, our services, booking or where we are.';
const FALLBACK =
  "I'm a demo bot with a short script, so I don't know that one. Please email hello@example.com and the clinic will reply.";

/** The scripted reply to a visitor's question. */
export const reply = makeReply(SCRIPT, { prompt: PROMPT, fallback: FALLBACK });

if (typeof document !== 'undefined') mountChat({ reply, greeting: `Hi! ${PROMPT}` });
