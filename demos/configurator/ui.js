// The form, the live price, the "Done" card and the drawn mug. No three.js here: if 3D can't run, all of this still
// works and the drawing stands in for the 3D view. Anything the visitor types is only ever set with textContent.
import { BODY, RIM, DEFAULTS, QTY, BASE, PRINT, NAME, colour, clampQty, cleanName, priceOf, formatRM, describe, inkFor } from './price.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

// one radio per colour, built from price.js so the form and the price rules can't drift apart
function swatches(holder, name, list, checkedId, onPick) {
  for (const c of list) {
    const input = el('input');
    input.type = 'radio';
    input.name = name;
    input.value = c.id;
    input.checked = c.id === checkedId;
    input.addEventListener('change', () => input.checked && onPick(c.id));
    const dot = el('span', 'dot');
    dot.style.background = c.hex;
    dot.setAttribute('aria-hidden', 'true');
    const label = el('label', 'swatch');
    label.append(input, dot, el('span', null, c.label));
    holder.append(label);
  }
}

// the drawn mug (#mug-2d): the same colours, print and name as the 3D one
function drawMug(svg, state) {
  const body = colour(BODY, state.body).hex, ink = inkFor(body);
  const paint = (sel, attr, value) => svg.querySelectorAll(sel).forEach((n) => n.setAttribute(attr, value));
  paint('[data-fill="body"]', 'fill', body);
  paint('[data-stroke="body"]', 'stroke', body);
  paint('[data-fill="rim"]', 'fill', colour(RIM, state.rim).hex);
  paint('[data-fill="ink"]', 'fill', ink);
  paint('[data-fill="paper"]', 'fill', body);
  paint('[data-stroke="paper"]', 'stroke', body);
  svg.querySelector('[data-part="print"]').setAttribute('visibility', state.print ? 'visible' : 'hidden');
  const name = svg.querySelector('[data-part="name"]'), text = cleanName(state.name);
  name.textContent = text;
  name.setAttribute('y', state.print ? '164' : '118');
  name.setAttribute('font-size', Array.from(text).length > 8 ? '15' : '20');
}

export function createForm({ onChange = () => {} } = {}) {
  const state = { ...DEFAULTS };
  const form = $('#configure'), summary = $('#summary'), svg = $('#mug-2d');
  const nameInput = $('#name'), nameNote = $('#name-note');
  const qtyInput = $('#qty'), minus = $('#qty-minus'), plus = $('#qty-plus');

  function render() {
    const p = priceOf(state);
    $('#price-total').textContent = formatRM(p.total);
    $('#price-each').textContent = p.pct
      ? `${formatRM(p.eachAfter)} each, ${p.pct}% off ${formatRM(p.each)} · ${p.qty} mugs`
      : `${formatRM(p.each)} each · ${p.qty} ${p.qty === 1 ? 'mug' : 'mugs'}`;
    const parts = [`Mug ${formatRM(BASE)}`];
    if (state.print) parts.push(`print ${formatRM(PRINT)}`);
    if (cleanName(state.name)) parts.push(`name ${formatRM(NAME)}`);
    $('#price-parts').textContent = parts.join(' + ');
    $('#qty-note').textContent = p.qty < 6 ? '10% off from 6 mugs, 15% off from 24.' : p.qty < 24 ? '10% off now. 15% off from 24 mugs.' : '15% off: the best price.';
    minus.disabled = p.qty <= QTY.min;
    plus.disabled = p.qty >= QTY.max;
    drawMug(svg, state);
    onChange({ ...state });
  }

  swatches($('#body-options'), 'body', BODY, state.body, (id) => { state.body = id; render(); });
  swatches($('#rim-options'), 'rim', RIM, state.rim, (id) => { state.rim = id; render(); });

  const print = $('#print');
  print.checked = state.print;
  print.addEventListener('change', () => { state.print = print.checked; render(); });

  nameInput.addEventListener('input', () => {
    state.name = nameInput.value;
    const cleaned = cleanName(nameInput.value), typed = nameInput.value.replace(/\s+/g, ' ').trim();
    nameNote.textContent = typed && cleaned !== typed ? (cleaned ? `Prints as: ${cleaned}` : 'Nothing printable yet.') : '';
    render();
  });
  // Enter in the name box closes the phone keyboard instead of jumping to the summary (but not while it is
  // confirming a character in a Chinese or other input method)
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); nameInput.blur(); }
  });

  const setQty = (v) => { state.qty = clampQty(v); qtyInput.value = String(state.qty); render(); };
  qtyInput.min = String(QTY.min);
  qtyInput.max = String(QTY.max);
  qtyInput.value = String(state.qty);
  qtyInput.addEventListener('input', () => {
    if (qtyInput.value === '') return; // let them clear the box and type a new number
    state.qty = clampQty(qtyInput.value);
    render();
  });
  qtyInput.addEventListener('change', () => setQty(qtyInput.value));
  minus.addEventListener('click', () => setQty(state.qty - 1));
  plus.addEventListener('click', () => setQty(state.qty + 1));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    setQty(qtyInput.value || state.qty);
    $('#summary-rows').replaceChildren(...describe(state).map(([k, v]) => {
      const row = el('div');
      row.append(el('dt', null, k), el('dd', null, v));
      return row;
    }));
    form.hidden = true;
    summary.hidden = false;
    // focus without the browser's own scroll, then scroll so the title clears the sticky mug (scroll-margin-top)
    summary.focus({ preventScroll: true });
    summary.scrollIntoView({ block: 'start' });
  });
  $('#change').addEventListener('click', () => {
    summary.hidden = true;
    form.hidden = false;
    $('#done').focus();
  });

  render();
  return { get state() { return { ...state }; } };
}
