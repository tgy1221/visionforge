// Story engine for the growth demo: pure, no DOM, no timers, no clock (callers pass `now`).
// A trade (see cafe.js) is data: chapters made of beats. State only says where we are.
// The page's own decisions live here too, so they are tested: the Latest event, the caption, what pauses play mode
// and what the Play control offers.

export const DEFAULT_NAME = 'Kopi Contoh';
const ZERO = { seen: 0, listingViews: 0, directions: 0, visits: 0, fromAd: 0, fromSearch: 0, fromOther: 0, orders: 0, revenue: 0, cameBack: 0, newsSent: 0, reviews: 0, rating: 0 };

export const initialState = () => ({ chapter: 0, beat: 0, playing: false, beatStartedAt: null });

export function advanceBeat(trade, state, now) {
  const chapter = trade.chapters[state.chapter];
  if (state.beat < chapter.beats.length - 1) return { ...state, beat: state.beat + 1, beatStartedAt: now };
  if (state.chapter < trade.chapters.length - 1) return { ...state, chapter: state.chapter + 1, beat: 0, beatStartedAt: now };
  return { ...state, playing: false };
}

export function goToChapter(trade, state, n, now) {
  const chapter = Math.min(Math.max(Math.trunc(n) || 0, 0), trade.chapters.length - 1);
  return { ...state, chapter, beat: 0, beatStartedAt: now };
}

/** Out of play mode a chapter opens on its first choice: the beats before it (which have none) pass at once. */
export function settle(trade, state, now) {
  const first = trade.chapters[state.chapter].beats.findIndex((b) => b.choice);
  let out = state;
  while (!out.playing && out.chapter === state.chapter && out.beat < first) out = advanceBeat(trade, out, now);
  return out;
}

export const play = (state, now) => ({ ...state, playing: true, beatStartedAt: now });
export const pause = (state) => ({ ...state, playing: false });

/** Advances at most one beat per call, so a hidden tab never skips several chapters. */
export function tick(trade, state, now) {
  if (!state.playing || state.beatStartedAt == null) return state;
  const beat = trade.chapters[state.chapter].beats[state.beat];
  return now - state.beatStartedAt >= beat.ms ? advanceBeat(trade, state, now) : state;
}

/** Every beat's `set`, from the start up to and including this beat. */
export function countersAt(trade, chapter, beat) {
  const out = { ...ZERO };
  for (let c = 0; c <= chapter; c++) {
    const beats = trade.chapters[c].beats;
    for (let b = 0; b < beats.length && (c < chapter || b <= beat); b++) Object.assign(out, beats[b].set);
  }
  return out;
}

const NAME_MAX = 30; // letters as seen (graphemes), not UTF-16 units
const MARKS_MAX = 3; // combining marks kept on one letter: Tamil, Devanagari, Thai and Burmese need up to 3
const KEPT = /[\p{L}\p{N}&'\-.]/u;
const GRAPHEMES = typeof Intl === 'object' && typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
/** The name split into letters as seen. Without Intl.Segmenter: a letter and the marks on it (all that is left after cleaning). */
const letters = (s) => (GRAPHEMES ? Array.from(GRAPHEMES.segment(s), (g) => g.segment) : s.match(/\P{M}\p{M}*/gu) ?? []);

/**
 * The visitor's own café name: letters (with up to 3 combining marks each, so Tamil and Indic vowel signs stay),
 * digits, spaces and & ' - . only, 30 letters at most. Curly apostrophes become '; markup characters, quotes, $,
 * emoji and control characters go; a mark goes with the character it sat on.
 */
export function cleanName(raw) {
  let out = '';
  let marks = -1; // marks on the last letter kept; -1 when there is no letter to put a mark on
  for (const ch of String(raw ?? '').normalize('NFC').replace(/[‘’]/g, "'")) {
    if (/\p{M}/u.test(ch)) {
      if (marks >= 0 && marks < MARKS_MAX) { out += ch; marks++; }
    } else if (KEPT.test(ch)) {
      out += ch;
      marks = /\p{L}/u.test(ch) ? 0 : -1;
    } else {
      if (/\s/u.test(ch)) out += ' ';
      marks = -1;
    }
  }
  const cut = letters(out.replace(/ +/g, ' ').trim()).slice(0, NAME_MAX).join('').trim();
  return /[\p{L}\p{N}]/u.test(cut) ? cut : DEFAULT_NAME;
}

export const fillName = (text, name) => text.replaceAll('{name}', name);
export const money = (n) => `RM ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const count = (n) => n.toLocaleString('en-US');

export function parseHash(hash, trades) {
  const m = /^#\/([a-z0-9-]+)\/(\d+)$/.exec(hash ?? '');
  if (!m || !Object.hasOwn(trades, m[1])) return { trade: 'cafe', chapter: 0 };
  return { trade: m[1], chapter: Math.min(Number(m[2]), trades[m[1]].chapters.length - 1) };
}

export const toHash = (tradeId, chapter) => `#/${tradeId}/${chapter}`;

/** The owner's Latest box: the newest event at or before this beat (null before the first one). */
export function latestEvent(trade, chapter, beat) {
  for (let c = chapter; c >= 0; c--) {
    const beats = trade.chapters[c].beats;
    for (let b = c === chapter ? beat : beats.length - 1; b >= 0; b--) if (beats[b].event) return beats[b].event;
  }
  return null;
}

/**
 * The spoken caption. `heard` is every beat from `from` (where the visitor arrived in this chapter) to the current
 * one, for the live region. `shown` is the same on wide screens, but only the current beat on narrow ones, where the
 * caption sits in the sticky controls. Without 3D, a beat's `sayWithout3d` replaces a line that talks about it.
 */
export function caption(trade, state, from, name, { narrow = false, has3d = true } = {}) {
  const beats = trade.chapters[state.chapter].beats;
  const start = from.chapter === state.chapter ? Math.min(from.beat, state.beat) : state.beat;
  const line = (b) => fillName(!has3d && b.sayWithout3d ? b.sayWithout3d : b.say, name);
  const heard = beats.slice(start, state.beat + 1).map(line).join(' ');
  return { heard, shown: narrow ? line(beats[state.beat]) : heard };
}

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Fn']);
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
const STEER_KEYS = new Set(['Enter', 'Tab', ...SCROLL_KEYS]);
/** How far (px) a touch may travel and still count as a tap rather than a scroll or a drag. */
export const TAP_SLOP = 10;

/**
 * Does this input pause play mode? A tap or a key does; a scroll does not. The steering controls (Back, Next,
 * Play / Pause and the rail: `targetIsSteer`) move the story themselves, and Tab moves along them.
 * - pointer: `{ pointerType, phase: 'down' | 'up', moved (px), cancelled }`. Mouse and pen pause on the way down;
 *   a touch only on the way up, if it stayed put and the browser did not take it for a scroll.
 * - key: `{ key, focusOnControl }`. Scroll keys on the page do not pause; on a control in the story they work it.
 * - focus: `{ focus: true }`, focus arriving on something in the story (Tab from Next into the phone).
 */
export function shouldPause({ pointerType, phase, moved = 0, cancelled = false, key, focus = false, targetIsSteer = false, focusOnControl = false }) {
  if (key !== undefined) {
    if (MODIFIERS.has(key)) return false;
    if (targetIsSteer) return !STEER_KEYS.has(key);
    return focusOnControl || !SCROLL_KEYS.has(key);
  }
  if (targetIsSteer) return false;
  if (focus) return true;
  if (pointerType === 'touch') return phase === 'up' && !cancelled && moved <= TAP_SLOP;
  return phase === 'down';
}

/** What the Play control offers: Pause while playing, Resume after an interruption, Restart once the story ended. */
export function playControl({ playing, interrupted, chapter, last }) {
  if (playing) return 'pause';
  if (interrupted && chapter > 0) return 'resume';
  if (chapter === last) return 'restart';
  return 'play';
}
