// Draws each flagged board as a small close-up picture in code (pure: returns SVG text, no DOM).
// One layout per board gives both the picture and the AOI box, so the box always sits on the flagged spot.

const MASK = '#1f6b3a', TRACE = '#2f8a50', TIN = '#a9adb3', SOLDER = '#eceef1', EDGE = '#0e3b20';
const SILK = '#f2f0eb', PASTE = '#8d9096', FIBRE = '#c8bfa8', AOI = '#ffb020';
const ZOOM = 1.75;
const BODIES = ['#1b1b1f', '#4a3426', '#2a3a52'];

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (v) => +v.toFixed(1);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${extra}/>`;
const oval = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${extra}/>`;
const glare = (x, y, rx, ry, core = 0.55, halo = 0.28) => oval(x, y, rx, ry, '#fff', `opacity="${halo}"`) + oval(x, y, rx * 0.55, ry * 0.5, '#fff', `opacity="${core}"`);
const speck = (x, y, r) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#bdb8ad" stroke="#6f6b63" stroke-width="0.8"/>`;

const WHAT = {
  bridge: (b) => `${b.glare ? 'a small blob of solder joins two leads, half hidden by glare' : 'a big blob of solder joins two leads'}`,
  missing: () => 'two bare pads with a little paste and no part on them',
  tombstone: (b) => (b.id === 'B21' ? 'the left end of the part is lifted off its pad, barely tipped up on its end, with a dark shadow wedge and a gap under it and bare paste on that pad' : 'the part stands up on its end on one pad'),
  dust: (b) => (b.id === 'B07' ? 'a loose fibre lies across two leads' : b.scene === 'leads' ? 'a speck of dust beside the leads' : 'a speck of dust near the part'),
  glare: (b) => `a soft white glare ${b.scene === 'leads' ? 'between two leads' : 'on a shiny joint'}`,
  shift: () => 'the part is shifted a little to one side but still sits on both pads',
  ink: () => 'a white ink smudge near a pad, away from the joints',
};

/** Plain-words description of what is drawn. */
export function describe(board) { return `Board ${board.id}: ${WHAT[board.kind](board)}`; }

// Chip scene (drawn flat, may turn 90 degrees): two pads at x 50-74 and 86-110, y 44-76.
function chip(b, rand, tint) {
  const o = [], PADS = [[50, 44], [86, 44]];
  const part = (dx, dy) => rect(58 + dx, 50 + dy, 44, 20, tint, `stroke="${EDGE}"`) +
    rect(56 + dx, 50 + dy, 7, 20, SOLDER, `stroke="${EDGE}" stroke-width="0.8"`) + rect(97 + dx, 50 + dy, 7, 20, SOLDER, `stroke="${EDGE}" stroke-width="0.8"`);
  const joints = rect(52, 48, 6, 24, SOLDER, 'opacity="0.9"') + rect(102, 48, 6, 24, SOLDER, 'opacity="0.9"');
  o.push(`<path d="M50 60H18M110 60H142" stroke="${TRACE}" stroke-width="6"/>`);
  o.push(rect(44, 38, 72, 44, 'none', `stroke="${SILK}" stroke-width="1.5" opacity="0.85"`));
  for (const [x, y] of PADS) o.push(rect(x, y, 24, 32, TIN, `stroke="${EDGE}" rx="2"`));
  let focus = [50, 44, 60, 32];
  const k = b.kind;
  if (k === 'missing') {
    for (const [x, y] of PADS) o.push(rect(x + 4, y + 7, 16, 18, PASTE, 'rx="4" stroke="#5b5e63"') + oval(x + 10, y + 13, 4, 3, '#c4c6ca'));
  } else if (k === 'tombstone') {
    if (b.id === 'B21') { // centred part, left end lifted: wedge shadow thick at the left, bare paste and a gap at the left pad, a normal joint at the right
      o.push(`<polygon points="56,70 102,70 102,71 56,86" fill="#000" opacity="0.65"/>`);
      o.push(rect(51, 49, 5, 22, PASTE, 'rx="2" stroke="#5b5e63"'), rect(102, 48, 6, 24, SOLDER, 'opacity="0.9"'));
      o.push(rect(58, 50, 44, 20, tint, `stroke="${EDGE}"`) + rect(56, 46, 11, 26, '#fff', `stroke="${EDGE}" stroke-width="0.8"`) + rect(97, 50, 7, 20, SOLDER, `stroke="${EDGE}" stroke-width="0.8"`));
      focus = [48, 42, 44, 46];
    } else { // standing on its end: a short square post with a long shadow thrown across the left pad
      o.push(rect(90, 51, 14, 18, SOLDER, 'opacity="0.9"'), rect(54, 51, 14, 18, PASTE, 'rx="4"'));
      o.push(`<path d="M96 46L58 56V84L96 74Z" fill="#000" opacity="0.65"/>`);
      o.push(rect(88, 46, 18, 28, tint, `stroke="${EDGE}"`), rect(91, 50, 12, 14, SOLDER, `stroke="${EDGE}" stroke-width="0.8"`));
    }
  } else if (k === 'shift') {
    const dx = (rand() < 0.5 ? -1 : 1) * 5, dy = (rand() < 0.5 ? -1 : 1) * 3;
    o.push(joints, part(dx, dy));
  } else {
    o.push(joints, part(0, 0));
    if (k === 'dust') { const x = 62 + rand() * 36, y = 30 + rand() * 6; o.push(speck(x, y, 4), speck(x + 7, y + 4, 2.8), speck(x - 6, y + 3, 2.4)); focus = [x - 14, y - 12, 28, 28]; }
    if (k === 'glare') { const x = 100 + rand() * 6, y = 54 + rand() * 6; o.push(glare(x, y, 13, 9)); focus = [x - 14, y - 12, 28, 24]; }
    if (k === 'ink') {
      const x = 40 + rand() * 6, y = 36 + rand() * 4;
      o.push(oval(x, y, 10, 6, SILK, 'transform="rotate(-20 ' + f(x) + ' ' + f(y) + ')"'), oval(x + 9, y + 4, 5, 3.5, SILK), `<circle cx="${f(x - 6)}" cy="${f(y + 6)}" r="2.4" fill="${SILK}"/>`);
      focus = [x - 14, y - 12, 28, 26];
    }
  }
  // close-up: zoom about the centre so the pads and part fill about two thirds of the frame
  const z = (v, c) => c + (v - c) * ZOOM;
  focus = [z(focus[0], 80), z(focus[1], 60), focus[2] * ZOOM, focus[3] * ZOOM];
  return { svg: `<g transform="translate(80 60) scale(${ZOOM}) translate(-80 -60)">${o.join('')}</g>`, focus, turns: rand() < 0.5 && b.id !== 'B21' }; // B21 stays flat so "left end" is true
}

// Leads scene: body edge at the top, five leads on pads. A pair (i, i+1) holds the flagged spot.
function leads(b, rand, tint) {
  const cx = (i) => 36 + i * 22, pair = Math.floor(rand() * 4), mx = (cx(pair) + cx(pair + 1)) / 2, my = 64;
  const o = [rect(14, 8, 132, 36, tint, `stroke="${EDGE}"`), `<path d="M20 40H140" stroke="${SILK}" stroke-width="1.5" opacity="0.7"/>`];
  for (let i = 0; i < 5; i++) o.push(rect(cx(i) - 6, 48, 12, 44, TIN, `stroke="${EDGE}" rx="2"`), rect(cx(i) - 4, 40, 8, 40, SOLDER, `stroke="${EDGE}" stroke-width="0.8" rx="2"`));
  let focus = [mx - 24, my - 18, 48, 36];
  const k = b.kind;
  if (k === 'bridge') o.push(oval(mx, my, b.glare ? 13 : 16, b.glare ? 3.5 : 7, b.glare ? '#b8bcc4' : '#f7f8fa', 'stroke="#6f737a" stroke-width="1"'));
  if (k === 'dust' && b.id === 'B07') o.push(`<path d="M${f(mx - 30)} ${my - 8}Q${f(mx)} ${my + 8} ${f(mx + 30)} ${my - 4}" fill="none" stroke="#6f6b63" stroke-width="4" stroke-linecap="round"/><path d="M${f(mx - 30)} ${my - 8}Q${f(mx)} ${my + 8} ${f(mx + 30)} ${my - 4}" fill="none" stroke="${FIBRE}" stroke-width="2.4" stroke-linecap="round"/>`);
  else if (k === 'dust') { const right = rand() < 0.5, d = right ? -1 : 1, x = right ? 146 - rand() * 2 : 14 + rand() * 2, y = 62 + rand() * 8; o.push(speck(x, y, 7), speck(x + d * 10, y + 8, 5), speck(x + d * 3, y - 9, 4)); focus = [Math.min(x - 14, 132), y - 14, 28, 28]; }
  if (k === 'glare') o.push(glare(mx, my - 2, 18, 9));
  if (b.glare) o.push(glare(mx + 6, my, 20, 9, 0.85, 0.4));
  return { svg: o.join(''), focus, turns: false };
}

function layout(b) {
  const rand = rng(b.seed), tint = BODIES[Math.floor(rand() * 3)];
  const jitter = f(rand() * 4);
  const scene = (b.scene === 'leads' ? leads : chip)(b, rand, tint);
  const traces = `<path d="M0 ${20 + jitter}H60M100 ${100 - jitter}H160" stroke="#175a2e" stroke-width="3"/>`;
  const svg = rect(0, 0, 160, 120, MASK) + traces + (scene.turns ? `<g transform="rotate(90 80 60)">${scene.svg}</g>` : scene.svg);
  let [x, y, w, h] = scene.focus.map(Math.round);
  if (scene.turns) [x, y, w, h] = [140 - (y + h), x - 20, h, w]; // the same box after the quarter turn
  w = Math.min(160, w); h = Math.min(120, h);
  return { svg, box: [Math.max(0, Math.min(x, 160 - w)), Math.max(0, Math.min(y, 120 - h)), w, h] };
}

/** The AOI's flagged area [x, y, w, h] in the 160 by 120 picture. */
export function aoiBox(board) { return layout(board).box; }

/** One board as an inline SVG string. `box: true` adds the dashed AOI box. */
export function boardSvg(board, { size = 96, box = false } = {}) {
  const { svg, box: [x, y, w, h] } = layout(board);
  const frame = box ? rect(x, y, w, h, 'none', `stroke="${AOI}" stroke-width="2.5" stroke-dasharray="6 4"`) : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${f(size * 0.75)}" viewBox="0 0 160 120" role="img" aria-label="${esc(describe(board))}">${svg}${frame}</svg>`;
}
