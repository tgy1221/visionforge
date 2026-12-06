// The growth demo page: one story state, play mode, the controls, the owner's screen and the URL hash.
// The story (beats, counters, names) lives in story.js and cafe.js; screens.js draws the phone; media.js plays
// the videos and loads the 3D menu.
import { CAFE } from './cafe.js';
import {
  DEFAULT_NAME, initialState, advanceBeat, goToChapter, settle, play, pause, tick, countersAt, cleanName, money, count, parseHash, toHash,
  latestEvent, caption, shouldPause, playControl,
} from './story.js';
import { drawChapter } from './screens.js';
import { stopAllVideos, playMuted, loadMenu3d } from './media.js';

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
let dish = trade.menu[0].id; // the dish in the 3D menu
let drawnChapter = null;
let drawnBeat = 0;
/** What the current screen drew: its videos and the empty box for the 3D menu (chapter 3). */
let media = { videos: [], menuBox: null };
/** Set when a tap, a key or a hidden tab paused play mode: the Play control then reads Resume. */
let interrupted = false;
let timer = 0;
let menuLoad = null; // media.js loadMenu3d's promise, from chapter 3's first drawing on
let viewer = null; // the 3D menu, once it has loaded
let has3d = true; // false once this browser can't show the 3D menu: the dish names stop being buttons

// ---------------------------------------------------------------- moving the story
function go(chapter) {
  if (!state.playing) interrupted = false;
  moveTo(goToChapter(trade, state, chapter, now())); // goToChapter keeps playing: Back / Next go on from beat 0
  render();
}
function onChoice() {
  moveTo(advanceBeat(trade, state, now()));
  render();
}
// "Watch again" starts from a fresh state: the story's last advanceBeat leaves beatStartedAt stale.
function onRestart() {
  interrupted = false;
  moveTo(initialState());
  render();
  phone.querySelector('[data-choice]')?.focus({ preventScroll: true });
}
const onName = (raw, { typing = false } = {}) => { name = cleanName(raw); render({ quiet: typing }); };
// Her language: a chip in the feed or the switch on the site. A chip tap pauses play mode (its cut has sound).
const onLang = (l) => { halt(); lang = l; render(); };
function pickDish(id) {
  dish = id;
  viewer?.show(id);
}
const onDish = (id) => { pickDish(id); render({ quiet: true }); };

// ---------------------------------------------------------------- play mode
/** Plays the story with timed beats: from chapter 1 on the start and end screens, otherwise from here. */
function onPlay() {
  if (!motionOk.matches) return; // reduced motion: step through only
  const t = now();
  const fresh = state.chapter === 0 || controlMode() === 'restart'; // Resume on chapter 7 goes on with chapter 7
  const from = fresh ? goToChapter(trade, state, 1, t) : state;
  interrupted = false;
  moveTo(play(from, t)); // play() starts the beat clock afresh, so a resumed beat gets its full time
  render();
}
/** Stops play mode. Its video stops too, unless the tap was on a video's own button or controls. */
function halt(target) {
  if (!state.playing) return false;
  state = pause(state);
  interrupted = true;
  if (!target?.closest?.('video[controls], [data-video]')) stopAllVideos(phone);
  return true;
}
const interrupt = (e) => { if (halt(e?.target)) render(); };
/** One timer for the current beat. tick decides whether a beat is over, so an early or stale timer moves nothing. */
function schedule() {
  clearTimeout(timer);
  if (!state.playing) return;
  const beat = trade.chapters[state.chapter].beats[state.beat];
  timer = setTimeout(onTimer, Math.max(0, state.beatStartedAt + beat.ms - now()) + 20);
}
function onTimer() {
  const next = tick(trade, state, now());
  if (next === state) { schedule(); return; }
  moveTo(next); // after the last beat tick stops playing: the control then reads Restart
  const beat = trade.chapters[state.chapter].beats[state.beat];
  if (state.playing) { // her taps on the site happen by themselves
    if (beat.lang) lang = lang === beat.lang ? 'en' : beat.lang;
    if (beat.dish) pickDish(beat.dish);
  }
  render();
}

// A tap inside the story or a key pauses play mode, and the Play control reads Resume; a scroll does not
// (story.js shouldPause decides). The controls that steer it keep playing: Back, Next and the rail go on from the
// new chapter; Play / Pause has its own click.
const STEER = '#back, #next, #play, #rail button';
const CONTROL = 'a[href], button, input, select, textarea, summary, video[controls], [contenteditable="true"]';
const story = $('main');
const pauseIf = (e, input) => { if (shouldPause({ targetIsSteer: Boolean(e.target?.closest?.(STEER)), ...input })) interrupt(e); };
let touch = null; // the touch going on: where it went down and how far it has moved since
story.addEventListener('pointerdown', (e) => {
  touch = e.pointerType === 'touch' ? { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 } : null;
  pauseIf(e, { pointerType: e.pointerType, phase: 'down' });
});
story.addEventListener('pointermove', (e) => {
  if (touch?.id === e.pointerId) touch.moved = Math.max(touch.moved, Math.hypot(e.clientX - touch.x, e.clientY - touch.y));
});
story.addEventListener('pointercancel', (e) => { if (touch?.id === e.pointerId) touch = null; }); // the browser is scrolling
story.addEventListener('pointerup', (e) => {
  const t = touch?.id === e.pointerId ? touch : null;
  touch = null;
  pauseIf(e, { pointerType: e.pointerType, phase: 'up', moved: t?.moved ?? 0, cancelled: e.pointerType === 'touch' && !t });
});
story.addEventListener('focusin', (e) => pauseIf(e, { focus: true }));
addEventListener('keydown', (e) => pauseIf(e, { key: e.key, focusOnControl: Boolean(e.target?.closest?.(CONTROL)) }));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') interrupt(); });
motionOk.addEventListener('change', () => {
  if (!motionOk.matches) halt();
  render({ quiet: true });
});

const MODES = { play: ['▶', 'Play'], pause: ['❚❚', 'Pause'], resume: ['▶', 'Resume'], restart: ['↺', 'Restart'] };
const controlMode = () => playControl({ playing: state.playing, interrupted, chapter: state.chapter, last: LAST });
function renderPlay() {
  const b = $('play');
  b.hidden = !motionOk.matches; // reduced motion: Back / Next step through, nothing plays by itself
  const mode = controlMode();
  if (b.dataset.mode === mode) return;
  b.dataset.mode = mode;
  b.querySelector('.ctl-i').textContent = MODES[mode][0];
  b.querySelector('.ctl-t').textContent = MODES[mode][1];
}

/** Chapter 3's box gets the one 3D viewer; the first time, three.js loads. Without it the rows stay text. */
function attachMenu(box) {
  const first = !menuLoad;
  menuLoad = loadMenu3d(box, { reducedMotion: !motionOk.matches });
  if (!first) return;
  menuLoad.then((v) => {
    viewer = v;
    if (v) v.show(dish);
    else {
      has3d = false;
      render(); // the dish names stop being buttons, and the caption stops talking about 3D
    }
  });
}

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
press('play', () => (state.playing ? interrupt() : onPlay()));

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
  if (value === from) return; // drawing again (a pause, a name) leaves a count-up running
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
  const event = latestEvent(trade, state.chapter, state.beat);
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

// Wide screens: the banner and the rail + controls block stay at the top, and growth.css sizes the phone to the
// space left under them. Their heights change with the width (the banner and the rail wrap) and the caption.
const banner = document.querySelector('.demo-banner');
const deck = document.querySelector('.deck');
function measureTop() {
  const root = document.documentElement.style;
  root.setProperty('--banner-h', `${Math.ceil(banner.getBoundingClientRect().height)}px`);
  root.setProperty('--deck-h', `${Math.ceil(deck.getBoundingClientRect().height)}px`); // 0 on phones: there it is no box
}
if (typeof ResizeObserver === 'function') {
  const watch = new ResizeObserver(measureTop);
  watch.observe(banner);
  watch.observe(deck);
} else {
  measureTop();
  addEventListener('resize', measureTop);
}

// ---------------------------------------------------------------- drawing
/** Draws everything for the current state. `quiet` leaves the spoken caption alone (the visitor is typing). */
function render({ quiet = false } = {}) {
  const chapter = trade.chapters[state.chapter];
  const k = countersAt(trade, state.chapter, state.beat);
  // On every chapter change every video stops; in play mode the new chapter's video then plays, muted.
  if (state.chapter !== drawnChapter || state.beat < drawnBeat) stopAllVideos(phone);
  const focusIn = phone.contains(document.activeElement);
  media = drawChapter(phone, trade, state, {
    name, lang, dish, canPlay: motionOk.matches, onChoice, onLang, onName, onPlay, onRestart, onDish: has3d ? onDish : null,
  });
  $('phone').dataset.screen = chapter.screen;
  if (media.menuBox) attachMenu(media.menuBox);
  if (state.playing) playMuted(media.videos[0]);
  // A new screen took the focused button away: Pause while playing, otherwise the next thing to tap.
  if (focusIn && !phone.contains(document.activeElement)) (state.playing ? $('play') : phone.querySelector('[data-choice]') ?? phone).focus({ preventScroll: true });

  railButtons.forEach((b, i) => {
    if (i === state.chapter) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
    b.dataset.done = String(i < state.chapter);
  });
  $('where').textContent = state.chapter === 0 ? 'Start' : `${state.chapter} / ${LAST} · ${chapter.title}`;
  $('back').setAttribute('aria-disabled', String(state.chapter === 0));
  $('next').setAttribute('aria-disabled', String(state.chapter === LAST));
  $('next').classList.toggle('nudge', !state.playing && !interrupted && state.chapter < LAST && !phone.querySelector('[data-choice]'));
  renderPlay();
  // The live region says every beat passed on the way here. The visible caption sits in the sticky controls at every
  // width now (on wide screens too, under the banner), so it shows only the current beat and keeps that block short.
  const { shown, heard } = caption(trade, state, said, name, { narrow: true, has3d });
  if (!quiet && $('say').textContent !== shown) $('say').textContent = shown;
  if (!quiet && $('say-live').textContent !== heard) $('say-live').textContent = heard;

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
  drawnBeat = state.beat;
  schedule();
}

addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#/')) return;
  const { chapter } = parseHash(location.hash, TRADES);
  if (chapter !== state.chapter) go(chapter);
});

render();
