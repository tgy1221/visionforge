// DOM wiring for the AOI review demo. The rule and the numbers live in review.js, the pictures in draw.js.
import { BOARDS, truthLabel } from './boards.js';
import { review, verdict, summary } from './review.js';
import { boardSvg } from './draw.js';

const $ = (id) => document.getElementById(id);
const slider = $('threshold');
const list = $('boards');
const dialog = $('detail');
const ANNOUNCE_MS = 400; // the live region speaks once the slider settles, not on every step
const WORDS = { 'to-people': 'To people', cleared: 'Cleared', missed: 'Missed' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const listeners = new Set(); // see onThreshold

// Every board, highest score first. The order never changes; only the verdicts and the cut line move.
const ordered = review(BOARDS, 0).toPeople;

const row = (b) => `<li class="row"${b.truth === 'real' ? ' data-real' : ''}>
  <button type="button" data-id="${b.id}">
    <span class="pic">${boardSvg(b)}</span>
    <span class="info">
      <span class="id num" aria-hidden="true">${b.id}</span>
      <span class="aoi">AOI: ${esc(b.aoiCall)}</span>
      <span class="score"><span class="k">AI</span><span class="bar" aria-hidden="true"><span style="width: ${b.score}%"></span></span><span class="num">${b.score}%</span></span>
      <span class="truth">${esc(truthLabel(b))}</span>
      <span class="verdict"></span>
    </span>
  </button>
</li>`;
list.innerHTML = ordered.map(row).join('');
const rows = new Map([...list.querySelectorAll('.row')].map((li) => [li.querySelector('button').dataset.id, li]));

const cut = document.createElement('li');
cut.className = 'cut';
cut.setAttribute('aria-hidden', 'true');
cut.innerHTML = '<span>▲ To people</span><b class="num"></b><span>Cleared ▼</span>';

/** Show the result of one threshold: summary lines, slider value, row verdicts and the cut line. */
function update(t) {
  const result = review(BOARDS, t);
  const lines = summary(result);
  $('with-ai').textContent = lines.withAi;
  $('missed').textContent = lines.missed;
  $('missed').classList.toggle('warn', result.missed > 0);
  $('cleared').textContent = lines.cleared;
  $('threshold-out').textContent = `${t}%`;
  slider.setAttribute('aria-valuetext', `${t} percent`);
  for (const b of ordered) {
    const li = rows.get(b.id);
    const v = verdict(b, t);
    if (li.dataset.verdict === v) continue;
    li.dataset.verdict = v;
    li.querySelector('.verdict').textContent = WORDS[v];
  }
  const firstCleared = result.cleared.length ? rows.get(result.cleared[0].id) : null;
  if (cut.parentNode !== list || cut.nextElementSibling !== firstCleared) list.insertBefore(cut, firstCleared);
  cut.querySelector('b').textContent = `${t}%`;
  // a listener that throws (the 3D scene) must never stop the page's update or the live region
  for (const fn of listeners) {
    try {
      fn(t);
    } catch (err) {
      console.warn('Inspection demo: a threshold listener failed', err);
    }
  }
  return lines;
}

/** Calls fn(t) now with the slider's value, then after every update(t), so the 3D scene follows the page. Returns
 * a function that stops it. */
export function onThreshold(fn) {
  listeners.add(fn);
  fn(Number(slider.value));
  return () => listeners.delete(fn);
}

let announceTimer = 0;
slider.addEventListener('input', () => {
  const lines = update(Number(slider.value));
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    $('announce').textContent = `${lines.withAi}. ${lines.missed}. ${lines.cleared}.`;
  }, ANNOUNCE_MS);
});
update(Number(slider.value)); // the browser may have kept a moved slider across a reload

// ---------------------------------------------------------------- close-up
let opener = null, openedFromScene = false;
function show(b) {
  const t = Number(slider.value);
  const v = verdict(b, t);
  $('detail-title').textContent = `Board ${b.id}`;
  $('detail-body').innerHTML = `${boardSvg(b, { size: 320, box: true })}
    <p class="legend"><span class="swatch" aria-hidden="true"></span>Dashed box: the spot the AOI machine flagged</p>
    <dl>
      <dt>AOI said</dt><dd>${esc(b.aoiCall)}</dd>
      <dt>AI score</dt><dd class="num">${b.score}%</dd>
      <dt>Truth</dt><dd>${esc(truthLabel(b))}</dd>
      <dt>At <span class="num">${t}%</span></dt><dd data-verdict="${v}">${WORDS[v]}</dd>
    </dl>
    <p class="note">${esc(b.note)}</p>`;
  dialog.showModal();
}

/** Opens a board's close-up, as a click on its row does; that row's button is the opener. Opened from the 3D scene,
 * the dialog hands focus back to the row without scrolling the page to it, so the scene stays where it was. */
export function openBoard(id, { fromScene = false } = {}) {
  const button = rows.get(id)?.querySelector('button');
  if (!button || dialog.open) return;
  opener = button;
  openedFromScene = fromScene;
  show(BOARDS.find((b) => b.id === id));
}
list.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-id]');
  if (button) openBoard(button.dataset.id);
});
$('detail-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // a tap on the backdrop
dialog.addEventListener('close', () => { // Esc, Close or backdrop: back to the row
  if (openedFromScene) opener?.focus({ preventScroll: true });
  else opener?.focus();
});
