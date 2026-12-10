// Klinik Gigi Contoh demo: the script every page loads (with chat.js).
// Open-now line, "Hide tags", the phone menu, and the small tools on the treatments and new-patients pages.
// Nothing is stored and nothing leaves the browser: no network calls, no storage of its own (tags.js keeps one setting).
import { HOLIDAYS, HOURS, PANELS } from './data.js';
import { myNow, openStatus } from '../open-now.js';
import { initTags } from '../tags.js';

/** The drawn shade guide on the whitening section: names and swatch colours, lightest first. */
export const SHADES = [
  { name: 'Very light', color: '#fbf8ef' },
  { name: 'Light', color: '#f6efdc' },
  { name: 'Light ivory', color: '#f0e5c8' },
  { name: 'Ivory', color: '#e9dab5' },
  { name: 'Warm ivory', color: '#e0cc9f' },
  { name: 'Deep ivory', color: '#d4bc8a' },
];

export const PANEL_FALLBACK = 'We can check for you: hello@example.com';

/** "Check my panel": names from PANELS that match the typed text (any case, part of a name, or a name inside it). */
export function panelMatch(query) {
  const q = String(query ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return { matches: [], text: '' };
  if (q.length < 3) return { matches: [], text: 'Type at least 3 letters of the name on your card.' };
  const matches = PANELS.filter((p) => p.toLowerCase().includes(q) || q.includes(p.toLowerCase()));
  if (!matches.length) return { matches, text: PANEL_FALLBACK };
  const text = matches.length === 1
    ? `Yes, ${matches[0]} is on our panel list. Please bring your card.`
    : `Yes, these are on our panel list: ${matches.join(', ')}. Please bring your card.`;
  return { matches, text };
}

/** Rows of the pre-visit summary. Blank answers get a word, so the summary never shows an empty line. */
export function previsitSummary({ name = '', meds = '', reason = '', note = '' } = {}) {
  const v = (s, blank) => String(s).trim() || blank;
  return [
    ['Name', v(name, 'Not given')],
    ['Medicines or allergies', v(meds, 'None given')],
    ['Visit for', v(reason, 'Not chosen')],
    ['For the dentist', v(note, 'Nothing added')],
  ];
}

// Refreshed every minute, like the café's, so a page left open does not say "Open now" after closing.
function initStatus() {
  const line = document.getElementById('status-line');
  if (!line) return;
  const show = () => {
    const { open, text } = openStatus(HOURS, myNow(), HOLIDAYS);
    if (line.textContent !== text) line.textContent = text;
    line.closest('.status')?.setAttribute('data-open', String(open));
  };
  show();
  setInterval(show, 60000);
}

// Under 560 px the page links fold behind a Menu button (CSS shows them on wider screens and without JavaScript).
function initMenu() {
  const btn = document.querySelector('.menu-btn');
  const nav = btn && document.getElementById(btn.getAttribute('aria-controls'));
  if (!nav) return;
  const set = (open) => {
    nav.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || btn.getAttribute('aria-expanded') !== 'true') return;
    const inside = nav.contains(document.activeElement);
    set(false);
    if (inside) btn.focus();
  });
}

// The result is a role="status" node: it is written after a short pause, not on every key.
function initPanels() {
  const input = document.getElementById('panel-search');
  const out = document.getElementById('panel-result');
  if (!input || !out) return;
  let timer;
  const show = () => {
    clearTimeout(timer);
    out.textContent = panelMatch(input.value).text;
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(show, 600);
  });
  input.form?.addEventListener('submit', (e) => {
    e.preventDefault();
    show();
  });
}

function initShade() {
  const range = document.getElementById('shade');
  const name = document.getElementById('shade-name');
  if (!range || !name) return;
  const guide = range.closest('.shade');
  const chips = guide ? [...guide.querySelectorAll('.swatches li')] : [];
  const show = () => {
    const i = Math.max(0, Math.min(SHADES.length - 1, Math.round(Number(range.value)) || 0));
    const s = SHADES[i];
    name.textContent = s.name;
    range.setAttribute('aria-valuetext', s.name);
    guide?.style.setProperty('--shade', s.color);
    chips.forEach((li, j) => li.classList.toggle('on', j === i));
  };
  range.addEventListener('input', show);
  show();
}

// The summary is built from text nodes only and lives on the page until the visitor leaves.
function initPrevisit() {
  const form = document.getElementById('previsit');
  const out = document.getElementById('previsit-summary');
  if (!form || !out) return;
  const val = (id) => document.getElementById(id)?.value ?? '';
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const rows = previsitSummary({ name: val('pv-name'), meds: val('pv-meds'), reason: val('pv-reason'), note: val('pv-note') });
    const h = document.createElement('h3');
    h.textContent = 'Your summary';
    const dl = document.createElement('dl');
    for (const [k, v] of rows) {
      const wrap = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      wrap.append(dt, dd);
      dl.append(wrap);
    }
    const p = document.createElement('p');
    p.textContent = 'Show this at the front desk. It is only on this page: nothing is sent or stored, and it is gone when you leave.';
    out.replaceChildren(h, dl, p);
  });
}

if (typeof document !== 'undefined') {
  initTags();
  initStatus();
  initMenu();
  initPanels();
  initShade();
  initPrevisit();
}
