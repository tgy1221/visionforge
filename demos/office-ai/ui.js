// Page wiring for the office assistant demo. Everything runs in the browser: no network, no storage.
import { answer, chips } from './engine.js';
import { files, SHOW, INVOICE } from './files.js';
import { invoiceSvg } from './invoice.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
function el(tag, props = {}, kids = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

const shown = files(SHOW);
const log = $('log');
const titleOf = (id) => shown.find((f) => f.id === id).title;

/** Show one file in the viewer; the cited lines are marked, scrolled to and focused. */
function openFile(id, marked = []) {
  const file = shown.find((f) => f.id === id);
  for (const b of $('files-tabs').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.file === id));
  $('viewer-h').textContent = file.title;
  const body = $('viewer-body');
  body.textContent = '';
  if (file.note) body.append(el('p', { className: 'file-note', textContent: file.note }));
  if (file.image) {
    const box = el('div', { className: 'scroll-x invoice' });
    box.innerHTML = invoiceSvg(INVOICE, marked);
    body.append(box);
  } else {
    body.append(el('ol', { className: 'lines' }, file.lines.map((l) =>
      el('li', {}, [marked.includes(l.id) ? el('mark', { textContent: l.text }) : l.text]))));
  }
  if (!marked.length) return;
  $('viewer-h').focus({ preventScroll: true });
  // On a phone the file sits under the chat: bring its heading to the top. Beside the chat, just show the lines.
  const narrow = matchMedia('(max-width: 959px)').matches;
  const target = narrow ? $('viewer') : body.querySelector('mark, .mark') ?? body;
  target.scrollIntoView({ block: narrow ? 'start' : 'nearest', behavior: reduced ? 'auto' : 'smooth' });
}

function bubble(reply) {
  const box = el('div', { className: `msg bot ${reply.kind}` }, [el('span', { className: 'who', textContent: 'Assistant' })]);
  if (reply.kind === 'draft') box.append(el('span', { className: 'draft-tag', textContent: 'Draft: check before sending' }));
  box.append(el('p', { className: 'text', textContent: reply.text }));
  if (reply.rows) {
    const rows = reply.rows.map(([k, v]) => el('tr', {}, [el('th', { scope: 'row', textContent: k }), el('td', { textContent: v })]));
    box.append(el('div', { className: 'scroll-x' }, [el('table', {}, [el('tbody', {}, rows)])]));
  }
  if (reply.source) {
    const title = titleOf(reply.source);
    const btn = el('button', { type: 'button', className: 'show-where', textContent: 'Show where' });
    btn.setAttribute('aria-label', `Show where in ${title}`);
    btn.addEventListener('click', () => openFile(reply.source, reply.lines));
    box.append(el('p', { className: 'source' }, [`From: ${title} · `, btn]));
  }
  return box;
}

const toBottom = () => { log.scrollTop = log.scrollHeight; };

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
  const said = question.trim();
  if (said) log.append(el('p', { className: 'msg you' }, [el('span', { className: 'who', textContent: 'Nurul' }), said]));
  const reply = answer(question, SHOW);
  const show = () => {
    log.querySelector('.typing')?.remove();
    log.append(bubble(reply));
    toBottom();
  };
  if (reduced) return show();
  const typing = el('p', { className: 'typing', textContent: 'typing…' });
  typing.setAttribute('aria-hidden', 'true');
  log.append(typing);
  toBottom();
  pending = { timer: setTimeout(flush, 600), show };
}

// ---- start ----
$('files-count').textContent = `(${shown.length})`;
for (const f of shown) {
  const b = el('button', { type: 'button', textContent: f.title });
  b.dataset.file = f.id;
  b.setAttribute('aria-pressed', 'false');
  b.addEventListener('click', () => openFile(f.id));
  $('files-tabs').append(b);
}
openFile(shown[0].id);

for (const c of chips(SHOW)) {
  const b = el('button', { type: 'button', textContent: c.label });
  b.addEventListener('click', () => ask(c.ask));
  $('chips').append(b);
}

log.append(el('div', { className: 'msg bot' }, [
  el('span', { className: 'who', textContent: 'Assistant' }),
  el('p', { className: 'text', textContent: "Hi Nurul. Ask me about the clinic's files, or tap a question below." }),
]));

$('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('q').value;
  $('q').value = '';
  ask(q);
});
