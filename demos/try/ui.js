// Page wiring for the try-it demo. Everything runs in this browser: no network. The owner's own text (never an example)
// is kept in this browser's local storage until Clear, and never put in a link or the email.
import { answer, splitLines, clip, LIMITS } from './engine.js';
import { EXAMPLES, GENERIC_QUESTIONS } from './examples.js';
import { mailHref } from './mail.js';
import { textToAsk, nextKept } from './state.js';

const KEY = 'vf-try-text';
// Private browsing can refuse storage: then the text simply isn't kept.
const store = {
  get() { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } },
  set(v) { try { localStorage.setItem(KEY, v); } catch { /* not kept */ } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } },
};

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
function el(tag, props = {}, kids = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

const log = $('log');
const staticMail = $('mail').getAttribute('href');
const fmt = (n) => n.toLocaleString('en-US');
let current = '';
let lines = [];
let kept = store.get();
const asked = [];
const count = (n) => `${n} ${n === 1 ? 'line' : 'lines'}`;
const exampleFor = (text) => EXAMPLES.find((e) => e.text === text);

const toBottom = () => { log.scrollTop = log.scrollHeight; };
function say(text) {
  log.append(el('div', { className: 'msg bot' }, [el('span', { className: 'who', textContent: 'Assistant' }), el('p', { className: 'text', textContent: text })]));
  toBottom();
}

function setChips(questions) {
  const box = $('chips');
  box.textContent = '';
  for (const q of questions) {
    const b = el('button', { type: 'button', textContent: q });
    b.addEventListener('click', () => ask(q));
    box.append(b);
  }
}

function updateCount() {
  const raw = $('text').value;
  const over = clip(raw).cut;
  $('count').textContent = over
    ? `Over ${fmt(LIMITS.chars)} characters or ${LIMITS.lines} lines: only the first part is used.`
    : `${fmt(raw.length)} / ${fmt(LIMITS.chars)} characters`;
  $('count').classList.toggle('warn', over);
}

/** Show the text as numbered lines; the cited ones are marked. */
function showRead(marked = []) {
  $('edit').hidden = true;
  $('read').hidden = false;
  const ol = $('read-lines');
  ol.textContent = '';
  lines.forEach((l, i) => {
    const li = el('li', {}, [marked.includes(i) ? el('mark', { textContent: l.text }) : l.text]);
    li.tabIndex = -1;
    ol.append(li);
  });
}
function showEdit() {
  $('read').hidden = true;
  $('edit').hidden = false;
}

/** Scroll the text box (not the page) so the line sits in its upper third. */
function revealLine(box, li) {
  box.scrollTop = Math.max(0, li.offsetTop - box.clientHeight / 3);
}

function showWhere(cited) {
  showRead(cited);
  const box = $('read-box');
  const li = $('read-lines').children[cited[0]];
  revealLine(box, li);
  li.focus({ preventScroll: true });
  // On a phone the text sits above the chat: bring its heading to the top. Beside the chat, just show the box.
  const narrow = matchMedia('(max-width: 959px)').matches;
  (narrow ? $('info') : box).scrollIntoView({ block: narrow ? 'start' : 'nearest', behavior: reduced ? 'auto' : 'smooth' });
}

function use(text, example = null) {
  current = clip(text).text.trim() ? clip(text).text : '';
  lines = splitLines(current);
  kept = nextKept(kept, current, Boolean(example));
  if (kept) store.set(kept); else store.clear();
  for (const b of $('examples').querySelectorAll('button[data-example]')) b.setAttribute('aria-pressed', String(b.dataset.example === example?.id));
  // "Your text" brings the owner's own text back after an example.
  const mine = $('mine');
  mine.hidden = !kept;
  mine.setAttribute('aria-pressed', String(Boolean(kept) && !example && current === kept));
  setChips(example ? example.questions : GENERIC_QUESTIONS);
  if (!current) { showEdit(); return; }
  showRead();
}

function bubble(reply, usedText) {
  const box = el('div', { className: `msg bot ${reply.kind}` }, [
    el('span', { className: 'who', textContent: 'Assistant' }),
    el('p', { className: 'text', textContent: reply.text }),
  ]);
  if (reply.lines.length) {
    const btn = el('button', { type: 'button', className: 'show-where', textContent: 'Show where' });
    btn.setAttribute('aria-label', 'Show where in your text');
    btn.addEventListener('click', () => (usedText === current
      ? showWhere(reply.lines)
      : say('Your text has changed since that answer. Ask again to see where.')));
    box.append(el('p', { className: 'source' }, [btn]));
  }
  return box;
}

// A reply waits behind a short "typing…". A new question first shows the waiting reply at once, so none is lost.
let pending = null;
function flush() {
  if (!pending) return;
  clearTimeout(pending.timer);
  const { show } = pending;
  pending = null;
  show();
}

function ask(question) {
  flush();
  // Asked while editing: the text in the box is what the owner means, so it is used first.
  const text = textToAsk({ editing: !$('edit').hidden, box: $('text').value, current });
  if (text.trim() && text !== current) {
    use(text, exampleFor(text));
    say(`Using the text in the box: ${count(lines.length)}.`);
  }
  const from = text.trim() ? current : '';
  const said = question.trim();
  if (said) {
    log.append(el('p', { className: 'msg you' }, [el('span', { className: 'who', textContent: 'You' }), said]));
    asked.push(said);
    $('mail').setAttribute('href', mailHref(staticMail, asked));
  }
  const reply = answer(from, question);
  const usedText = from;
  const show = () => {
    log.querySelector('.typing')?.remove();
    log.append(bubble(reply, usedText));
    toBottom();
  };
  if (reduced) return show();
  const typing = el('p', { className: 'typing', textContent: 'typing…' });
  typing.setAttribute('aria-hidden', 'true');
  log.append(typing);
  toBottom();
  pending = { timer: setTimeout(flush, 500), show };
}

// ---- start ----
const mineBtn = el('button', { type: 'button', id: 'mine', textContent: 'Your text', hidden: true });
mineBtn.setAttribute('aria-pressed', 'false');
mineBtn.setAttribute('aria-label', 'Your text (kept in this browser)');
mineBtn.addEventListener('click', () => {
  $('text').value = kept;
  updateCount();
  use(kept);
  say(`Back to your own text: ${count(lines.length)}.`);
});
$('examples').append(mineBtn);
for (const e of EXAMPLES) {
  const b = el('button', { type: 'button', textContent: e.label });
  b.dataset.example = e.id;
  b.setAttribute('aria-pressed', 'false');
  b.setAttribute('aria-label', `${e.label} example: ${e.name}`);
  b.addEventListener('click', () => {
    $('text').value = e.text;
    updateCount();
    use(e.text, e);
    say(`Now using the example ${e.name} (a made-up business). Ask a question, or tap one below.`);
  });
  $('examples').append(b);
}

$('text').addEventListener('input', updateCount);
$('use').addEventListener('click', () => {
  const raw = $('text').value;
  use(raw, exampleFor(raw));
  say(current ? `Got it: ${count(lines.length)}. Ask what your customers ask.` : 'Paste your information first, or pick an example.');
  // The button just hid itself: keep the keyboard on the text.
  if (current) $('read-box').focus();
});
$('clear').addEventListener('click', () => {
  $('text').value = '';
  updateCount();
  use('');
  say('Cleared. Your text is no longer kept in this browser.');
  $('text').focus();
});
$('edit-again').addEventListener('click', () => {
  showEdit();
  $('text').focus();
});
$('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('q').value;
  $('q').value = '';
  ask(q);
});

const saved = kept;
$('text').value = saved;
updateCount();
use(saved);
say(saved
  ? 'Welcome back: your text from last time is still here. Clear removes it.'
  : 'Ask me what your customers ask. Paste your information first, or pick an example.');
