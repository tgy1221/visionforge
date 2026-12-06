// Story engine for the growth demo: pure, no DOM, no timers, no clock (callers pass `now`).
// A trade (see cafe.js) is data: chapters made of beats. State only says where we are.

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

/** The visitor's own café name: letters, digits, spaces and & ' - . only, 30 characters at most. */
export function cleanName(raw) {
  const cut = String(raw ?? '').replace(/[^\p{L}\p{N} &'\-.\s]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30).trim();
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
