// What the character page offers, as plain data (no DOM, no three.js). The model file must match it:
// scripts/lib/character-glb.test.mjs checks every clip, bone and part named here against abang-tapi.glb.

// clips inside the model file; `idle` plays whenever no move is asked for
export const CLIPS = ['idle', 'wave', 'dance', 'bow'];

// the move buttons, in page order; a move that doesn't loop plays once and goes back to idle
export const MOVES = [
  { id: 'wave', label: 'Wave', loop: false },
  { id: 'dance', label: 'Dance', loop: true },
  { id: 'bow', label: 'Bow', loop: false },
];

// parts that outfits switch on and off (everything else is always shown)
export const ACCESSORIES = ['apron', 'trim', 'songkok', 'orange.L', 'orange.R'];

// outfits: which parts show, and the apron and trim colours
export const OUTFITS = [
  { id: 'everyday', label: 'Everyday', show: ['apron'], apron: '#2f6b45', trim: null },
  { id: 'cny', label: 'Chinese New Year', show: ['apron', 'trim', 'orange.L', 'orange.R'], apron: '#b3202a', trim: '#e2b23c' },
  { id: 'raya', label: 'Hari Raya', show: ['apron', 'trim', 'songkok'], apron: '#1f6a4f', trim: '#e2b23c' },
];

// bones the page swings with springs, each chain listed from its root outward
export const SPRING_CHAINS = [
  ['ear.L'],
  ['ear.R'],
  ['string.L.1', 'string.L.2', 'string.L.3'],
  ['string.R.1', 'string.R.2', 'string.R.3'],
];

// how each kind of spring bone swings: `tip` is the last bone's length in metres (from build_tapir.py), the rest goes to
// springs.js. Ears are stiff and barely sag; the apron strings hang and swing.
const SPRINGS = {
  ear: { tip: 0.155, stiffness: 0.3, damping: 0.75, gravity: [0, -1.5, 0] },
  string: { tip: 0.0876, stiffness: 0.08, damping: 0.88, gravity: [0, -9.8, 0] },
};
export const springFor = (bone) => SPRINGS[/^(ear|string)\./.exec(bone ?? '')?.[1]] ?? null;

// What plays after a tap on a move button, or null for no change. Tapping the move that is playing lets a one-off
// finish (so quick taps don't restart it) and stops the dance.
export function nextMove(current, tapped) {
  const move = MOVES.find((m) => m.id === tapped);
  if (!move) return null;
  if (tapped !== current) return tapped;
  return move.loop ? 'idle' : null;
}

export const STICKER = { name: 'abang-tapi-sticker.png', size: 512 };

// What to log when the GPU can't build one of the look's shaders: the driver's own messages, trimmed, empty ones left
// out. three.js prints nothing itself once the page handles shader errors, so without this a failure leaves no clue.
export function shaderReport(gl, program, vertex, fragment) {
  const logs = [['program', gl.getProgramInfoLog(program)], ['vertex shader', gl.getShaderInfoLog(vertex)], ['fragment shader', gl.getShaderInfoLog(fragment)]];
  const said = logs.map(([what, log]) => [what, (log ?? '').trim()]).filter(([, log]) => log);
  return said.length ? said.map(([what, log]) => `${what}: ${log}`).join('\n') : 'no message from the driver';
}

// The cartoon eyes ride on the `lids` bone, which stands upright at eye height: scaling its y down to `closedScale`
// squashes both eyes shut for a blink.
export const EYES = { closedScale: 0.1 };

// fur shells per quality tier: extra see-through layers of the body and ears that make his outline fuzzy
export const FUR_SHELLS = { low: 3, mid: 6, high: 12 };

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// How long the fur is at a point of the body in its rest pose (y up, facing +z), 0..1: none within 1.1 eye radii of
// an eye (so strands never cover the eyes), short (0.35) under the front of the apron, full elsewhere; smooth between.
export function furLength(p, eyes, eyeRadius, apron) {
  let f = 1;
  for (const e of eyes) f = Math.min(f, smooth(1.1 * eyeRadius, 1.7 * eyeRadius, Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2])));
  const inside = (k) => smooth(apron.min[k] - 0.02, apron.min[k] + 0.02, p[k]) * (1 - smooth(apron.max[k] - 0.02, apron.max[k] + 0.02, p[k]));
  return Math.min(f, 1 - 0.65 * inside(0) * inside(1) * smooth(-0.05, 0.05, p[2]));
}

// The two camera views: all of him (the default, as before) and Close up on his head and chest. `up` and `side` are the
// half height and half width to fit round the target; the distance adds 0.3 m of room.
const FOV = 30;
const VIEWS = { full: { target: [0, 0.8, 0], up: 0.95, side: 0.62 }, close: { target: [0, 1.05, 0.05], up: 0.5, side: 0.42 } };
export function framing(closeUp, aspect) {
  const v = closeUp ? VIEWS.close : VIEWS.full, t = Math.tan((FOV / 2) * (Math.PI / 180));
  return { target: [...v.target], distance: Math.max(v.up / t, v.side / (t * aspect)) + 0.3 };
}
