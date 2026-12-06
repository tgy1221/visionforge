// The customer's phone in the growth demo: one builder per screen type. Every node is made with
// createElement and textContent, so the visitor's café name is never read as HTML.
// drawChapter keeps one view per container. Inside a chapter it only adds what is new (chat bubbles
// are appended to the role="log", never redrawn); a new chapter replaces the whole screen.
// Nothing here runs at import time, so node tests can import chatStep and chatBubble.
import { countersAt, money, count } from './story.js';
import { videoToggle, showCut } from './media.js';

const AD = { poster: '../ads/media/preview.webp', video: '../ads/media/preview.mp4' };
const HERO = { poster: '../ads/media/preview.webp', video: '../ads/media/open-a.mp4' };
const PHOTOS = [
  { src: '../cafe/media/kaya-toast.webp', size: 720, alt: 'Kaya butter toast on a green-rimmed enamel plate, with a cup of kopi' },
  { src: '../shop/media/kaya.webp', size: 640, alt: 'Two jars of kaya beside a slice of toast spread with kaya' },
  { src: '../shop/media/teh-tarik.webp', size: 640, alt: 'A glass of frothy pulled tea next to a box of teh tarik sachets' },
];
const LANGS = [
  { id: 'en', label: 'EN', lang: 'en', name: 'English' },
  { id: 'bm', label: 'BM', lang: 'ms', name: 'Bahasa Melayu' },
  { id: 'zh', label: '中文', lang: 'zh', name: '中文' },
];
/** The feed chips' cuts: episode 1 of the café's ad in that language, with sound and captions. */
const cut = (l) => ({ src: `../ads/media/ep1-${l.id}.mp4`, poster: '../ads/media/ep1.webp', captions: `../ads/media/ep1-${l.id}.vtt`, srclang: l.lang, label: l.name });
// The story's fixed days (cafe.js): the status bar shows the day, so the week can be seen passing.
const DAY = { seen: 'Monday', found: 'Wednesday', visits: 'Wednesday', orders: 'Wednesday', back: 'Thursday', reviews: 'Saturday' };
const DAY_FROM_BEAT = { news: 'Friday' };

// ---------------------------------------------------------------- the chat script (pure)
const item = (trade, name) => trade.menu.find((m) => m.name === name);
const line = (m) => `${m.name} · ${money(m.price)}`;
const orderNo = (event) => /K-\d+/.exec(event ?? '')?.[0];
const lastOrder = (trade, c) => trade.chapters.slice(0, c).flatMap((ch) => ch.beats).map((b) => orderNo(b.event)).filter(Boolean).at(-1);

const SAYS = {
  ask: ({ trade }) => [
    { kind: 'day', text: 'Wednesday' },
    { from: 'customer', text: 'Hi, can I order ahead for pickup?' },
    { from: 'bot', text: 'Hi! Yes, you can. Here is the menu:' },
    { from: 'bot', kind: 'menu', text: 'Menu', lines: trade.menu.map(line) },
    { from: 'bot', text: 'What would you like?' },
  ],
  'pick-teh': ({ last }) => [{ from: 'bot', text: `${last.name}, ${money(last.price)}. Anything to drink?` }],
  'pick-done': ({ last }) => [{ from: 'bot', text: `${last.name}, ${money(last.price)}. Anything else?` }],
  'pick-time': ({ total }) => [{ from: 'bot', text: `That's ${money(total)}. Pickup tomorrow, Thursday, at 8:30am?` }],
  confirmed: ({ picked, total, no }) => [{
    from: 'bot', kind: 'order', text: `Confirmed: order ${no}`,
    lines: [...picked.map(line), `Total ${money(total)}, pay at the counter`, 'Pickup Thursday 8:30am'],
  }],
  collected: ({ trade, c }) => [
    { kind: 'day', text: 'Thursday' },
    { from: 'bot', text: `Good morning! Your order ${lastOrder(trade, c)} is ready at the counter.` },
    { kind: 'meta', text: 'Order collected 8:31am' },
    { from: 'bot', text: 'Thanks! That was your first order with us, so here is your first stamp. 9 more and your next drink is free.' },
    { from: 'bot', kind: 'stamps', text: 'Your stamps', have: 1, of: 10 },
  ],
  news: ({ trade }) => [
    { kind: 'day', text: 'Friday' },
    { from: 'bot', kind: 'news', note: 'you said yes to news', text: `Pandan chiffon is back this weekend, ${money(item(trade, 'Pandan chiffon').price)} a slice. Want one saved for you?` },
  ],
  saved: ({ trade, no }) => [
    { from: 'bot', text: `Saved: order ${no}, Pandan chiffon, ${money(item(trade, 'Pandan chiffon').price)}. Pickup Saturday 10am, pay at the counter.` },
  ],
};
const OTHERS = { 'pick-done': ['Add something else'], 'pick-time': ['Another time'], 'save-one': ['No, thanks'] };

/** What the chat adds on reaching beat b of chapter c, and the reply buttons it offers (`on` = the story's pick). */
export function chatStep(trade, c, b) {
  const beats = trade.chapters[c].beats;
  const beat = beats[b];
  const add = beats[b - 1]?.choice ? [{ from: 'customer', text: beats[b - 1].choice }] : [];
  const picked = beats.slice(0, b).map((x) => item(trade, x.choice)).filter(Boolean);
  const total = picked.reduce((s, m) => s + m.price, 0);
  add.push(...(SAYS[beat.id]?.({ trade, c, picked, total, last: picked.at(-1), no: orderNo(beat.event) }) ?? []));
  const labels = !beat.choice ? [] : item(trade, beat.choice) ? trade.menu.map((m) => m.name) : [beat.choice, ...(OTHERS[beat.id] ?? [])];
  return { add, choices: labels.map((label) => ({ label, on: label === beat.choice })) };
}

// ---------------------------------------------------------------- DOM helpers
function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  node.append(...kids.flat().filter((x) => x != null && x !== false));
  return node;
}

/** A screen's moving parts: name labels, the latest state and ctx (for click handlers), what was shown. */
function makeView(cls, chapter) {
  const names = [];
  const status = DAY[chapter.id] && el('div', { class: 'status', 'aria-hidden': 'true' },
    el('span'), el('span', { class: 'status-sys' }, el('i'), el('i'), el('i'), el('b')));
  const v = {
    root: el('div', { class: `scr scr-${cls}` }, status),
    videos: [], menuBox: null, state: null, ctx: null, shown: -1,
    name(tag = 'span', props = {}) { const n = el(tag, props); names.push(n); return n; },
    sync(state, ctx) {
      v.state = state;
      v.ctx = ctx;
      for (const n of names) if (n.textContent !== ctx.name) n.textContent = ctx.name;
      if (status) status.firstChild.textContent = dayAt(chapter, state.beat);
    },
  };
  return v;
}
const dayAt = (chapter, b) => chapter.beats.slice(0, b + 1).reduce((d, x) => DAY_FROM_BEAT[x.id] ?? d, DAY[chapter.id]);

function video({ poster, video: src }, label) {
  const v = el('video', { playsinline: true, muted: true, loop: true, preload: 'none', poster, 'aria-label': label });
  v.muted = true; // the attribute alone does not mute an element made by script
  v.append(el('source', { src, type: 'video/mp4' }));
  return v;
}
const photo = (p) => el('img', { src: p.src, width: p.size, height: p.size, alt: p.alt, loading: 'lazy', decoding: 'async' });
const aiTag = (text) => el('span', { class: 'ai-tag', text });
/**
 * A reply button: the story's pick is highlighted and moves the story on; the others only say so.
 * The second click of a double-click (event.detail 2 or more) is ignored: it would land on the next question's
 * button, drawn in the same spot, and skip it. A key press has detail 0 and always counts.
 */
export function pickButton(label, on, onPick, onOther, cls = 'pick') {
  const pick = (e) => { if (!(e?.detail > 1)) onPick(e); };
  return el('button', { type: 'button', class: cls, 'data-choice': on, 'aria-disabled': on ? null : 'true', onclick: on ? pick : onOther, text: label });
}
const closesAt = (trade, day) => trade.hours.find((h) => h.day === day)?.hours.split('–')[1]?.trim();

// ---------------------------------------------------------------- screens
function startScreen({ trade, chapter }) {
  const v = makeView('start', chapter);
  // With reduced motion there is no play mode: Step through is the only way in, and the highlighted one.
  const playBtn = el('button', { type: 'button', class: 'btn-play', onclick: () => v.ctx.onPlay(), text: 'Play the story' });
  const stepBtn = el('button', { type: 'button', class: 'btn-ghost', onclick: () => v.ctx.onChoice(), text: 'Step through' });
  // maxlength counts UTF-16 units, so it leaves room for 30 letters with vowel signs; story.js cleanName cuts at 30.
  const field = el('input', { id: 'cafe-name', type: 'text', maxlength: 120, autocomplete: 'off', spellcheck: 'false', placeholder: trade.name });
  const form = el('form', { class: 'name-form', onsubmit: (e) => {
    e.preventDefault();
    v.ctx.onName(field.value);
    field.blur();
  } },
  el('label', { for: 'cafe-name', text: "See it with your café's name" }),
  el('div', { class: 'name-row' }, field, el('button', { type: 'submit', class: 'btn-ghost', text: 'Use this name' })));
  // While typing only the title follows; the spoken caption catches up on submit or when the field is left.
  field.addEventListener('input', () => v.ctx.onName(field.value, { typing: true }));
  field.addEventListener('blur', () => { if (v.root.isConnected) v.ctx.onName(field.value); });
  v.root.append(
    el('div', { class: 'start-hero' },
      el('img', { src: AD.poster, width: 720, height: 1280, alt: '', decoding: 'async' }),
      aiTag('Picture: AI-generated'),
      el('div', { class: 'start-title' },
        el('p', { class: 'start-kicker', text: 'A made-up café · a made-up week' }),
        el('h3', {}, 'One week at ', v.name()))),
    el('div', { class: 'start-body' },
      el('p', { text: 'Follow one customer from your ad to her review, in seven short steps. Each step shows which of our packages does it.' }),
      el('div', { class: 'start-btns' }, playBtn, stepBtn),
      form,
      el('p', { class: 'small', text: `Stays on this page: not saved, not sent. The videos and photos still show ${trade.name}.` })));
  v.update = (state, ctx) => {
    v.sync(state, ctx);
    if (document.activeElement !== field) field.value = ctx.name === trade.name ? '' : ctx.name;
    playBtn.hidden = !ctx.canPlay;
    playBtn.toggleAttribute('data-choice', Boolean(ctx.canPlay));
    stepBtn.toggleAttribute('data-choice', !ctx.canPlay);
  };
  return v;
}

function langSwitch(label, cls, onPick) {
  const buttons = LANGS.map((l) => el('button', { type: 'button', lang: l.lang, 'data-lang': l.id, onclick: () => onPick(l.id), text: l.label }));
  return { box: el('div', { class: cls, role: 'group', 'aria-label': label }, buttons), buttons };
}
const pressLang = (buttons, lang) => { for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); };

function feedScreen({ trade, chapter }) {
  const v = makeView('feed', chapter);
  const ad = video(AD, `${trade.name}'s ad: a tapir barista pulls kopi at the counter (AI-generated, no sound)`);
  const toggle = videoToggle(ad);
  // A chip swaps the silent preview for that language's cut (sound, captions, controls); ui.js pauses play mode.
  let picked = false;
  let shown = null;
  const langs = langSwitch('Ad language', 'chips', (l) => {
    picked = true;
    v.ctx.onLang(l);
  });
  v.videos = [ad];
  v.root.append(
    el('div', { class: 'feed-top' }, el('span', { class: 'avatar', 'aria-hidden': 'true', text: '' }),
      el('div', {}, v.name('p', { class: 'feed-name' }), el('p', { class: 'feed-sub', text: 'Sponsored · short video' }))),
    el('div', { class: 'feed-media' }, ad, aiTag('AI-generated ad'), toggle),
    el('div', { class: 'feed-foot' },
      el('p', { class: 'feed-caption' }, v.name('b'), '. Pulled fresh, every morning. Come say hi.'),
      el('div', { class: 'chips-row' }, el('span', { text: 'Watch in' }), langs.box),
      el('p', { class: 'mock-note', text: 'A plain mock-up of a short-video feed, not the real app.' })));
  v.update = (state, ctx) => {
    v.sync(state, ctx);
    v.root.querySelector('.avatar').textContent = [...ctx.name][0];
    pressLang(langs.buttons, picked ? ctx.lang : null); // the silent preview is in no language
    if (!picked || shown === ctx.lang) return;
    shown = ctx.lang;
    const l = LANGS.find((x) => x.id === ctx.lang) ?? LANGS[0];
    showCut(ad, cut(l));
    ad.setAttribute('aria-label', `${trade.name}'s ad in ${l.name}, with sound and captions (AI-generated)`);
    toggle.hidden = true; // the cut has the browser's own controls
  };
  return v;
}

function listingCard(v, trade, day, { photos = true, actions = null } = {}) {
  return el('article', { class: 'listing' },
    v.name('h3'),
    el('p', { class: 'rating' }, el('b', { text: '4.8' }), el('span', { class: 'stars', 'aria-hidden': 'true', text: '★★★★★' }),
      el('span', { class: 'sr-only', text: 'out of 5 stars' })),
    el('p', { class: 'kind', text: 'Café · Taman Contoh' }),
    el('p', { class: 'open' }, el('b', { text: 'Open now' }), ` · closes ${closesAt(trade, day)}`),
    photos && el('div', { class: 'photos' }, PHOTOS.map((p) => photo(p))),
    photos && el('p', { class: 'credit', text: 'Photos: AI-generated' }),
    actions);
}

function listingScreen({ trade, chapter }) {
  const v = makeView('listing', chapter);
  const hint = el('p', { class: 'hint', 'aria-live': 'polite' });
  const say = (text) => () => { hint.textContent = text; };
  const directions = el('button', { type: 'button', class: 'act', onclick: say('Directions would open the map. In this story she taps Website.'), text: 'Directions' });
  // One tap opens her site: the beat of her tap (which play mode shows, with the hint below) is passed on the way.
  const website = el('button', { type: 'button', class: 'act act-main', text: 'Website', onclick: () => {
    if (v.state.beat === 0) v.ctx.onChoice();
    v.ctx.onChoice();
  } });
  v.root.append(el('div', { class: 'scroll' },
    el('p', { class: 'search' }, el('span', { class: 'sr-only', text: 'Search: ' }), 'kopi near me'),
    el('p', { class: 'results', text: 'Near you' }),
    listingCard(v, trade, 'Wednesday', { actions: el('div', { class: 'actions' }, directions, website) }),
    hint,
    el('p', { class: 'mock-note', text: 'A plain mock-up of your Google Business Profile, not the real app.' })));
  v.update = (state, ctx) => {
    v.sync(state, ctx);
    const tapped = state.beat > 0;
    website.toggleAttribute('data-choice', !tapped);
    if (tapped) hint.textContent = `Opening ${ctx.name}'s site…`;
  };
  return v;
}

function siteScreen({ trade, chapter }) {
  const v = makeView('site', chapter);
  const langs = langSwitch('Site language', 'site-langs', (l) => {
    if (l === v.ctx.lang) return;
    const first = v.state.beat === 0;
    v.ctx.onLang(l);
    if (first) v.ctx.onChoice(); // trying the switch is her step in this chapter
  });
  const headline = el('h3');
  // Each row: the dish name and price, inside a whole-row button while the 3D menu can show the dish.
  const rows = trade.menu.map((m) => {
    const name = el('span', { class: 'dish' });
    const price = el('span', { class: 'price', text: money(m.price) });
    const pick = el('button', { type: 'button', class: 'dish-pick', onclick: () => v.ctx.onDish(m.id) });
    return { id: m.id, li: el('li', { 'data-dish': m.id }, name, price), name, price, pick };
  });
  const hero = video(HERO, 'Kopi poured in slow motion (AI-generated)');
  v.videos = [hero];
  // Empty until ui.js puts the 3D menu in (media.js loadMenu3d); the kaya photo stands in when 3D can't run.
  v.menuBox = el('div', { class: 'menu3d' });
  v.root.append(
    el('header', { class: 'site-top' }, v.name('p', { class: 'site-brand' }), langs.box),
    el('div', { class: 'scroll site-body' },
      el('div', { class: 'hero' }, hero, aiTag('AI-generated video'), videoToggle(hero), el('div', { class: 'hero-text' }, headline)),
      el('p', { class: 'open-line', text: `Open today ${trade.hours.find((h) => h.day === 'Wednesday').hours}` }),
      el('h4', { text: 'Menu' }),
      v.menuBox,
      el('figure', { class: 'menu-photo' }, photo(PHOTOS[0]), el('figcaption', { text: 'Kaya butter toast · AI-generated photo' })),
      el('ul', { class: 'menu-list' }, rows.map((r) => r.li)),
      el('p', { class: 'site-foot', text: 'Questions: hello@example.com' })));
  v.update = (state, ctx) => {
    v.sync(state, ctx);
    const l = LANGS.find((x) => x.id === ctx.lang) ?? LANGS[0];
    pressLang(langs.buttons, l.id);
    const next = langs.buttons.find((b) => b.dataset.lang !== l.id);
    for (const b of langs.buttons) b.toggleAttribute('data-choice', state.beat === 0 && b === next);
    headline.textContent = trade.site.headline[l.id];
    headline.lang = l.lang;
    // While the 3D menu can show them (ctx.onDish), the rows are buttons and the shown dish is pressed.
    const on3d = Boolean(ctx.onDish);
    for (const r of rows) {
      if (on3d && r.pick.parentNode !== r.li) {
        r.pick.append(r.name, r.price);
        r.li.replaceChildren(r.pick);
      } else if (!on3d && r.pick.parentNode === r.li) {
        r.li.replaceChildren(r.name, r.price);
      }
      r.name.textContent = trade.site.menuNames[r.id][l.id];
      r.name.lang = l.lang;
      r.pick.setAttribute('aria-pressed', String(r.id === ctx.dish));
      r.li.toggleAttribute('data-on', on3d && r.id === ctx.dish);
    }
  };
  return v;
}

// The stamp card's bubble is not the stamp grid inside it (sharing .stamps made the whole bubble a 5-column grid).
const KIND_CLASS = { stamps: 'stamp-card' };
/** One chat line: a day or meta note, or a message bubble (its kind adds a class; what is inside has its own). */
export function chatBubble(m, who) {
  if (m.kind === 'day') return el('p', { class: 'day', text: m.text });
  if (m.kind === 'meta') return el('p', { class: 'meta', text: m.text });
  return el('div', { class: `msg ${m.from} ${KIND_CLASS[m.kind] ?? m.kind ?? ''}` },
    el('span', { class: 'sr-only', text: m.from === 'customer' ? 'Her: ' : `${who}: ` }),
    m.kind === 'news' && el('span', { class: 'msg-tag', text: `News · ${m.note}` }),
    el('span', { class: m.kind === 'order' || m.kind === 'menu' ? 'msg-head' : null, text: m.text }),
    m.lines && el('ul', {}, m.lines.map((x) => el('li', { text: x }))),
    m.kind === 'stamps' && el('div', { class: 'stamps', role: 'img', 'aria-label': `${m.have} of ${m.of} stamps` },
      Array.from({ length: m.of }, (_, i) => el('i', { class: i < m.have ? 'on' : null }))),
    m.kind === 'stamps' && el('span', { class: 'stamps-count', text: `${m.have} of ${m.of}` }));
}

function chatScreen({ trade, chapter, index }) {
  const v = makeView('chat', chapter);
  const log = el('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Chat with the café' });
  const picks = el('div', { class: 'chat-picks', role: 'group', 'aria-label': 'Her replies' });
  const hint = el('p', { class: 'hint', 'aria-live': 'polite' });
  let picksAt = -1;
  v.root.append(
    el('div', { class: 'chat-top' }, el('span', { class: 'avatar', 'aria-hidden': 'true' }),
      el('div', {}, v.name('p', { class: 'chat-name' }), el('p', { class: 'chat-sub', text: 'Order assistant · scripted demo' }))),
    log, el('div', { class: 'chat-bottom' }, picks, hint,
      el('p', { class: 'chat-foot', text: 'Runs on your WhatsApp Business line. Here: no real messages are sent.' })));
  v.update = (state, ctx) => {
    v.sync(state, ctx);
    v.root.querySelector('.avatar').textContent = [...ctx.name][0];
    for (let b = v.shown + 1; b <= state.beat; b++) {
      for (const m of chatStep(trade, index, b).add) {
        const node = chatBubble(m, ctx.name);
        node.classList.add('new');
        log.append(node);
      }
    }
    if (state.beat > v.shown) log.scrollTop = log.scrollHeight;
    v.shown = Math.max(v.shown, state.beat);
    if (picksAt === state.beat) return;
    picksAt = state.beat;
    hint.textContent = '';
    const { choices } = chatStep(trade, index, state.beat);
    const story = choices.find((x) => x.on)?.label;
    picks.replaceChildren(...choices.map((x) => pickButton(x.label, x.on, () => v.ctx.onChoice(),
      () => { hint.textContent = `In this story she taps “${story}”.`; })));
  };
  return v;
}

function reviewScreen({ trade, chapter }) {
  const v = makeView('review', chapter);
  const hint = el('p', { class: 'hint', 'aria-live': 'polite' });
  const posted = () => v.shown >= 1;
  const stars = [1, 2, 3, 4, 5].map((n) => pickButton('★', n === 5, () => { if (!posted()) v.ctx.onChoice(); },
    () => { if (!posted()) hint.textContent = 'In this story she gives 5 stars.'; }, 'star'));
  stars.forEach((s, i) => s.setAttribute('aria-label', `${i + 1} star${i ? 's' : ''}`));
  const list = el('ul', { class: 'reviews' },
    el('li', {}, el('p', { class: 'rev-who' }, el('span', { class: 'stars', 'aria-hidden': 'true', text: '★★★★★' }), ' Jie Contoh · last month'),
      el('p', { text: 'Proper Kopi O, and they remember how you take it.' })));
  const rate = el('section', { class: 'rate', 'aria-label': 'Rate and review' }, el('h4', { text: 'Rate and review' }),
    el('div', { class: 'star-row' }, stars), hint, list);
  v.root.append(el('div', { class: 'scroll' },
    el('div', { class: 'review-chat' },
      el('p', { class: 'day', text: 'Saturday, after pickup' }),
      el('div', { class: 'msg bot' },
        el('span', { text: 'Thanks for coming in today! If you have a minute, a review helps a small café a lot.' }),
        el('button', { type: 'button', class: 'linkish', onclick: () => stars[4].focus(), text: 'Leave a review on Google →' })),
      el('p', { class: 'meta', text: 'The same message goes to every customer after pickup.' })),
    listingCard(v, trade, 'Saturday', { photos: false }),
    rate,
    el('p', { class: 'mock-note', text: 'A plain mock-up of your Google Business Profile, not the real app.' })));
  v.update = (state, ctx) => {
    v.sync(state, ctx);
    if (state.beat < 1 || v.shown >= 1) return;
    v.shown = 1;
    stars.forEach((s) => { s.classList.add('lit'); s.removeAttribute('data-choice'); s.setAttribute('aria-disabled', 'true'); });
    hint.textContent = 'Posted. Thank you!';
    list.prepend(el('li', { class: 'new' },
      el('p', { class: 'rev-who' }, el('span', { class: 'stars', 'aria-hidden': 'true', text: '★★★★★' }), ' Aisyah Contoh · just now'),
      el('p', { text: 'Ordered ahead on the chat and it was ready when I walked in. Kaya toast, teh tarik and now the pandan chiffon: all good.' })));
  };
  return v;
}

function weekScreen({ trade, chapter, index }) {
  const v = makeView('week', chapter);
  const k = countersAt(trade, index, chapter.beats.length - 1);
  const funnel = [['seen', 'saw the ad'], ['visits', 'visited the site'], ['orders', 'ordered ahead'], ['cameBack', 'came back'], ['reviews', 'left a review']];
  const sources = [['fromAd', 'From the ad'], ['fromSearch', 'Search'], ['fromOther', 'Other']];
  const steps = trade.chapters.filter((ch) => ch.tag);
  const from = Math.min(...steps.flatMap((ch) => ch.tag.parts.map((p) => p.price)));
  v.root.append(el('div', { class: 'scroll' },
    el('p', { class: 'week-kicker', text: 'Your week · made-up numbers' }),
    el('h3', {}, 'One week at ', v.name()),
    el('section', { class: 'week-sec', 'aria-label': 'From seen to review' }, el('h4', { text: 'From seen to review' }),
      el('ol', { class: 'funnel' }, funnel.map(([key, label], i) => el('li', { style: `--i:${i}` },
        el('b', { text: count(k[key]) }), el('span', { text: label }),
        el('span', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: `width:${Math.max(2, (k[key] / k.seen) * 100).toFixed(1)}%` })))))),
    el('section', { class: 'week-sec', 'aria-label': 'Where visits came from' }, el('h4', { text: 'Where visits came from' }),
      el('div', { class: 'stack', 'aria-hidden': 'true' }, sources.map(([key]) => el('i', { style: `width:${k[key]}%` }))),
      el('ul', { class: 'legend' }, sources.map(([key, label]) => el('li', { text: `${label} ${k[key]}%` })))),
    el('section', { class: 'week-sec', 'aria-label': 'What did it' }, el('h4', { text: 'What did it' }),
      el('ol', { class: 'what' }, steps.map((ch) => el('li', {}, el('b', { text: ch.title }), el('span', { text: ch.tag.text.replace(/^This step: /, '') }))))),
    el('div', { class: 'offer' },
      el('p', { class: 'alone', text: `On their own: RM ${count(trade.kit.alone)} + the extras` }),
      el('p', { class: 'kit' }, el('b', { text: `Growth Kit RM ${count(trade.kit.price)}` }), el('span', { text: ' · introductory, first 3 clients' })),
      el('p', { class: 'from', text: `Start with one piece from RM ${count(from)}` }),
      el('a', { class: 'get', href: chapter.link.href, text: chapter.link.text }),
      el('button', { type: 'button', class: 'again', onclick: () => v.ctx.onRestart(), text: 'Watch again' }),
      el('p', { class: 'fine', text: 'Ad budget and WhatsApp message fees are paid by the business.' }))));
  v.update = (state, ctx) => v.sync(state, ctx);
  return v;
}

const SCREENS = { start: startScreen, feed: feedScreen, listing: listingScreen, site: siteScreen, chat: chatScreen, comeback: chatScreen, review: reviewScreen, week: weekScreen };
const views = new WeakMap();

/** Draws chapter `state.chapter` into `container`, or brings the screen already there up to `state.beat`. */
export function drawChapter(container, trade, state, ctx) {
  const was = views.get(container);
  let v = was?.v;
  if (!was || was.trade !== trade || was.chapter !== state.chapter || state.beat < was.beat) {
    const chapter = trade.chapters[state.chapter];
    v = SCREENS[chapter.screen]({ trade, chapter, index: state.chapter });
    // Recorded before the swap: a field blurred by its removal may draw again from inside replaceChildren.
    views.set(container, { trade, chapter: state.chapter, beat: state.beat, v });
    container.replaceChildren(v.root);
  }
  v.update(state, ctx);
  views.set(container, { trade, chapter: state.chapter, beat: state.beat, v });
  return { videos: v.videos, menuBox: v.menuBox };
}
