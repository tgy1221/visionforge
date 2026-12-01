// Demo chatbot for the made-up "Klinik Gigi Contoh": scripted answers only, no AI and
// no network calls. A real build would answer from the clinic's own documents.

const SCRIPT = [
  {
    keys: ['hour', 'open', 'close', 'time', 'sunday', 'weekend'],
    answer: "We're open Monday to Saturday, 9am to 6pm, and closed on Sundays and public holidays.",
  },
  {
    keys: ['book', 'appointment', 'slot', 'reserve', 'schedule'],
    answer: "You can book by emailing hello@example.com with your preferred day and time. We'll confirm by email.",
  },
  {
    keys: ['price', 'cost', 'how much', 'fee', 'charge', 'rm'],
    answer:
      'Check-up with scaling and polishing: from RM 120. Fillings: from RM 150. Whitening: from RM 600. (Example prices for this demo.)',
  },
  {
    keys: ['where', 'address', 'location', 'parking', 'find you'],
    answer: "We're in Taman Contoh, Selangor (a made-up place for this demo). There's parking right in front.",
  },
  {
    keys: ['service', 'treatment', 'whiten', 'brace', 'filling', 'clean', 'scaling'],
    answer: 'We offer check-ups, cleaning, fillings, whitening and braces consultations for adults and children.',
  },
  {
    keys: ['pain', 'toothache', 'emergency', 'urgent', 'bleeding'],
    answer:
      "Sorry you're in pain. Email us and we'll try to see you the same day. For a medical emergency, go to the nearest hospital.",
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
  for (const { keys, answer } of SCRIPT) {
    if (keys.some((k) => (k.length <= 3 ? q.includes(` ${k} `) : q.includes(k)))) return answer;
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
