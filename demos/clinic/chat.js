// Demo chatbot for the made-up "Klinik Gigi Contoh": scripted answers only, no AI and
// no network calls. A real build would answer from the clinic's own documents.

// Order matters: the first entry whose keyword starts a word in the question wins, so
// pain comes before opening hours ("toothache, are you open now?"). Answers only state
// what the page itself says.
const SCRIPT = [
  {
    keys: ['pain', 'toothache', 'emergency', 'urgent', 'bleed', 'swollen', 'hurt'],
    answer:
      "Sorry you're in pain. Please email hello@example.com and the clinic will get back to you as soon as it can. For a medical emergency, go to the nearest hospital.",
  },
  {
    keys: ['hour', 'open', 'close', 'time', 'sunday', 'weekend', 'holiday'],
    answer: "We're open Monday to Saturday, 9am to 6pm, and closed on Sundays and public holidays.",
  },
  {
    keys: ['book', 'appointment', 'slot', 'reserve', 'schedule'],
    answer: "You can book by emailing hello@example.com with your preferred day and time. We'll confirm by email.",
  },
  {
    keys: ['price', 'cost', 'how much', 'fee', 'charge', 'rm'],
    answer:
      'Check-up and cleaning: from RM 120. Fillings: from RM 150. Whitening: from RM 600. (Example prices for this demo.)',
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
    answer: 'Hi! Ask me about opening hours, prices, booking or where we are.',
  },
];

const PROMPT = 'Ask me about opening hours, prices, booking or where we are.';
const FALLBACK =
  "I'm a demo bot with a short script, so I don't know that one. Please email hello@example.com and the clinic will reply.";

/** The scripted reply to a visitor's question. */
export function reply(question) {
  const q = ` ${question.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  if (!q.trim()) return PROMPT;
  // A keyword must start a word: "time" doesn't match "sometimes", "bleed" matches "bleeding".
  for (const { keys, answer } of SCRIPT) {
    if (keys.some((k) => q.includes(` ${k}`))) return answer;
  }
  return FALLBACK;
}

// ---- Widget wiring (browser only) ----
if (typeof document !== 'undefined') {
  const toggle = document.getElementById('chat-toggle');
  const panel = document.getElementById('chat-panel');
  const log = document.getElementById('chat-log');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');

  const say = (who, text) => {
    const p = document.createElement('p');
    p.className = `msg ${who}`;
    p.textContent = text;
    log.append(p);
    log.scrollTop = log.scrollHeight;
  };

  toggle?.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      if (!log.childElementCount) say('bot', `Hi! ${PROMPT}`);
      input.focus();
    }
  });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value;
    if (text.trim()) say('you', text);
    say('bot', reply(text));
    input.value = '';
  });
  document.querySelectorAll('[data-ask]').forEach((b) =>
    b.addEventListener('click', () => {
      say('you', b.dataset.ask);
      say('bot', reply(b.dataset.ask));
    }),
  );
}
