import { makeReply, mountChat } from '../chat.js';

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
const SCRIPT = [
  {
    re: CLINICAL_RE,
    answer:
      "Our dentists can answer that one. Please email hello@example.com and the clinic will get back to you as soon as it can.",
  },
  {
    keys: ['pain', 'toothache', 'emergency', 'urgent', 'bleed', 'swollen', 'hurt', 'sakit', 'bengkak', 'berdarah'],
    answer:
      "Sorry you're in pain. Please email hello@example.com and the clinic will get back to you as soon as it can. For a medical emergency, go to the nearest hospital.",
  },
  {
    // "close to the LRT" / "near Sunway" ask where, not when: checked before opening hours.
    keys: ['close to', 'near'],
    answer: "We're in Taman Contoh, Selangor (a made-up place for this demo).",
  },
  {
    keys: ['hour', 'open', '=close', '=closes', 'time', 'sunday', 'weekend', 'holiday'],
    answer: "We're open Monday to Saturday, 9am to 6pm, and closed on Sundays and public holidays.",
  },
  {
    keys: ['book', 'appointment', 'slot', 'reserve', 'schedule'],
    answer: "You can book by emailing hello@example.com with your preferred day and time. We'll confirm by email.",
  },
  {
    keys: ['price', 'cost', 'how much', 'fee', 'charge', 'rm', 'berapa', 'harga'],
    answer:
      'Prices depend on what the dentist finds; they tell you the price before any treatment. Would you like to book a check-up?',
  },
  {
    keys: ['where', 'address', 'location', 'find you', 'direction'],
    answer: "We're in Taman Contoh, Selangor (a made-up place for this demo).",
  },
  {
    keys: ['service', 'treat', 'whiten', 'filling', 'clean', 'scaling', 'check', 'child', 'kid'],
    answer: 'We offer check-ups and cleaning, fillings and whitening, for adults and children.',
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
