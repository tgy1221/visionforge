// DOM wiring for the WhatsApp assistant demo. All logic lives in engine.js and businesses.js.
import { BUSINESSES, BIZ_IDS } from './businesses.js';
import {
  start, step, chatTag, takeOver, staffReply, handBack, historyText, exampleChats, inbox, today,
} from './engine.js';
import { fmtTime } from './calendar.js';

const $ = (id) => document.getElementById(id);
const stage = document.querySelector('.stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 899px)');
const TYPING_MS = 600;
const TAGS = { person: 'Needs a person', order: 'Order', booking: 'Booking', question: 'Question' };

/** Malaysia wall-clock time, read with local getters (the businesses are in Selangor). */
const myNow = () => new Date(Date.now() + (480 + new Date().getTimezoneOffset()) * 60000);

const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k !== null && k !== undefined));
  return node;
};
const clock = (d) => fmtTime(d.getHours() * 60 + d.getMinutes());

// One customer chat and one set of example chats per business, kept while switching.
const boards = {};
function fresh(id) {
  const biz = BUSINESSES[id];
  const now = myNow();
  return {
    visitor: { id: 'you', name: 'You (this demo)', ago: 0, history: null, chat: start(biz, now) },
    examples: exampleChats(biz, now),
    selected: 'you',
  };
}
let bizId = BIZ_IDS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'cafe';
let busy = false;
let typingTimer = null;
/** Drop a pending "typing…" reply (switching business or starting over mid-reply). */
function stopTyping() {
  clearTimeout(typingTimer);
  typingTimer = null;
  busy = false;
}
const board = () => (boards[bizId] ??= fresh(bizId));
const biz = () => BUSINESSES[bizId];
const allChats = () => [board().visitor, ...board().examples];

// ---------------------------------------------------------------- messages
function messageNode(m, { compact = false, customer = 'You' } = {}) {
  const cls = ['msg', m.from, m.kind === 'preview' ? 'preview' : ''].filter(Boolean).join(' ');
  const p = el('p', { className: cls });
  if (m.from === 'staff') p.append(el('span', { className: 'who', textContent: m.who }), el('span', { className: 'sr-only', textContent: ': ' }));
  else p.append(el('span', { className: 'sr-only', textContent: `${m.from === 'customer' ? customer : biz().name}: ` }));
  if (m.kind === 'preview') p.append(el('span', { className: 'tag-preview', textContent: 'Preview: the reminder sent the day before' }));
  if (m.kind === 'link') p.append(el('a', { href: m.href, textContent: `${m.text} →` }));
  else p.append(document.createTextNode(m.text));
  if (!compact) p.append(el('time', { textContent: clock(new Date(m.at)) }));
  return p;
}

// The log is a live region: new messages are appended (and animated), so screen readers
// announce only those. A different chat (switch, start over) replaces the log quietly.
let lastShown = { visitor: null, n: 0 };
function renderLog(upto) {
  const { visitor } = board();
  const { log } = visitor.chat;
  const shown = upto ?? log.length;
  const box = $('log');
  box.querySelector('.typing')?.remove();
  if (lastShown.visitor === visitor && lastShown.n <= shown && box.childElementCount === lastShown.n) {
    box.append(...log.slice(lastShown.n, shown).map((m) => {
      const node = messageNode(m);
      node.classList.add('new');
      return node;
    }));
  } else box.replaceChildren(...log.slice(0, shown).map((m) => messageNode(m)));
  lastShown = { visitor, n: shown };
  box.scrollTop = box.scrollHeight;
}

function renderChoices({ focus = false } = {}) {
  const { chat } = board().visitor;
  $('choices').replaceChildren(
    ...(busy ? [] : chat.choices).map((c) => el('button', {
      type: 'button',
      textContent: c.label,
      disabled: Boolean(c.disabled),
      onclick: () => send({ choice: c.id }),
    })),
  );
  if (focus) $('choices').querySelector('button:not(:disabled)')?.focus();
}

// ---------------------------------------------------------------- customer input
// When the bot asks the customer to type (e.g. a job number), the message box gets focus, not the first button.
const asksToType = (said) => said.some((m) => m.ask === 'type');
const focusMessageBox = (said) => { if (asksToType(said)) $('msg').focus(); };

function send(input) {
  if (busy) return;
  const before = board().visitor.chat;
  const { chat, said } = step(biz(), before, input, myNow());
  if (chat === before) return;
  board().visitor.chat = chat;
  if (narrow.matches && stage.dataset.view === 'customer') $('owner-dot').hidden = false;
  renderOwner();
  if (!said.length || reduced) {
    renderLog();
    renderChoices({ focus: input.choice !== undefined && !asksToType(said) });
    focusMessageBox(said);
    return;
  }
  // Show the customer's message, a short "typing…", then the reply.
  busy = true;
  renderLog(chat.log.length - said.length);
  renderChoices();
  $('log').append(el('p', { className: 'typing', textContent: 'typing…', ariaHidden: 'true' }));
  $('log').scrollTop = $('log').scrollHeight;
  typingTimer = setTimeout(() => {
    stopTyping();
    renderLog();
    renderChoices({ focus: input.choice !== undefined && !asksToType(said) });
    focusMessageBox(said);
  }, TYPING_MS);
}

$('send').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('msg').value.trim();
  if (!text || busy) return;
  $('msg').value = '';
  send({ text });
});

$('restart').addEventListener('click', () => {
  boards[bizId] = fresh(bizId);
  stopTyping();
  renderAll();
});

// ---------------------------------------------------------------- owner's inbox
const agoText = (min) => (min <= 0 ? 'just now' : min < 60 ? `${min} min ago` : `${Math.floor(min / 60)} h ago`);

function renderOwner() {
  const b = board();
  const list = inbox(b.visitor, b.examples);
  const focused = $('inbox').contains(document.activeElement) ? document.activeElement.dataset.id : null;
  $('inbox').replaceChildren(...list.map((x) => {
    const tag = chatTag(x.chat);
    const last = x.chat.log.at(-1);
    const btn = el('button', { type: 'button', onclick: () => { b.selected = x.id; renderOwner(); } },
      el('span', { className: 'name', textContent: x.name }),
      el('span', { className: 'ago', textContent: agoText(x.ago) }),
      tag ? el('span', { className: `chip ${tag}`, textContent: TAGS[tag] }) : null,
      el('span', { className: 'last', textContent: last ? last.text : '' }));
    btn.dataset.id = x.id;
    btn.setAttribute('aria-current', String(x.id === b.selected));
    return el('li', {}, btn);
  }));
  if (focused) [...$('inbox').querySelectorAll('button')].find((btn) => btn.dataset.id === focused)?.focus();

  const x = allChats().find((c) => c.id === b.selected) ?? b.visitor;
  const tag = chatTag(x.chat);
  $('d-name').textContent = x.name;
  $('d-tag').textContent = tag ? TAGS[tag] : 'New chat';
  $('d-tag').className = `chip ${tag ?? ''}`;
  $('d-history').textContent = historyText(x.history);
  $('d-records').replaceChildren(...x.chat.records.map((r) => el('li', { textContent: `${r.kind === 'order' ? 'Order' : 'Booking'}: ${r.summary}` })));
  const customer = x === b.visitor ? 'You' : x.name;
  $('d-log').replaceChildren(...x.chat.log.map((m) => messageNode(m, { compact: true, customer })));
  $('d-log').scrollTop = $('d-log').scrollHeight;
  $('takeover').hidden = !x.chat.botOn;
  $('handback').hidden = x.chat.botOn;
  $('reply').hidden = x.chat.botOn;
  $('d-note').textContent = x.chat.botOn
    ? (tag === 'person' ? 'The assistant passed this chat to you.' : 'The assistant is handling this chat.')
    : 'You are replying. The assistant is paused for this chat.';

  $('today').replaceChildren(...today(allChats()).map((r) => el('li', { textContent: `${r.name} · ${r.summary}` })));
  if (!$('today').childElementCount) $('today').append(el('li', { textContent: 'Nothing yet.' }));
}

/** Apply an engine function to the selected chat (and the customer's phone, if it is the visitor's). */
function updateSelected(fn) {
  const b = board();
  const x = allChats().find((c) => c.id === b.selected) ?? b.visitor;
  x.chat = fn(x.chat);
  renderOwner();
  if (x === b.visitor) {
    renderLog();
    renderChoices();
  }
}
$('takeover').addEventListener('click', () => {
  updateSelected((chat) => takeOver(chat));
  $('reply-msg').focus();
});
$('handback').addEventListener('click', () => {
  updateSelected((chat) => handBack(biz(), chat, myNow()));
  $('takeover').focus();
});
$('reply').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('reply-msg').value.trim();
  if (!text) return;
  $('reply-msg').value = '';
  updateSelected((chat) => staffReply(biz(), chat, text, myNow()));
});

// ---------------------------------------------------------------- facts, switching, views
function renderFacts() {
  $('facts-body').replaceChildren(...biz().facts.map((f) => el('div', {},
    el('h3', { textContent: f.label }),
    el('ul', {}, ...f.lines.map((line) => el('li', { textContent: line }))))));
}

function renderAll() {
  const b = biz();
  stage.dataset.biz = bizId;
  $('chat-name').textContent = b.name;
  $('avatar').textContent = b.name[0];
  for (const btn of document.querySelectorAll('#biz-switch button')) btn.setAttribute('aria-pressed', String(btn.dataset.biz === bizId));
  renderFacts();
  renderLog();
  renderChoices();
  renderOwner();
}

for (const btn of document.querySelectorAll('#biz-switch button')) {
  btn.addEventListener('click', () => {
    if (btn.dataset.biz === bizId) return;
    bizId = btn.dataset.biz;
    stopTyping();
    history.replaceState(null, '', `#${bizId}`);
    renderAll();
  });
}
addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (BIZ_IDS.includes(id) && id !== bizId) {
    bizId = id;
    stopTyping();
    renderAll();
  }
});

for (const btn of document.querySelectorAll('#view-switch button')) {
  btn.addEventListener('click', () => {
    stage.dataset.view = btn.dataset.view;
    for (const b of document.querySelectorAll('#view-switch button')) b.setAttribute('aria-pressed', String(b === btn));
    if (btn.dataset.view === 'owner') $('owner-dot').hidden = true;
  });
}

renderAll();
