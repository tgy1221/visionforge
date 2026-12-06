// Where the boards of the 3D sorting scene are and where they are heading, as plain data. Pure (no three.js, no DOM,
// no clock of its own): every function takes the scene time in ms (scene3d.js moves that clock only on drawn frames)
// and updates plain objects; positions are { x, y, z }. scene3d.js draws what this says.
// - Intro: each board appears at the machine's opening at its delay, slides along the belt to its end, then arcs up
//   into its slot, INTRO_RIDE_MS in all. It ends when every board has landed, or at once on endIntro() or a change.
// - A threshold change moves only the boards whose tray changes. Each waits its stagger delay, then arcs from wherever
//   it is to its slot in MOVE_MS. Nothing queues: a newer target replaces a waiting one, and a board in flight keeps
//   flying until its delay is up, then turns from where it is. A board that turns mid-air rises only so far that it
//   stays under the top of a move from rest, so flicking the slider never makes boards climb.
// - The amber missed marks follow the slider: they show only on a real defect lying in the cleared tray while the
//   threshold says cleared (the page's "Missed"), never on a board in the air. They come on, and the marker pulses
//   twice, when such a board lands there (or the slider sends it back before it has left); they go off, pulse and all,
//   the moment the slider sends it to people.
// After every call, once the intro is over: a board's `tray` is placement(threshold)'s; it has a waiting move (`next`)
// exactly when where it is heading (its flight's tray, else the tray it last landed in) differs from `tray`; its marks
// show exactly as above; no board is higher than the top of a move from rest. So every board ends in the tray the last
// threshold says, marked as the page says (scripts/lib/inspection-motion.test.mjs).
import { MOVE_MS, INTRO_RIDE_MS, placement, boardXZ, moves, introSchedule, arcPoint } from './layout.js';

export const MAX_STEP_MS = 1000 / 30; // the scene clock never moves more than this in one frame
export const ON_BELT = 0.4; // the share of the intro ride spent sliding along the belt; the rest is the arc into the slot
export const ARC = { intro: 0.9, move: 1.2 }; // how high a board rises above the straight line, mid-way
export const PULSE = { ms: 800, grow: 0.35 }; // the marker grows to 1.35× and back, twice, in 0.8 s

/** The scene clock after a frame that came `gapMs` after the previous one: it moves by the gap, but never by more than
 * MAX_STEP_MS (a slow frame, or a tab back from the background, moves the scene on by one frame, not to the end of
 * every move) and never backwards. */
export function advanceClock(sceneMs, gapMs) {
  return sceneMs + Math.min(Math.max(0, gapMs), MAX_STEP_MS);
}

/** The most an arc from height `a` to height `b` may rise (mid-way, above the straight line; see arcPoint) without
 * going over `top`: with that rise its highest point just touches `top`. From rest to rest (a = b) it is top − a, so a
 * move from rest keeps its full rise; from `top` itself it is a quarter of top − b, and the board only comes down. */
export function cappedRise(a, b, top) {
  return ((Math.sqrt(Math.max(0, top - a)) + Math.sqrt(Math.max(0, top - b))) / 2) ** 2;
}

/**
 * The motion of `boards` at `threshold`. `geometry` gives the heights and depths the boards move between (scene3d.js
 * reads them from scene-parts.js): `restY`, a board's centre lying in a tray; `beltY`, on the belt; `openingZ`, just
 * inside the machine; `beltEndZ`, at the belt's end. With `intro` the boards wait in the machine, hidden; without, they
 * start in their slots. With `reduceMotion` a change puts boards straight into their slots: no flight, no pulse.
 * Per board id, in rank order, `boards` holds: `tray`, where the threshold sends it; `at`, the tray it last landed in
 * (null while still in the machine); `pos`, where it is (a new object whenever it moves); `visible`; `flight`, a move
 * under way ({ from, to, tray, start, rise }); `next`, a move waiting for its start ({ start }); `pulse`, its marker
 * pulsing ({ start }); `missed`, its missed marks shown; `scale`, its marker's size.
 */
export function createMotion({ boards, threshold, intro, reduceMotion, geometry }) {
  const { restY, beltY, openingZ, beltEndZ } = geometry;
  const m = {
    source: boards, threshold: Number(threshold), intro: Boolean(intro), reduceMotion: Boolean(reduceMotion), restY,
    opening: { x: 0, y: beltY, z: openingZ }, beltEnd: { x: 0, y: beltY, z: beltEndZ }, boards: new Map(),
  };
  const delays = new Map(introSchedule(boards).map((s) => [s.id, s.delay]));
  const real = new Set(boards.filter((b) => b.truth === 'real').map((b) => b.id));
  for (const p of placement(boards, m.threshold)) {
    m.boards.set(p.id, { id: p.id, rank: p.rank, real: real.has(p.id), introDelay: delays.get(p.id), tray: p.tray,
      at: null, pos: { ...m.opening }, visible: false, flight: null, next: null, pulse: null, missed: false, scale: 1 });
  }
  if (!m.intro) settle(m); // no intro: every board in its slot from the start
  return m;
}

const slot = (m, b) => {
  const { x, z } = boardXZ(b.tray, b.rank);
  return { x, y: m.restY, z };
};

/** Whether a board's missed marks show: only on a real defect lying in the cleared tray while the threshold says
 * cleared, which is what the page calls "Missed"; never on a board in the air. */
const showsMarks = (b) => b.real && b.tray === 'cleared' && b.at === 'cleared' && !b.flight;

/** A board arrives in `tray`: its marks follow, and its marker pulses if they have just come on (`animate`). Landing
 * where the slider no longer sends it, it shows no marks. */
function land(m, b, tray, animate, now) {
  b.at = tray;
  const missed = showsMarks(b);
  b.pulse = missed && animate && !b.missed && !m.reduceMotion ? { start: now } : null;
  if (!b.pulse) b.scale = 1;
  b.missed = missed;
}

/** After a slider change, the marks follow at once, not at the next landing: off, pulse and all, when the slider sends
 * the board to people (even mid-flight); back on, pulsing, when it sends it back before the board has left the cleared
 * tray. */
function followSlider(m, b, now) {
  const missed = showsMarks(b);
  if (missed === b.missed) return;
  b.pulse = missed && !m.reduceMotion ? { start: now } : null;
  if (!b.pulse) b.scale = 1;
  b.missed = missed;
}

/** Every board straight into its slot, its marks to match, no pulse: no intro, or one cut short. */
function settle(m) {
  for (const b of m.boards.values()) {
    b.visible = true;
    b.flight = b.next = null;
    b.pos = slot(m, b);
    land(m, b, b.tray, false);
  }
}

/** Ends the intro at once, every board in its slot. True if the intro was still playing. */
export function endIntro(m) {
  if (!m.intro) return false;
  m.intro = false;
  settle(m);
  return true;
}

/** The intro at `now`. True if a board landed. */
function stepIntro(m, now) {
  let landed = 0, arrived = false;
  for (const b of m.boards.values()) {
    const t = now - b.introDelay;
    b.visible = t >= 0;
    if (t < 0) continue;
    const u = t / INTRO_RIDE_MS;
    if (u < ON_BELT) b.pos = { x: 0, y: m.opening.y, z: m.opening.z + (m.beltEnd.z - m.opening.z) * (u / ON_BELT) };
    else if (u < 1) b.pos = arcPoint(m.beltEnd, slot(m, b), (u - ON_BELT) / (1 - ON_BELT), ARC.intro, 'out');
    else {
      if (!b.at) {
        b.pos = slot(m, b);
        land(m, b, b.tray, true, now);
        arrived = true;
      }
      landed++;
    }
  }
  if (landed === m.boards.size) m.intro = false;
  return arrived;
}

/** Moves and pulses at `now`. A waiting move starts from wherever the board is when its delay is up. True if a board
 * landed. */
function stepMoves(m, now) {
  let arrived = false;
  for (const b of m.boards.values()) {
    if (b.next && now >= b.next.start) {
      const to = slot(m, b);
      // turning mid-air, it rises only so far that it stays under the top of a move from rest
      const rise = b.flight ? Math.min(ARC.move, cappedRise(b.pos.y, to.y, m.restY + ARC.move)) : ARC.move;
      b.flight = { from: b.pos, to, tray: b.tray, start: b.next.start, rise };
      b.next = null;
    }
    if (b.flight) {
      const k = (now - b.flight.start) / MOVE_MS;
      if (k < 1) b.pos = arcPoint(b.flight.from, b.flight.to, k, b.flight.rise);
      else {
        const { to, tray } = b.flight;
        b.flight = null;
        b.pos = to;
        land(m, b, tray, true, now);
        arrived = true;
      }
    }
    if (b.pulse) {
      const k = (now - b.pulse.start) / PULSE.ms;
      b.scale = k < 1 ? 1 + PULSE.grow * Math.sin(Math.PI * ((2 * k) % 1)) : 1;
      if (k >= 1) b.pulse = null;
    }
  }
  return arrived;
}

/** Everything at scene time `now` (ms): the intro while it plays, then moves and pulses. True if a board landed, so
 * the tray signs need counting again. */
export function stepMotion(m, now) {
  const introArrived = m.intro ? stepIntro(m, now) : false;
  const moveArrived = stepMoves(m, now);
  return introArrived || moveArrived;
}

/** A board whose tray changed: with reduced motion it jumps there; otherwise it flies there after `delay` ms, unless
 * it is already there or on its way. Nothing queues: a newer target replaces a waiting one. */
function retarget(m, b, delay, now) {
  if (m.reduceMotion) {
    b.flight = b.next = null;
    b.pos = slot(m, b);
    land(m, b, b.tray, false);
    return;
  }
  const heading = b.flight ? b.flight.tray : b.at;
  b.next = heading === b.tray ? null : { start: now + delay };
  followSlider(m, b, now);
}

/** Boards to their trays for threshold `t` (a number or a numeric string) at scene time `now`: only the boards whose
 * tray changes move. The intro, if still playing, ends first. False if `t` is the threshold already. */
export function moveToThreshold(m, t, now) {
  if (Number(t) === m.threshold) return false;
  endIntro(m);
  const list = moves(m.source, m.threshold, t);
  m.threshold = Number(t);
  for (const mv of list) {
    const b = m.boards.get(mv.id);
    b.tray = mv.to;
    retarget(m, b, mv.delay, now);
  }
  return true;
}

/** True while the intro plays or any board flies, waits to fly or pulses. */
export function isMoving(m) {
  if (m.intro) return true;
  for (const b of m.boards.values()) if (b.flight || b.next || b.pulse) return true;
  return false;
}

/** How many boards have landed in each tray; a board in flight counts where it came from. */
export function landedCounts(m) {
  const n = { people: 0, cleared: 0 };
  for (const b of m.boards.values()) if (b.at) n[b.at]++;
  return n;
}
