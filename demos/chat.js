// Shared scripted chatbot engine for the demo sites: keyword matching and widget wiring.
// No AI and no network calls.

/**
 * Build a reply function from a script. An entry is
 * { keys?: string[], re?: RegExp, when?: (raw) => boolean, answer: string | (raw) => string }.
 * A key must start a word; "=word" must be a whole word. First matching entry wins.
 */
export function makeReply(script, { prompt, fallback }) {
  return (question) => {
    const q = ` ${question.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;
    if (!q.trim()) return prompt;
    const raw = question.toLowerCase();
    const hit = (k) => (k.startsWith('=') ? q.includes(` ${k.slice(1)} `) : q.includes(` ${k}`));
    for (const { keys = [], re, when, answer } of script) {
      if (keys.some(hit) || re?.test(raw) || when?.(raw)) {
        return typeof answer === 'function' ? answer(raw) : answer;
      }
    }
    return fallback;
  };
}

/** Wire the chat widget (browser only). */
export function mountChat({ reply, greeting }) {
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
      if (!log.childElementCount) say('bot', greeting);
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
