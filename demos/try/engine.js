// The try-it demo's answer engine: word matching, no AI and no network. It answers only by quoting whole lines of the
// owner's own text, so it can never state a price, time or fact the text does not hold. Kept behind answer() so another
// engine could replace it.
import { STOP, GREETINGS, DAYS, RANGE_WORDS, EVERY_DAY, GROUPS, MEDICAL_LEGAL, SAFE, HEALTH, REFUND, TRAFFIC } from './words.js';

export const LIMITS = { chars: 20000, lines: 400 };
export const FROM = 'From your text:';
export const NOT_FOUND = "I can't find that in your text. A real assistant would pass it to you.";
export const HANDOVER = 'That one is for you: a real assistant passes it to a person.';
export const ALSO_HANDOVER = 'A real assistant would also pass this to you.';
export const EMPTY = 'Paste your information first, or pick an example.';
export const PROMPT = 'Ask me what your customers ask: prices, opening hours, where you are.';
export const noPrice = (line) => `Your text mentions “${line}” but gives no price.`;

const INTENTS = new Set(['price', 'hours', 'where']);
const TIME_KEYS = ['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'today', 'tomorrow', 'holiday'];
const AMOUNT = /(^|[^a-z])(rm|\$)\s?\d|\b\d+\.\d{2}\b(?!\s?(am|pm|pagi|petang|malam))|\d\s?(ringgit|sen)\b|[\p{L}].*\s\d{1,4}(\.\d{1,2})?\s*$/iu;
// A bare "4.00" is a price, not a time: only am/pm, "7:30" and noon words count.
const TIME = /\b\d{1,2}([.:]\d{2})?\s?(am|pm|pagi|petang|malam)\b|\b\d{1,2}:\d{2}\b|\b(noon|midnight|tengah hari|tengah malam)\b|\b24\s?(hours?|hrs|jam)\b/i;
const ADDRESS = /\b(jalan|jln|taman|lot|no\.?\s?\d+|lorong|persiaran|lebuh|kampung|kg|bandar|seksyen|section|blok|block|tingkat|floor|unit|street|road|mall|plaza|medan)\b/i;
const LIST = /^\s*([-•*·–—>]|\d+[.)])|^(\s{2,}|\t)\S/;

/** Light English folding: plurals, -ing, -ed and a final e, so "closed", "closes" and "close" meet. */
function fold(w) {
  if (!/^[a-z]+$/.test(w) || w.length < 4) return w;
  let s = w;
  if (s.endsWith('ies')) s = `${s.slice(0, -3)}y`;
  else if (/(s|x|z|ch|sh)es$/.test(s)) s = s.slice(0, -2);
  else if (s.endsWith('s') && !/(ss|us|is)$/.test(s)) s = s.slice(0, -1);
  if (s.endsWith('ing') && s.length >= 6) s = s.slice(0, -3);
  else if (s.endsWith('ed') && s.length >= 5) s = s.slice(0, -2);
  if (s.endsWith('e') && s.length > 3) s = s.slice(0, -1);
  return s;
}

// Single words map to their group's keys (as typed and folded); phrases are swapped for a token first.
const WORD_KEYS = new Map();
const PHRASES = [];
for (const [key, entries] of GROUPS) {
  const keys = [key].flat();
  for (const e of entries) {
    if (e.includes(' ')) PHRASES.push([` ${e} `, ` __${PHRASES.length} `, keys]);
    else { WORD_KEYS.set(e, keys); if (!WORD_KEYS.has(fold(e))) WORD_KEYS.set(fold(e), keys); }
  }
}
PHRASES.sort((a, b) => b[0].length - a[0].length);
const PHRASE_KEYS = new Map(PHRASES.map(([, token, keys]) => [token.trim(), keys]));

const DAY_INDEX = new Map(DAYS.flatMap((names, i) => names.map((n) => [n, i])));
const DAY_ALT = [...DAY_INDEX.keys()].sort((a, b) => b.length - a.length).join('|');
const RANGE = new RegExp(`\\b(${DAY_ALT})\\b\\.?\\s*(?:${RANGE_WORDS.map((w) => (/\w/.test(w) ? `\\b${w}\\b` : w)).join('|')})\\s*\\b(${DAY_ALT})\\b`, 'g');

const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase();

/** Words, numbers and pairs of Chinese characters, with phrases swapped for their tokens. */
function tokens(lower) {
  const spaced = lower.replace(/(\p{Script=Han}+)/gu, ' $1 ');
  const out = [];
  for (const m of spaced.matchAll(/(\p{Script=Han}+)|([\p{L}\p{M}]+)|(\d+(?:[.,]\d+)?)/gu)) {
    if (m[1]) {
      if (m[1].length === 1) out.push(m[1]);
      for (let i = 0; i < m[1].length - 1; i++) out.push(m[1].slice(i, i + 2));
    } else out.push(m[2] ?? m[3]);
  }
  let joined = ` ${out.join(' ')} `;
  for (const [phrase, token] of PHRASES) joined = joined.split(phrase).join(token);
  return joined.trim().split(' ').filter(Boolean);
}

/** The keys a piece of text holds, after stop words and greetings are dropped. */
function keysOf(toks) {
  const keys = new Set();
  for (const t of toks) {
    if (STOP.has(t) || GREETINGS.has(t)) continue;
    for (const k of PHRASE_KEYS.get(t) ?? WORD_KEYS.get(t) ?? WORD_KEYS.get(fold(t)) ?? [fold(t)]) keys.add(k);
  }
  return keys;
}

/** Every day inside a range on the line ("Wed–Fri" holds Thursday), and every day for "daily". */
function rangeDays(lower) {
  const days = [];
  if (EVERY_DAY.test(lower)) for (let i = 0; i < 7; i++) days.push(`d${i}`);
  for (const m of lower.matchAll(RANGE)) {
    const from = DAY_INDEX.get(m[1]);
    const to = DAY_INDEX.get(m[2]);
    for (let i = from; ; i = (i + 1) % 7) { days.push(`d${i}`); if (i === to) break; }
  }
  return days;
}

/** One entry per non-empty line, with the heading it sits under. */
export function splitLines(text) {
  const raw = String(text ?? '').split(/\r?\n/);
  const isHead = raw.map((l, p) => {
    const t = l.trim();
    if (!t || LIST.test(l) || t.length > 40) return false;
    return t.endsWith(':') || (!/\d/.test(t) && Boolean(raw[p + 1]?.trim()) && LIST.test(raw[p + 1]));
  });
  const heading = raw.map(() => null);
  raw.forEach((l, p) => {
    if (!isHead[p]) return;
    const name = l.trim().replace(/:$/, '').trim();
    const listMode = LIST.test(raw[p + 1] ?? '');
    for (let q = p + 1; q < raw.length && raw[q].trim() && !isHead[q] && (!listMode || LIST.test(raw[q])); q++) heading[q] = name;
  });
  return raw.flatMap((l, p) => (l.trim() ? [{ text: l.trim(), heading: heading[p], isHeading: isHead[p] }] : []));
}

/** The first 20,000 characters, then the first 400 non-empty lines. */
export function clip(text) {
  let t = String(text ?? '');
  let cut = false;
  if (t.length > LIMITS.chars) { t = t.slice(0, LIMITS.chars); cut = true; }
  const raw = t.split(/\r?\n/);
  let count = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i].trim() && ++count > LIMITS.lines) { t = raw.slice(0, i).join('\n'); cut = true; break; }
  }
  return { text: t, cut };
}

function analyse(text) {
  return splitLines(text).map((l) => {
    const lower = norm(l.text);
    const own = keysOf(tokens(lower));
    for (const d of rangeDays(lower)) own.add(d);
    const inherited = new Set([...(l.heading ? keysOf(tokens(norm(l.heading))) : [])].filter((k) => !own.has(k)));
    return {
      ...l, own, inherited,
      amount: AMOUNT.test(l.text),
      time: TIME.test(lower) || TIME_KEYS.some((k) => own.has(k)),
      address: ADDRESS.test(lower),
    };
  });
}

const reply = (kind, text, lines = []) => ({ kind, text, lines });

export function answer(text, question) {
  const q = norm(question);
  const flat = ` ${q.replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const toks = tokens(q).filter((t) => !(t === 'jam' && TRAFFIC.test(flat)));
  if (!toks.some((t) => !STOP.has(t) && !GREETINGS.has(t))) return reply('prompt', PROMPT);
  const lines = analyse(clip(text).text);
  if (!lines.length) return reply('empty', EMPTY);
  if (MEDICAL_LEGAL.some((r) => r.test(flat)) || (SAFE.test(flat) && HEALTH.test(flat))) return reply('handover', HANDOVER);
  const refund = REFUND.some((r) => r.test(flat));

  const asked = keysOf(toks);
  const hoursWord = asked.has('hours');
  const price = asked.has('price') && !hoursWord;
  const hours = hoursWord || TIME_KEYS.some((k) => asked.has(k));
  const where = asked.has('where');
  const df = (k) => lines.filter((l) => l.own.has(k) || l.inherited.has(k)).length;
  // Chinese pairs that no line holds are question words ("多少", "少钱"), not things asked about.
  const items = [...asked].filter((k) => !INTENTS.has(k) && !(/\p{Script=Han}/u.test(k) && !df(k)));
  const weight = new Map(items.map((k) => [k, Math.log(1 + lines.length / Math.max(df(k), 1))]));
  const total = items.reduce((s, k) => s + weight.get(k), 0);

  let found = lines.map((l, i) => {
    const matched = items.reduce((s, k) => s + (l.own.has(k) ? weight.get(k) : l.inherited.has(k) ? weight.get(k) / 2 : 0), 0);
    // A line that says "Address:" beats one that only mentions a street; a "1.5 hours each" line is not opening hours.
    const bonus = (price && l.amount ? 1.5 : 0) + (hours && l.time ? 1 : 0)
      + (where && (l.address || l.own.has('where')) ? 1.5 + (l.own.has('where') ? 1 : 0) : 0);
    const ok = !l.isHeading && (items.length ? matched / total >= 0.5 : bonus > 0);
    return { i, l, ok, score: matched + bonus };
  }).filter((c) => c.ok).sort((a, b) => b.score - a.score || a.i - b.i);

  const finish = (kind, body, cited) => (refund ? reply('handover', `${body}\n${ALSO_HANDOVER}`, cited) : reply(kind, body, cited));
  if (price && items.length && found.length) {
    const priced = found.filter((c) => c.l.amount);
    if (!priced.length) return finish('answer', noPrice(found[0].l.text), [found[0].i]);
    found = priced;
  }
  if (!found.length) return refund ? reply('handover', HANDOVER) : reply('notfound', NOT_FOUND);
  // "What are your opening hours?" may need a line per day; anything else quotes at most three lines.
  const most = hours && !items.length ? 7 : 3;
  const picked = found.filter((c) => c.score >= 0.8 * found[0].score).slice(0, most);
  return finish('answer', [FROM, ...picked.map((c) => `“${c.l.text}”`)].join('\n'), picked.map((c) => c.i));
}
