// The try-it demo's answer engine: word matching, no AI and no network. It answers only by quoting whole lines of the
// owner's own text, so it can never state a price, time or fact the text does not hold. Kept behind answer() so another
// engine could replace it.
import {
  STOP, GREETINGS, DAYS, RANGE_WORDS, EVERY_DAY, GROUPS, MEDICAL_LEGAL, DIAGNOSE, MACHINE, SAFE_WORD, SELAMAT_GREETING, HEALTH_WORD, REFUND, TRAFFIC,
  NEAR, CLAIM, DAMAGE, PLACE_NOUNS, QUESTION_FILLER, BP_WORD,
} from './words.js';

export const LIMITS = { chars: 20000, lines: 400 };
export const FROM = 'From your text:';
export const NOT_FOUND = "I can't find that in your text. A real assistant would pass it to you.";
export const HANDOVER = 'That one is for you: a real assistant passes it to a person.';
export const ALSO_HANDOVER = 'A real assistant would also pass this to you.';
export const EMPTY = 'Paste your information first, or pick an example.';
export const PROMPT = 'Ask me what your customers ask: prices, opening hours, where you are.';
export const noPrice = (line) => `Your text mentions “${line}” but I can't find its price.`;

const INTENTS = new Set(['price', 'hours', 'where']);
const TIME_KEYS = ['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'holiday'];
const DAY_KEYS = TIME_KEYS.slice(0, 7);
// Money: "RM 5", "$5", "3.50" (not "7.30am"), "5 ringgit", "50%", "12/=" and "12/-". A bare number ending a line is checked in
// trailingAmount. Every pattern here runs in time linear in the line, so a 20,000-character line with no breaks stays quick.
const MONEY = /(^|[^a-z])(rm|\$)\s?\d|\b\d+\.\d{2}\b(?!\s?(am|pm|pagi|petang|malam|pg|ptg|mlm))|\d\s?(ringgit|sen)\b|\d\s?%|\d\/[=-]/i;
// A number after one of these is a level, a size or a place, not a price ("Form 5", "size 2", "Lot 7", "Seremban 2", "Batu 9").
const LABEL = /(^|[^\p{L}])(form|year|years|tahun|darjah|standard|level|grade|age|umur|room|bilik|no|lot|jalan|jln|unit|size|saiz|blok|block|tingkat|floor|stall|gerai|table|meja|seremban|nilai|presint|precinct|fasa|phase|zon|zone|sektor|seksyen|section|ss|usj|pjs|pju|batu)\.?$/iu;
// "Free delivery", "Pemeriksaan percuma", "tiada caj tambahan": the line gives the price, nothing. Not "sugar-free", "nut free"
// or "feel free".
const FREE = /\b(percuma|free|(tiada|tak ada|takde|tanpa|no|no extra|tiada sebarang) (caj|charge|bayaran|fee|kos))\b/i;
// "Free gift card with every cheesecake", "Percuma air untuk setiap pembelian nasi": what follows is bought, not free.
const WITH_EVERY = /\b(with (every|each|any)|for (every|each)|untuk setiap|bagi setiap|dengan setiap|setiap pembelian)\b/i;
const NOT_FREE = /-free\b|\b(sugar|nut|pork|lard|msg|gluten|dairy|egg|alcohol|smoke|cruelty|hands|toll|duty|tax|stress|worry|hassle|scent|fragrance|paraben|caffeine|feel|bebas) free\b/gi;
// "PRICE LIST 2026", "Yuran 2027": a year ending a line is not a price.
const YEAR = /^20[2-3]\d$/;
// A bare "4.00" is a price, not a time: am/pm (pg/ptg/mlm in Malay), "7:30" and noon words count, and so do number ranges
// ("9 - 6", "9.00 - 18.00", "0900-1800") on a line that also says open, hours or a day.
const TIME = /\b\d{1,2}([.:]\d{2})?\s?(am|pm|pagi|petang|malam|pg|ptg|mlm|tgh|a\.m|p\.m)\b|\b\d{1,2}:\d{2}\b|\b(noon|midnight|tengah hari|tengah malam)\b/i;
// "Open 24 hours", "Buka 24 jam", "Restoran Contoh 24 Jam" are opening hours; "Batal 24 jam sebelum", "Ada tunda 24 jam" and "Siap
// dalam 24 jam" are not, unless the line also says open.
const ALL_DAY = /\b24\s?(hours?|hrs|jam)\b/i;
const OPEN_WORD = /\b(open\w*|buka\w*|dibuka|operat\w*|beroperasi|waktu)\b/i;
const NOT_OPEN = /\b(batal|cancel\w*|sebelum|before|notice|advance|awal|tunda|tow\w*|siap|dalam|within|hotline|reply|balas)\b/i;
const HOUR_RANGE = /\b\d{1,2}(?:[.:]\d{2})?\s*(?:-|–|—|to|until|till|hingga|sampai|ke)\s*\d{1,2}(?:[.:]\d{2})?\b|\b\d{4}\s*[-–—]\s*\d{4}\b/gi;
// A heading that names more than one thing: "Kek & Tart", "Nasi / Mee", "Cuci dan Wax".
const MANY = /[&/,+|]|\b(dan|and|n)\b/i;
// A price alone on its line, as food-app menus put it under the dish.
const AMOUNT_ONLY = /^(rm|\$)?\s?\d{1,5}(?:[.,]\d{1,2})?\s*(rm|ringgit)?$/i;
// A pasted FAQ: the line under a question is its answer.
const QUESTION = /\?\s*$|^(q\d*|soalan)\s*[:.)]/i;
const ADDRESS = /\b(jalan|jln|taman|lot|no\.?\s?\d+|lorong|persiaran|lebuh|kampung|kg|bandar|seksyen|section|blok|block|tingkat|floor|unit|street|road|mall|plaza|medan)\b/i;
const LIST = /^\s*([-•*·–—>]|\d+[.)])|^(\s{2,}|\t)\S/;
// "Berapa orang / hari / lama", "size berapa": a count, a span or a size, not a price.
const COUNT_Q = / (berapa|brp) (lama|hari|orang|org|ramai|jam|minit|kali|pax|bilik|minggu|bulan|tahun|umur|inci|inch|saiz|size)\b| (size|saiz|ukuran) (berapa|brp) /;
// "How long", "berapa lama", "bila siap": the answer is a line that gives a time span ("Siap dalam 24 jam", "Warranty 30 hari").
const DURATION_Q = / how long | (berapa|brp) (lama|hari|minggu) | bila (siap|ready|boleh ambil) | ambil masa /;
// "2 pcs", "100 bungkus", "20 orang", "3 malam": a count, not a size or a model.
const COUNT_WORDS = 'pcs|pc|piece|pieces|helai|keping|biji|unit|units|kotak|box|boxes|pax|orang|org|person|people|adults?|dewasa|kali|set|sets|pack|packs|botol|bottles?|bungkus|cawan|gelas|malam|nights?';
const QTY = new RegExp(`(\\d+)\\s?(${COUNT_WORDS})\\b`, 'g');
// On a line and in a question a count reads as count tokens ("(8-10 pax)" holds #n8, #n9 and #n10), so "10 inch" never meets
// "8-10 pax", "4 orang" picks "Pakej 4 orang" over "Pakej 2 orang", and a count the text does not hold is not asked about.
const COUNTED = new RegExp(`\\b(\\d{1,5})(?:\\s?[-–]\\s?(\\d{1,5}))?\\s?(${COUNT_WORDS})\\b`, 'g');
const COUNT_TOKEN = /^#n\d/;
const SIZE = /^(\d+([.,]\d+)?|#(?!n\d).*)$/;
// "3pm", "4:30pm", "5km": a clock time or a distance, not a size either.
const CLOCK_KM = /(\d+(?:[.,]\d+)?)(?::(\d{2}))?\s?(am|pm|a\.m|p\.m|pg|ptg|pagi|petang|mlm|tgh|km|kilometers?|kilometres?)\b/g;
// "4 year old", "6 months", "2 hari": an age or a span, which a line may give as a range ("from 3 years old"), not a size.
const AGE_SPAN = /(\d+)\s?(years?|yrs?|tahun|thn|umur|age|bulan|months?|minggu|weeks?|hari|days?|jam|hours?|hrs|minit|mins?|minutes?)\b/g;
const SPAN = /\b\d+(\s?-\s?\d+)?\s?(min|mins|minit|minute|minutes|jam|hour|hours|hrs|hari|day|days|minggu|week|weeks|bulan|month|months|tahun|thn|year|years|yr|yrs)\b/i;

/** Light English folding: plurals, -able, -ing, -ed and a final e, so "closed", "closes" and "close" meet, and "refundable" meets "refund". */
function fold(w) {
  if (!/^[a-z]+$/.test(w) || w.length < 4) return w;
  let s = w;
  if (s.endsWith('ies')) s = `${s.slice(0, -3)}y`;
  else if (/(s|x|z|ch|sh)es$/.test(s)) s = s.slice(0, -2);
  else if (s.endsWith('s') && !/(ss|us|is)$/.test(s)) s = s.slice(0, -1);
  if (s.endsWith('able') && s.length >= 8) s = s.slice(0, -4);
  else if (s.endsWith('ing') && s.length >= 6) s = s.slice(0, -3);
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

// School levels as owners write them: "Std 4-6", "Year 1 to 6", "darjah 5", "Form 4 and 5", "F1-F3", "tingkatan 4", "五年级".
// Each becomes one token per level ("#std5", "#form2"), so "Std 4-6" holds Std 5 and the bare numbers are not sizes. Not before a
// count ("Bilik Standard 2 orang" is a room for two), and "standard" stays a word too ("standard room price?").
const STD_WORD = '(?:std|standard|darjah|tahun|year|yr)';
const FORM_WORD = '(?:form|tingkatan|ting|f)';
const NOT_LEVEL = '(?!\\s?(?:orang|org|pax|persons?|people|adults?|dewasa|bilik|rooms?|katil|beds?)\\b)';
const levelRange = (word) => new RegExp(`\\b(${word})\\s?\\.?\\s?([1-6])\\b(?:\\s?(?:-|–|—|to|hingga|sampai|ke|&|and|dan|/)\\s?(?:${word}\\s?\\.?\\s?)?([1-6])\\b)?${NOT_LEVEL}`, 'g');
const LEVELS = [['std', levelRange(STD_WORD)], ['form', levelRange(FORM_WORD)]];
const HAN_GRADE = /([一二三四五六])年级/g;
const HAN_DIGIT = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };

// An amount ("RM15", "RM 80 - RM 150", "$8", "5 ringgit", "20sen") is a price: its number is never a size or a model to match, so
// "tayar 15" does not meet "Tampal tayar RM15".
const AMOUNT_NUM = /(^|[^\p{L}])(rm|\$)\s?\d+(?:[.,]\d+)?(?:\s?(?:-|–|—|to|hingga|sampai)\s?(?:rm|\$)?\s?\d+(?:[.,]\d+)?)?|\b\d+(?:[.,]\d+)?\s?(ringgit|sen)\b/gu;

/** Words, numbers and pairs of Chinese characters, with phrases swapped for their tokens. A size written 8" reads as "8 inch". */
function tokens(lower) {
  const out = [];
  let text = lower.replace(AMOUNT_NUM, (m, pre, cur, unit) => (unit ? ` ${unit} ` : `${pre}${cur} `)).replace(/(\d)\s?["“”″]/g, '$1 inch ')
    .replace(COUNTED, (m, a, b, word) => {
      const [from, to] = [Number(a), Number(b ?? a)].sort((x, y) => x - y);
      if (to - from > 20) out.push(`#n${from}`, `#n${to}`);
      else for (let n = from; n <= to; n++) out.push(`#n${n}`);
      return ` ${word} `;
    })
    .replace(HAN_GRADE, (m, d) => { out.push(`#std${HAN_DIGIT[d]}`); return ' '; });
  for (const [kind, re] of LEVELS) {
    text = text.replace(re, (m, word, a, b) => {
      const [from, to] = [Number(a), Number(b ?? a)].sort((x, y) => x - y);
      for (let n = from; n <= to; n++) out.push(`#${kind}${n}`);
      return word === 'standard' ? ' standard ' : ' ';
    });
  }
  const spaced = text.replace(/(\p{Script=Han}+)/gu, ' $1 ');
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

// An ALL-CAPS label over a priced line ("YURAN BULANAN", "MINUMAN") heads the lines under it, but a caps statement
// ("TUTUP HARI AHAD", "NO PORK NO LARD", "HALAL", "WALK IN WELCOME") is something the owner says, so it stays a line that can be quoted.
const CAPS_STATEMENT = /\b(no|not|non|tak|tidak|tiada|bukan|only|sahaja|closed|tutup|free|percuma|halal|muslim)\b/i;
const CAPS_FACT_KEYS = ['hours', 'where', 'holiday', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6'];
function capsLabel(raw, p) {
  const t = raw[p].trim();
  if (!p || raw[p - 1].trim() || !raw[p + 1]?.trim() || t.length > 30 || !MONEY.test(raw[p + 1])) return false;
  if (!/\p{Lu}/u.test(t) || /[\p{Ll}\d\p{Script=Han}]/u.test(t) || CAPS_STATEMENT.test(t)) return false;
  const keys = keysOf(tokens(norm(t)));
  return !CAPS_FACT_KEYS.some((k) => keys.has(k));
}

// A price table's column header: "Harga (Sedan / MPV / SUV)" over a row with one amount per column. A tagline over a menu line
// ("Kopi / Teh / Milo / Roti Bakar" over "Kopi RM2, Teh RM2") is not one: the row has fewer amounts, or names the columns itself.
const AMOUNTS = /(^|[^a-z])(rm|\$)\s?\d/gi;
const amounts = (s) => (s.match(AMOUNTS) ?? []).length;
function columnHeader(raw, p) {
  const t = raw[p].trim();
  const columns = t.split(/[/|]/);
  if (/\d/.test(t) || columns.length < 3 || !raw[p + 1]?.trim() || amounts(raw[p + 1]) !== columns.length) return false;
  const row = keysOf(tokens(norm(raw[p + 1])));
  return !columns.some((c) => [...keysOf(tokens(norm(c)))].some((k) => !INTENTS.has(k) && row.has(k)));
}

/** One entry per non-empty line, with the heading it sits under. */
export function splitLines(text) {
  const raw = String(text ?? '').split(/\r?\n/);
  const columns = raw.map((l, p) => Boolean(l.trim()) && !LIST.test(l) && l.trim().length <= 40 && columnHeader(raw, p));
  const isHead = raw.map((l, p) => {
    const t = l.trim();
    if (!t || LIST.test(l) || t.length > 40) return false;
    return t.endsWith(':') || (!/\d/.test(t) && Boolean(raw[p + 1]?.trim()) && LIST.test(raw[p + 1])) || capsLabel(raw, p) || columns[p];
  });
  const heading = raw.map(() => null);
  raw.forEach((l, p) => {
    if (!isHead[p]) return;
    const name = l.trim().replace(/:$/, '').trim();
    const listMode = LIST.test(raw[p + 1] ?? '');
    // A column header heads its rows until a row with fewer than two amounts ("Ceramic coating from RM800").
    const goes = (q) => raw[q].trim() && !isHead[q] && (!listMode || LIST.test(raw[q])) && (!columns[p] || amounts(raw[q]) >= 2);
    for (let q = p + 1; q < raw.length && goes(q); q++) heading[q] = name;
  });
  return raw.flatMap((l, p) => (l.trim() ? [{ text: l.trim(), heading: heading[p], isHeading: isHead[p], ...(columns[p] ? { columns: true } : {}) }] : []));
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

/** "Remove gel 20": a bare number ending a line, with words before it, is a price unless a label or an address comes first. */
function trailingAmount(text, address) {
  const t = text.trimEnd();
  const tail = t.slice(-60);
  const m = /(^|\s)(\d{1,4}(?:\.\d{1,2})?)$/.exec(tail);
  if (!m || address || YEAR.test(m[2]) || LABEL.test(tail.slice(0, m.index + m[1].length).trimEnd())) return false;
  return /\p{L}/u.test(t.slice(0, t.length - m[2].length));
}

// The last text read: asking again about the same text does not read it again.
let memo = { text: null, lines: [] };
function analyse(text) {
  if (memo.text === text) return memo.lines;
  let head = null;
  const lines = splitLines(text).map((l, i) => {
    if (l.isHeading) head = i;
    const lower = norm(l.text);
    const toks = tokens(lower);
    const own = keysOf(toks);
    for (const d of rangeDays(lower)) own.add(d);
    const inherited = new Set([...(l.heading ? keysOf(tokens(norm(l.heading))) : [])].filter((k) => !own.has(k)));
    // "Open 9 - 6": the range is the hours, not a price.
    const plain = own.has('hours') || DAY_KEYS.some((k) => own.has(k)) ? l.text.replace(HOUR_RANGE, ' ') : l.text;
    const address = ADDRESS.test(lower);
    const money = MONEY.test(plain) || trailingAmount(plain, address);
    const free = !money && FREE.test(plain.replace(NOT_FREE, ' '));
    const cut = free ? WITH_EVERY.exec(lower) : null;
    const given = cut ? keysOf(tokens(lower.slice(0, cut.index))) : null;
    return {
      ...l, own, inherited, address, headAt: l.heading ? head : null, headMany: Boolean(l.heading && MANY.test(l.heading)),
      // Says where the business is ("Address:", "Location:"), not only "nearby areas".
      place: own.has('where') && keysOf(toks.filter((t) => !NEAR.has(t))).has('where'),
      amount: money || free, free,
      perks: cut ? new Set([...keysOf(tokens(lower.slice(cut.index + cut[0].length)))].filter((k) => !given.has(k))) : new Set(),
      time: TIME.test(lower) || plain !== l.text || TIME_KEYS.some((k) => own.has(k)) || (ALL_DAY.test(lower) && (OPEN_WORD.test(lower) || EVERY_DAY.test(lower) || !NOT_OPEN.test(lower))),
    };
  });
  memo = { text, lines };
  return lines;
}

/** "Is it safe" within four words of a health word; "selamat pagi" and the like are greetings. */
function unsafe(flat) {
  const w = flat.trim().split(' ');
  return w.some((t, i) => SAFE_WORD.test(t) && !(t === 'selamat' && SELAMAT_GREETING.test(w[i + 1] ?? ''))
    && w.slice(Math.max(0, i - 4), i + 5).some((u) => HEALTH_WORD.test(u)));
}

/** "My BP 160/100", "blood pressure check result 160": a reading in the question, not a price ("BP check RM5"). */
function bpReading(q, flat) {
  return BP_WORD.test(flat) && [...q.replace(AMOUNT_NUM, ' ').matchAll(/\d+/g)].some((m) => Number(m[0]) >= 60 && Number(m[0]) < 300);
}

const reply = (kind, text, lines = []) => ({ kind, text, lines });

export function answer(text, question) {
  const q = norm(question);
  const flat = ` ${q.replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  if (!tokens(q).some((t) => !STOP.has(t) && !GREETINGS.has(t))) return reply('prompt', PROMPT);
  const toks = tokens(q.replace(QUESTION_FILLER, ' ')).filter((t) => !(t === 'jam' && TRAFFIC.test(flat)));
  const lines = analyse(clip(text).text);
  if (!lines.length) return reply('empty', EMPTY);
  if (MEDICAL_LEGAL.some((r) => r.test(flat)) || (DIAGNOSE.test(flat) && !MACHINE.test(flat)) || unsafe(flat) || bpReading(q, flat)) return reply('handover', HANDOVER);
  const refund = REFUND.some((r) => r.test(flat)) || (CLAIM.test(flat) && DAMAGE.test(flat));

  const asked = keysOf(toks);
  if (asked.has('jam')) {
    // "Jam" is the hour ("jam berapa buka?", "jam berapa?") unless the question asks a price, has no other hours word and the
    // text prices a jam ("how much is jam?").
    const food = asked.has('price') && !/ jam (berapa|brp) /.test(flat) && !keysOf(toks.filter((t) => t !== 'jam')).has('hours')
      && lines.some((l) => l.own.has('jam') && l.amount);
    asked.delete(food ? 'hours' : 'jam');
  }
  const hoursWord = asked.has('hours');
  const price = asked.has('price') && !hoursWord && !COUNT_Q.test(flat);
  const duration = DURATION_Q.test(flat);
  const hours = hoursWord || TIME_KEYS.some((k) => asked.has(k));
  const where = asked.has('where');
  const dfs = new Map();
  const df = (k) => {
    if (!dfs.has(k)) dfs.set(k, lines.filter((l) => l.own.has(k) || l.inherited.has(k)).length);
    return dfs.get(k);
  };
  // Chinese pairs that no line holds are question words ("多少", "少钱"), not things asked about.
  // Not things asked about: Chinese pairs no line holds ("多少", "少钱"), "long" in "how long", the shop itself on a where or hours
  // question ("where is the salon?") and a clock number on an hours question ("jumaat pukul 1 buka?" is not about "1 bulan").
  const qty = [...flat.matchAll(QTY)];
  const qtyNums = new Set([...qty.map((m) => m[1]), ...[...q.matchAll(CLOCK_KM)].flatMap((m) => [m[1], m[2]]).filter(Boolean)]);
  const qtyWords = keysOf(tokens(qty.map((m) => m[2]).join(' ')));
  const kept = [...asked].filter((k) => !INTENTS.has(k) && !(/\p{Script=Han}/u.test(k) && !df(k)) && !(duration && (k === 'long' || k === 'lama'))
    && !qtyNums.has(k) && !(qtyWords.has(k) && !df(k)) && !(COUNT_TOKEN.test(k) && !df(k))
    && !((where || hours) && PLACE_NOUNS.has(k)) && !(hours && /^\d{1,2}([.:]\d{2})?$/.test(k)));
  // A price question that names only a count ("how much for 2 pcs", "2 helai berapa?") is a plain price question: it must not
  // pick the postage line for "(1-3 helai)". ("20 orang boleh?" still looks for lines about people.)
  const items = price && kept.every((k) => COUNT_TOKEN.test(k) || qtyWords.has(k)) ? [] : kept;
  const weight = new Map(items.map((k) => [k, Math.log(1 + lines.length / Math.max(df(k), 1))]));
  const total = items.reduce((s, k) => s + weight.get(k), 0);

  // A line's partner is quoted with it: the answer under a question line, a price alone on the next line (or the dish above
  // a price alone), or the priced heading a list item sits under.
  const partner = lines.map((l, i) => {
    const next = lines[i + 1];
    const prev = lines[i - 1];
    if (next && QUESTION.test(l.text) && !QUESTION.test(next.text)) return { at: i + 1, after: true, answers: true };
    if (!l.amount && next && AMOUNT_ONLY.test(next.text)) return { at: i + 1, after: true };
    if (prev && AMOUNT_ONLY.test(l.text) && !prev.amount && !prev.isHeading) return { at: i - 1, after: false };
    if (!l.amount && l.headAt !== null && lines[l.headAt].amount) return { at: l.headAt, after: false };
    // A row of a price table is read with its column header ("Harga (Sedan / MPV / SUV)").
    if (l.headAt !== null && lines[l.headAt].columns && amounts(l.text) >= 2) return { at: l.headAt, after: false };
    return null;
  });
  // A free line prices what it gives free: "Free gift card with every cheesecake" gives no price for the cheesecake.
  const pays = (l) => !l.free || !items.some((k) => l.perks.has(k)) || items.some((k) => l.own.has(k) && !l.perks.has(k));
  const priced = (i) => (lines[i].amount && pays(lines[i])) || Boolean(partner[i] && lines[partner[i].at].amount);

  let found = lines.map((l, i) => {
    const holds = (k) => l.own.has(k) || l.inherited.has(k);
    // A heading's words count half for the lines under it ("Drinks:" should not outrank a line naming the drink), but in full on a
    // price question: under "Harga semalam:" the nightly rates answer "berapa semalam?", not "Extra tilam RM20 semalam". A heading
    // naming two things ("Kek & Tart:") still counts half, so "tart berapa?" gets the tart line, not the kek line above it.
    const half = price && !l.headMany ? 1 : 2;
    const matched = items.reduce((s, k) => s + (l.own.has(k) ? weight.get(k) : l.inherited.has(k) ? weight.get(k) / half : 0), 0);
    const has = items.reduce((s, k) => s + (holds(k) ? weight.get(k) : 0), 0);
    // A line that says "Address:" beats one that only mentions a street; a "1.5 hours each" line is not opening hours, and on an
    // hours question a rate line ("Isnin-Jumaat lepas 6ptg: RM25") counts less than the opening hours.
    const placed = where && (l.address || l.own.has('where'));
    const timed = hours && !price && l.time;
    // A line with an amount comes before a free one ("Delivery luar Kajang RM10", then "Free delivery dalam Kajang").
    const bonus = (price && priced(i) ? (l.free ? 1.4 : 1.5) : 0) + (hours && l.time ? (l.amount ? 0.5 : 1) : 0) + (placed ? 1.5 + (l.place ? 1 : 0) : 0);
    // On a "how long" question a line giving a time span qualifies with any asked word ("warranty berapa lama?"), but a warranty
    // span answers only a question about the warranty: "tukar tayar berapa lama?" is not "Waranti tayar 1 tahun".
    const span = duration && SPAN.test(l.text) && (!l.own.has('warranty') || items.includes('warranty')) ? 1.5 : 0;
    // Where and hours questions also reach the address and hours lines when they name something the lines leave out.
    const ok = !l.isHeading && (items.length ? matched / total >= 0.5 || (span > 0 && matched > 0) || placed || timed : bonus + span > 0);
    return { i, l, ok, matched, has, span, score: matched + bonus + span };
  }).filter((c) => c.ok).sort((a, b) => b.score - a.score || a.i - b.i);
  // "How long for interior detailing?" is answered by the line that says how long (or a FAQ answer that does), not by the
  // detailing price; with no such line it is not answered at all.
  if (duration) {
    const says = (c) => c.span || Boolean(partner[c.i]?.answers && SPAN.test(lines[partner[c.i].at].text));
    found = found.filter(says);
  }

  const finish = (kind, body, cited) => (refund ? reply('handover', `${body}\n${ALSO_HANDOVER}`, cited) : reply(kind, body, cited));
  const none = () => (refund ? reply('handover', HANDOVER) : reply('notfound', NOT_FOUND));
  // A size, model or amount the text never names ("3kg", "s23", "beli 4") means that kind has no price here: never another kind's.
  if (price && items.some((k) => SIZE.test(k) && !df(k))) return none();
  // And whatever is asked, a size in the question must be on the line quoted: "cake 6 inch how many pax?" is not the 4 inch bento.
  const ages = new Set([...flat.matchAll(AGE_SPAN)].map((m) => m[1]));
  // So must the unit of a count the text uses: "cake for 12 people?" is answered by a line about people, not by the shop's name.
  const sizes = items.filter((k) => (SIZE.test(k) && !ages.has(k)) || qtyWords.has(k));
  if (sizes.length) found = found.filter((c) => sizes.every((k) => c.l.own.has(k) || c.l.inherited.has(k)));
  const held = items.filter((k) => df(k)).reduce((s, k) => s + weight.get(k), 0);
  const covers = (c) => c.has >= 0.75 * held;
  if (!price && items.length && found.length && found.some((c) => c.score >= 0.8 * found[0].score && priced(c.i))) {
    // Not asked as a price, but a quoted line would still show its amount. If an asked word the lines found leave out sits on
    // a line about prices ("SUVs and MPVs a little more", "Kopi Ais RM 4.20"), that amount may be for another kind:
    // "minor service for SUV?" must not get the sedan price. A word held only on an unpriced line ("Subjects: Maths") does not
    // change the price.
    const holds = (l, k) => l.own.has(k) || l.inherited.has(k);
    const sum = (ks) => ks.reduce((s, k) => s + weight.get(k), 0);
    const missing = items.filter((k) => df(k) && !found.some((c) => holds(c.l, k)));
    const tied = missing.filter((k) => lines.some((l, i) => holds(l, k) && (priced(i) || holds(l, 'price'))));
    const together = held - sum(missing);
    if (tied.length && together < 0.75 * (together + sum(tied))) return none();
  }
  if (price && items.length && found.length) {
    // A price comes only from a line that holds the asked words the text holds ("dry clothes" finds "Dry 15 min RM 2"; "iced
    // coffee" takes neither "Kopi O" nor "Iced lemon tea"), and never from a line that matches worse than one without a price.
    const best = Math.max(...found.map((c) => c.matched));
    const withPrice = found.filter((c) => covers(c) && c.matched >= best - 1e-9 && priced(c.i));
    if (!withPrice.length) {
      const top = found.filter(covers).sort((a, b) => b.matched - a.matched || a.i - b.i)[0];
      if (!top) return none();
      if (!partner[top.i]?.answers) return finish('answer', noPrice(top.l.text), [top.i]);
      found = [top];
    } else found = withPrice;
  }
  if (!found.length) return none();
  // "What are your opening hours?" may need a line per day; anything else quotes at most three lines (and their partners).
  const most = hours && !items.length ? 7 : 3;
  const cited = [];
  for (const c of found.filter((f) => f.score >= 0.8 * found[0].score).slice(0, most)) {
    const p = partner[c.i];
    for (const i of p ? (p.after ? [c.i, p.at] : [p.at, c.i]) : [c.i]) if (!cited.includes(i)) cited.push(i);
  }
  const shown = cited.slice(0, 7);
  return finish('answer', [FROM, ...shown.map((i) => `“${lines[i].text}”`)].join('\n'), shown);
}
