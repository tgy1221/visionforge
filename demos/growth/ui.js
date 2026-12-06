// The growth demo page: one story state, the controls, the owner's screen and the URL hash.
// The story (beats, counters, names) lives in story.js and cafe.js; screens.js draws the phone.
import { CAFE } from './cafe.js';
import {
  DEFAULT_NAME, initialState, advanceBeat, goToChapter, settle, countersAt, cleanName, fillName, money, count, parseHash, toHash,
} from './story.js';
import { drawChapter } from './screens.js';

const TRADES = { cafe: CAFE };
const trade = CAFE;
const LAST = trade.chapters.length - 1;
const $ = (id) => document.getElementById(id);
const phone = $('screen');
const motionOk = matchMedia('(prefers-reduced-motion: no-preference)');
const narrow = matchMedia('(max-width: 899px)');
const now = () => performance.now();

let state = initialState();
/** Where the spoken caption starts: settle can pass beats, and the caption then says each of them. */
let said = { chapter: 0, beat: 0 };
/** Moves the story on. Out of play mode a chapter opens on its first choice (story.js settle). */
function moveTo(next) {
  said = { chapter: next.chapter, beat: next.beat };
  state = settle(trade, next, now());
}
moveTo(goToChapter(trade, initialState(), parseHash(location.hash, TRADES).chapter, now()));
let name = DEFAULT_NAME;
let lang = 'en';
let drawnChapter = null;
/** What the current screen drew: its videos and the empty box for the 3D menu (chapter 3). Play mode uses them. */
let media = { videos: [], menuBox: null };

// ---------------------------------------------------------------- moving the story
function go(chapter) {
  moveTo(goToChapter(trade, state, chapter, now()));
  render();
}
function onChoice() {
  const wasIn = phone.contains(document.activeElement);
  moveTo(advanceBeat(trade, state, now()));
  render();
  if (wasIn && !phone.contains(document.activeElement)) (phone.querySelector('[data-choice]') ?? phone).focus({ preventScroll: true });
}
// Play mode (timed beats, muted video) is wired with the videos; until then Play starts the story at chapter 1.
const onPlay = () => go(1);
// "Watch again" starts from a fresh state: the story's last advanceBeat leaves beatStartedAt stale.
function onRestart() {
  moveTo(initialState());
  render();
  phone.querySelector('[data-choice]')?.focus({ preventScroll: true });
}
const onName = (raw, { typing = false } = {}) => { name = cleanName(raw); render({ quiet: typing }); };
const onLang = (l) => { lang = l; render(); };

// ---------------------------------------------------------------- rail and controls
const railButtons = trade.chapters.map((ch, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  const n = document.createElement('span');
  n.className = 'rail-n';
  n.textContent = String(i).padStart(2, '0');
  const t = document.createElement('span');
  t.className = 'rail-t';
  t.textContent = ch.title;
  b.append(n, t);
  b.addEventListener('click', () => go(i));
  const li = document.createElement('li');
  li.append(b);
  $('rail').append(li);
  return b;
});
const KEYS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
$('rail').addEventListener('keydown', (e) => {
  const from = railButtons.indexOf(e.target);
  if (from < 0) return;
  const to = e.key === 'Home' ? 0 : e.key === 'End' ? LAST : KEYS[e.key] ? from + KEYS[e.key] : null;
  if (to === null || to < 0 || to > LAST) return;
  e.preventDefault();
  go(to);
  railButtons[to].focus();
});
const press = (id, fn) => $(id).addEventListener('click', () => { if ($(id).getAttribute('aria-disabled') !== 'true') fn(); });
press('back', () => go(state.chapter - 1));
press('next', () => go(state.chapter + 1));
press('play', () => onPlay());

// ---------------------------------------------------------------- owner's screen
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const TILES = [
  { ch: 'seen', key: 'seen', short: 'seen', sub: () => 'people near you, in 3 languages' },
  { ch: 'found', key: 'listingViews', short: 'listing views', sub: (k) => `${count(k.directions)} asked for directions` },
  { ch: 'visits', key: 'visits', short: 'site visits', sub: (k) => (k.visits ? `from the ad ${k.fromAd}% · search ${k.fromSearch}% · other ${k.fromOther}%` : 'from the ad, search and other') },
  { ch: 'orders', key: 'orders', short: 'orders', sub: (k) => money(k.revenue) },
  { ch: 'back', key: 'cameBack', short: 'came back', sub: (k) => [k.cameBack && `${pct(k.cameBack, k.orders)}% of orders`, k.newsSent && `1 message to ${count(k.newsSent)} regulars who said yes`].filter(Boolean).join(' · ') || 'customers who ordered again' },
  { ch: 'reviews', key: 'reviews', short: 'reviews', sub: (k) => (k.reviews ? `average ${k.rating.toFixed(1)} · review link sent to every customer` : 'review link sent to every customer') },
].map((t) => ({ ...t, index: trade.chapters.findIndex((c) => c.id === t.ch), node: document.querySelector(`[data-tile="${t.ch}"]`) }));

const shownNum = new WeakMap();
const frames = new WeakMap();
/** Sets a counter; it counts up (never down) unless the visitor asked for less motion. */
function setNum(node, value) {
  const from = shownNum.get(node) ?? 0;
  shownNum.set(node, value);
  cancelAnimationFrame(frames.get(node));
  if (!motionOk.matches || value <= from || drawnChapter === null) { node.textContent = count(value); return; }
  const t0 = now();
  const step = (t) => {
    const p = Math.min(1, (t - t0) / 700);
    node.textContent = count(Math.round(from + (value - from) * (1 - (1 - p) ** 3)));
    if (p < 1) frames.set(node, requestAnimationFrame(step));
  };
  frames.set(node, requestAnimationFrame(step));
}
/** Replays a one-shot CSS animation (the CSS only animates under prefers-reduced-motion: no-preference). */
function flash(node) {
  node.classList.remove('flash');
  void node.offsetWidth;
  node.classList.add('flash');
}

function latestEvent(c, b) {
  for (let i = c; i >= 0; i--) {
    const beats = trade.chapters[i].beats;
    for (let j = i === c ? b : beats.length - 1; j >= 0; j--) if (beats[j].event) return beats[j].event;
  }
  return null;
}

function renderOwner(k) {
  $('owner-name').textContent = name;
  for (const t of TILES) {
    const where = state.chapter === LAST || t.index < state.chapter ? 'done' : t.index === state.chapter ? 'now' : 'later';
    t.node.dataset.state = where;
    setNum(t.node.querySelector('[data-num]'), k[t.key]);
    t.node.querySelector('[data-sub]').textContent = t.sub(k);
    const tag = trade.chapters[t.index].tag;
    t.node.querySelector('[data-by]').textContent = where === 'now' && tag ? `Done by: ${tag.text.replace(/^This step: /, '')}` : '';
  }
  const event = latestEvent(state.chapter, state.beat);
  const box = $('event');
  if (box.textContent !== (event ?? box.dataset.empty)) {
    box.textContent = event ?? box.dataset.empty;
    if (event) flash($('event-box'));
  }
  const tile = TILES.find((t) => t.index === state.chapter);
  const strip = state.chapter === 0 ? 'a new week, all at 0' : tile ? `${tile.short} ${count(k[tile.key])}` : 'the whole week';
  const label = $('strip-label');
  if (label.textContent !== strip) {
    label.textContent = strip;
    if (drawnChapter !== null) flash($('owner-toggle'));
  }
}

function setSheet(open) {
  $('owner-toggle').setAttribute('aria-expanded', String(open));
  $('owner').toggleAttribute('data-open', open);
}
$('owner-toggle').addEventListener('click', () => setSheet($('owner-toggle').getAttribute('aria-expanded') !== 'true'));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('owner').hasAttribute('data-open')) {
    setSheet(false);
    $('owner-toggle').focus();
  }
});
narrow.addEventListener('change', () => setSheet(false));

// ---------------------------------------------------------------- drawing
/** Draws everything for the current state. `quiet` leaves the spoken caption alone (the visitor is typing). */
function render({ quiet = false } = {}) {
  const chapter = trade.chapters[state.chapter];
  const k = countersAt(trade, state.chapter, state.beat);
  media = drawChapter(phone, trade, state, { name, lang, onChoice, onLang, onName, onPlay, onRestart });
  $('phone').dataset.screen = chapter.screen;

  railButtons.forEach((b, i) => {
    if (i === state.chapter) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
    b.dataset.done = String(i < state.chapter);
  });
  $('where').textContent = state.chapter === 0 ? 'Start' : `${state.chapter} / ${LAST} · ${chapter.title}`;
  $('back').setAttribute('aria-disabled', String(state.chapter === 0));
  $('next').setAttribute('aria-disabled', String(state.chapter === LAST));
  $('next').classList.toggle('nudge', state.chapter < LAST && !phone.querySelector('[data-choice]'));
  const from = said.chapter === state.chapter ? Math.min(said.beat, state.beat) : state.beat;
  const say = chapter.beats.slice(from, state.beat + 1).map((b) => fillName(b.say, name)).join(' ');
  if (!quiet && $('say').textContent !== say) $('say').textContent = say;

  $('tag').textContent = chapter.tag?.text ?? '';
  $('tag').hidden = !chapter.tag;
  const more = $('more');
  more.hidden = !chapter.link || chapter.screen === 'week';
  if (chapter.link) {
    more.href = chapter.link.href;
    more.textContent = `${chapter.link.text} →`;
  }
  renderOwner(k);

  if (drawnChapter !== state.chapter) {
    if (drawnChapter !== null || location.hash) history.replaceState(null, '', toHash(trade.id, state.chapter));
    drawnChapter = state.chapter;
  }
}

addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#/')) return;
  const { chapter } = parseHash(location.hash, TRADES);
  if (chapter !== state.chapter) go(chapter);
});

render();
