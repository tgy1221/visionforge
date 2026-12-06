import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS } from '../../demos/inspection/boards.js';
import { review, verdict } from '../../demos/inspection/review.js';
import { BOARD, MOVE_MS, MOVE_STAGGER_MS, INTRO_STEP_MS, INTRO_RIDE_MS, placement, boardXZ, arcPoint } from '../../demos/inspection/layout.js';
import { MAX_STEP_MS, ON_BELT, ARC, PULSE, advanceClock, cappedRise, createMotion, stepMotion, moveToThreshold, endIntro,
  isMoving, landedCounts } from '../../demos/inspection/motion.js';

// The heights and depths scene3d.js passes in (it reads them from scene-parts.js, which needs three.js, so node can't)
const GEO = { restY: 0.04 + BOARD.h / 2, beltY: 0.12 + BOARD.h / 2, openingZ: -2.8 - BOARD.d / 2, beltEndZ: 0 - BOARD.d / 2 };
const OPENING = { x: 0, y: GEO.beltY, z: GEO.openingZ }, BELT_END = { x: 0, y: GEO.beltY, z: GEO.beltEndZ };
const FRAME = 16; // ms, one frame at about 60 Hz
const SETTLED_MS = (BOARDS.length - 1) * MOVE_STAGGER_MS + MOVE_MS + PULSE.ms; // the longest a change can keep moving
const PEAK = GEO.restY + ARC.move; // the top of a single move's arc, from one slot to the other: no board goes higher

const make = (opts = {}) => createMotion({ boards: BOARDS, threshold: 50, intro: false, reduceMotion: false, geometry: GEO, ...opts });
const slot = (tray, rank) => ({ ...boardXZ(tray, rank), y: GEO.restY });
const close = (a, b, eps = 1e-9) => ['x', 'y', 'z'].every((k) => Math.abs(a[k] - b[k]) < eps);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const heading = (b) => (b.flight ? b.flight.tray : b.at);
const placed = (t) => new Map(placement(BOARDS, t).map((p) => [p.id, p]));
const must = (cond, msg) => { if (!cond) assert.fail(msg()); }; // the message is built only on a failure
const positions = (m) => new Map([...m.boards].map(([id, b]) => [id, b.pos]));

/** The two rules the final review traced by hand, the marks rule, the height cap, and sane numbers. Holds after every
 * step once the intro is over. */
function checkRules(m, where) {
  const want = placed(m.threshold);
  for (const b of m.boards.values()) {
    must(b.tray === want.get(b.id).tray, () => `${where}, ${b.id}: tray ${b.tray}, placement says ${want.get(b.id).tray}`);
    must((b.next !== null) === (heading(b) !== b.tray), () => `${where}, ${b.id}: heading ${heading(b)}, tray ${b.tray}, next ${JSON.stringify(b.next)}`);
    // the missed marks follow the slider: only on a real defect lying in the cleared tray while the slider says cleared
    must(b.missed === (b.real && b.tray === 'cleared' && b.at === 'cleared' && !b.flight), () => `${where}, ${b.id}: marks ${b.missed}, tray ${b.tray}, at ${b.at}, flight ${!!b.flight}`);
    must(!b.missed || want.get(b.id).missed, () => `${where}, ${b.id}: marked, but the page does not call it missed`);
    must(!b.pulse || b.missed, () => `${where}, ${b.id}: pulsing without marks`);
    must(b.pos.y <= PEAK + 1e-6, () => `${where}, ${b.id}: y ${b.pos.y} above the single-move peak ${PEAK}`);
    must(!b.flight || close(b.flight.to, slot(b.flight.tray, b.rank)), () => `${where}, ${b.id}: flies to its own slot`);
    must(['x', 'y', 'z'].every((k) => Number.isFinite(b.pos[k])) && Number.isFinite(b.scale), () => `${where}, ${b.id}: NaN`);
  }
}

/** Nothing moves; every board lies in its slot in the tray the threshold says, its marks and the counts to match. */
function checkAtRest(m, where) {
  assert.equal(isMoving(m), false, `${where}: still moving`);
  const want = placed(m.threshold), n = { people: 0, cleared: 0 };
  for (const b of m.boards.values()) {
    const p = want.get(b.id);
    n[p.tray]++;
    assert.ok(close(b.pos, slot(p.tray, p.rank)), `${where}, ${b.id}: in slot ${p.rank} of ${p.tray}`);
    assert.equal(b.at, p.tray, `${where}, ${b.id}: landed`);
    assert.deepEqual([b.flight, b.next, b.pulse, b.visible, b.missed, b.scale], [null, null, null, true, p.missed, 1], `${where}, ${b.id}`);
  }
  assert.deepEqual(landedCounts(m), n, `${where}: counts`);
}

/** Frames every FRAME ms after `t`, up to `until`; `each(t)` after each one. Returns the time of the last frame. */
function run(m, t, until, each = () => {}) {
  while (t + FRAME <= until) {
    t = advanceClock(t, FRAME);
    stepMotion(m, t);
    each(t);
  }
  return t;
}

/** A small seeded random source (Park-Miller), so a failing sequence can be replayed. */
function lcg(seed) {
  let s = seed;
  return (n) => {
    s = (s * 48271) % 2147483647;
    return s % n;
  };
}

// ------------------------------------------------------------------ the rules under random slider use

/**
 * 200 slider moves (0 to 100 in steps of 5) 0-600 ms apart, with frames between them `gapFor(rand)` ms apart, from a
 * fixed seed. After every frame and every move: the rules, the slider value, and no jumps (a board flies, turns or
 * lands in place: under 0.5 per 16 ms of scene time, and not at all on a frame that doesn't move the clock). At the
 * end every board rests in its tray. Returns what happened, so a test can check the sequence covered what it should.
 */
function fuzz(seed, gapFor) {
  const rand = lcg(seed);
  const m = make({ intro: true }); // the first move cuts the intro short
  const seen = { turns: 0, replaced: 0, landings: 0, still: 0, clamped: 0 };
  let t = 0, top = 0;
  for (let i = 0; i < 200; i++) {
    const wait = rand(601);
    for (let e = 0; ;) {
      const gap = gapFor(rand);
      e += gap;
      if (e > wait) break;
      const was = positions(m), before = t;
      t = advanceClock(t, gap);
      const step = t - before;
      must(Math.abs(step - Math.min(gap, MAX_STEP_MS)) < 1e-9, () => `move ${i}: a ${gap} ms gap moved the clock ${step} ms`);
      if (step === 0) seen.still++;
      if (gap > MAX_STEP_MS) seen.clamped++;
      if (stepMotion(m, t)) seen.landings++;
      if (!m.intro) checkRules(m, `move ${i}, ${t} ms`);
      for (const b of m.boards.values()) {
        if (!m.intro) top = Math.max(top, b.pos.y);
        const d = dist(b.pos, was.get(b.id));
        must(step === 0 ? d === 0 : d < 0.5 * Math.max(1, step / FRAME), () => `move ${i}, ${t} ms (+${step}), ${b.id}: jumped ${d}`);
      }
    }
    const value = rand(21) * 5; // the slider
    const intro = m.intro, was = positions(m), waiting = new Map([...m.boards].map(([id, b]) => [id, b.next]));
    moveToThreshold(m, value, t);
    assert.equal(m.threshold, value, `move ${i}`);
    assert.equal(m.intro, false);
    checkRules(m, `move ${i} to ${value} at ${t} ms`);
    for (const b of m.boards.values()) {
      if (!intro) must(b.pos === was.get(b.id), () => `move ${i}, ${b.id}: a change moved it at once`);
      if (waiting.get(b.id) && b.next !== waiting.get(b.id)) seen.replaced++;
      if (b.flight && b.next) seen.turns++;
    }
  }
  t = run(m, t, t + SETTLED_MS + 100, (now) => checkRules(m, `settling, ${now} ms`));
  checkAtRest(m, 'the end');
  assert.ok(top <= PEAK + 1e-6, `highest board ${top}, single-move peak ${PEAK}`); // fast reversals never climb
  // the sequence really did turn boards mid-flight, replace waiting moves and land boards
  assert.ok(seen.turns > 10 && seen.replaced > 10 && seen.landings > 10, JSON.stringify(seen));
  return seen;
}

for (const seed of [1, 7, 2026]) {
  test(`fuzz, seed ${seed}: 200 slider moves 0-600 ms apart, 16 ms frames; the rules hold after every step, every board ends in its tray`, () => {
    fuzz(seed, () => FRAME);
  });
}

test('fuzz with frames 0-60 ms apart (seed 3): the same, through frames that stand still and frames the clock clamps', () => {
  const seen = fuzz(3, (rand) => rand(61));
  assert.ok(seen.still > 10 && seen.clamped > 100, JSON.stringify(seen)); // 0 ms gaps and gaps over MAX_STEP_MS
});

test('fuzz with reduced motion: no intro, every change puts every board straight into its slot', () => {
  const rand = lcg(5);
  const m = make({ reduceMotion: true });
  checkAtRest(m, 'start');
  let t = 0;
  for (let i = 0; i < 100; i++) {
    t = run(m, t, t + rand(601));
    const value = rand(21) * 5;
    moveToThreshold(m, value, t);
    assert.equal(m.threshold, value);
    checkAtRest(m, `move ${i}`);
  }
});

// ------------------------------------------------------------------ reversals (at 50 → 65 only B15, then B09, move)

test('a change undone before the stagger delay ends: the waiting board never moves; at once, nothing moves', () => {
  const m = make();
  const b15 = m.boards.get('B15'), b09 = m.boards.get('B09'), home = b09.pos;
  moveToThreshold(m, 65, 1000);
  assert.deepEqual([b15.next.start, b09.next.start], [1000, 1000 + MOVE_STAGGER_MS]);
  stepMotion(m, 1016); // B15 sets off; B09 still waits
  assert.ok(b15.flight && !b15.next);
  assert.ok(b09.next && !b09.flight);
  moveToThreshold(m, 50, 1016); // back before B09's 30 ms are up
  assert.equal(b09.next, null);
  assert.equal(b15.next.start, 1016); // B15 is in flight: it turns back
  run(m, 1016, 1016 + SETTLED_MS, () => {
    assert.equal(b09.pos, home);
    assert.equal(b09.flight, null);
    assert.equal(b15.at, 'people'); // never landed in the cleared tray
    assert.equal(b15.pulse, null);
  });
  checkAtRest(m, 'the end');

  const n = make();
  moveToThreshold(n, 65, 0);
  moveToThreshold(n, 50, 0); // undone before any frame
  assert.equal(isMoving(n), false);
  checkAtRest(n, 'undone at once');
});

test('a reversal mid-flight: the board turns from where it is, never reaches the other tray, never pulses', () => {
  const m = make();
  const b15 = m.boards.get('B15'), b09 = m.boards.get('B09');
  moveToThreshold(m, 65, 0);
  let t = run(m, 0, 208);
  assert.ok(b15.flight && b09.flight);
  const turnAt = b15.pos;
  moveToThreshold(m, 50, t);
  assert.ok(b15.flight, 'it keeps flying until its delay is up');
  assert.equal(b15.next.start, 208);
  assert.equal(b09.next.start, 208 + MOVE_STAGGER_MS);
  t = run(m, t, 224);
  assert.equal(b15.flight.from, turnAt);
  assert.deepEqual([b15.flight.tray, b15.flight.start], ['people', 208]);
  let furthest = -Infinity;
  run(m, t, t + SETTLED_MS, () => {
    furthest = Math.max(furthest, b15.pos.x);
    assert.equal(b15.at, 'people');
    assert.equal(b15.pulse, null);
    checkRules(m, 'turning back');
  });
  assert.ok(furthest < slot('cleared', b15.rank).x - 2, String(furthest));
  checkAtRest(m, 'the end');
});

test('reversed twice: the boards end in the last tray, and B15 pulses once, on landing there', () => {
  const m = make();
  const b15 = m.boards.get('B15');
  let pulses = 0, last = null;
  const each = () => {
    if (b15.pulse && b15.pulse !== last) pulses++;
    last = b15.pulse;
    checkRules(m, 'reversing');
  };
  moveToThreshold(m, 65, 0);
  let t = run(m, 0, 96, each);
  moveToThreshold(m, 50, t);
  t = run(m, t, 192, each);
  assert.equal(b15.flight.tray, 'people');
  moveToThreshold(m, 65, t);
  run(m, t, t + SETTLED_MS, each);
  checkAtRest(m, 'the end');
  assert.equal(b15.at, 'cleared');
  assert.equal(pulses, 1);

  const n = make();
  for (const v of [65, 50, 65]) moveToThreshold(n, v, 0); // all three before any frame: one move each, no queue
  assert.deepEqual(['B15', 'B09'].map((id) => n.boards.get(id).next.start), [0, MOVE_STAGGER_MS]);
  run(n, 0, SETTLED_MS);
  checkAtRest(n, 'three at once');
});

test('a board that lands before its pending turn: no marks, no pulse (the slider already sends it back), then it turns', () => {
  const m = make({ threshold: 0 }); // every board in the people tray
  const b15 = m.boards.get('B15'), b20 = m.boards.get('B20'), home20 = b20.pos;
  moveToThreshold(m, 100, 0); // all 24 move, in rank order: B15 (rank 5) after 150 ms, B20 (rank 23) after 690 ms
  assert.deepEqual([b15.next.start, b20.next.start], [5 * MOVE_STAGGER_MS, 23 * MOVE_STAGGER_MS]);
  let t = run(m, 0, 496);
  assert.ok(b15.flight); // 150 → 600 ms
  moveToThreshold(m, 0, t); // back: B15 waits until 496 + 150 = 646 ms, after it lands
  assert.equal(b15.next.start, 646);
  assert.equal(b20.next, null); // it never left: the newer target replaced its wait
  t = run(m, t, 640, () => {
    checkRules(m, 'landing');
    assert.deepEqual([b15.missed, b15.pulse], [false, null]);
  });
  assert.equal(b15.at, 'cleared');
  assert.equal(b15.flight, null);
  assert.ok(b15.next);
  assert.deepEqual([b15.missed, b15.pulse, b15.scale], [false, null, 1]); // landed where the slider no longer sends it
  assert.ok(close(b15.pos, slot('cleared', 5)));
  assert.equal(isMoving(m), true);
  t = run(m, t, 656);
  assert.ok(close(b15.flight.from, slot('cleared', 5)));
  assert.deepEqual([b15.flight.tray, b15.flight.start, b15.missed], ['people', 646, false]);
  run(m, t, t + SETTLED_MS, () => {
    assert.equal(b20.pos, home20);
    assert.deepEqual([b15.missed, b15.pulse], [false, null]);
    checkRules(m, 'flying back');
  });
  checkAtRest(m, 'the end');
});

// ------------------------------------------------------------------ the pulse, counts, reduced motion

test('a newly missed board pulses twice in 0.8 s on landing; a false call never pulses; counts follow landings', () => {
  const m = make();
  const b15 = m.boards.get('B15'), b09 = m.boards.get('B09');
  moveToThreshold(m, 65, 0);
  let t = run(m, 0, 448);
  assert.deepEqual(landedCounts(m), { people: 7, cleared: 17 }); // a board in flight counts where it came from
  t = run(m, t, 464); // B15: 0 → 450 ms, landed on the frame at 464
  assert.deepEqual([b15.at, b15.missed, b15.pulse.start, b15.scale], ['cleared', true, 464, 1]);
  assert.deepEqual(landedCounts(m), { people: 6, cleared: 18 });
  t = run(m, t, 480); // B09: 30 → 480 ms
  assert.deepEqual([b09.at, b09.missed, b09.pulse], ['cleared', false, null]);
  assert.deepEqual(landedCounts(m), { people: 5, cleared: 19 });
  for (const [after, scale] of [[200, 1 + PULSE.grow], [400, 1], [600, 1 + PULSE.grow]]) {
    stepMotion(m, 464 + after);
    assert.ok(Math.abs(b15.scale - scale) < 1e-12, `${after}: ${b15.scale}`);
  }
  stepMotion(m, 464 + PULSE.ms);
  checkAtRest(m, 'after the pulse');
});

test('the missed marks follow the slider: off at once when it sends the board back, even mid-flight; pulse cancelled', () => {
  const m = make();
  const b15 = m.boards.get('B15');
  moveToThreshold(m, 65, 0);
  let t = run(m, 0, 560); // B15 landed in the cleared tray at 464 and is pulsing
  assert.ok(b15.missed && b15.pulse);
  moveToThreshold(m, 50, t); // before any frame
  assert.deepEqual([b15.at, b15.missed, b15.pulse, b15.scale], ['cleared', false, null, 1]); // still in its slot
  t = run(m, t, t + 200, () => assert.equal(b15.missed, false));
  assert.ok(b15.flight);
  moveToThreshold(m, 65, t); // turned back mid-flight: no marks in the air...
  let pulses = 0, last = null;
  run(m, t, t + SETTLED_MS, () => {
    checkRules(m, 'turning back');
    if (b15.flight) assert.equal(b15.missed, false);
    if (b15.pulse && b15.pulse !== last) pulses++;
    last = b15.pulse;
  });
  assert.equal(pulses, 1); // ...and on again, with a pulse, when it lands in the cleared tray
  checkAtRest(m, 'the end');

  const n = make({ threshold: 65 }); // B15 already missed, at rest
  moveToThreshold(n, 50, 0);
  assert.deepEqual([n.boards.get('B15').missed, n.boards.get('B15').next.start], [false, 0]); // off before it moves
});

test('flicked back before it leaves the cleared tray: the marks come straight back on, with a pulse', () => {
  const m = make({ threshold: 75 }); // B21 and B15 lie missed in the cleared tray
  const b21 = m.boards.get('B21'), b15 = m.boards.get('B15');
  assert.ok(b21.missed && b15.missed);
  moveToThreshold(m, 50, 1000); // B21 leaves at once, B15 after 30 ms
  assert.deepEqual([b21.missed, b15.missed], [false, false]);
  stepMotion(m, 1016); // B21 is in the air; B15 still waits in its slot
  assert.ok(b21.flight && !b15.flight);
  moveToThreshold(m, 75, 1016);
  assert.equal(b15.next, null);
  assert.deepEqual([b15.missed, b15.pulse?.start], [true, 1016]);
  assert.equal(b21.missed, false); // in the air: on again only once it lands
  run(m, 1016, 1016 + SETTLED_MS, () => checkRules(m, 'back'));
  checkAtRest(m, 'the end');
});

test('the marks say what the page says: at rest, a board is marked exactly when its row reads "Missed"', () => {
  const T = Array.from({ length: 21 }, (_, i) => i * 5);
  for (const a of T) for (const b of T) {
    const m = make({ threshold: a });
    moveToThreshold(m, b, 0);
    stepMotion(m, 10_000); // every board lands
    stepMotion(m, 20_000); // every pulse ends
    checkAtRest(m, `${a} → ${b}`);
    const marked = BOARDS.filter((board) => m.boards.get(board.id).missed);
    assert.deepEqual(marked.map((x) => x.id), BOARDS.filter((x) => verdict(x, b) === 'missed').map((x) => x.id), `${a} → ${b}`);
    assert.equal(marked.length, review(BOARDS, b).missed, `${a} → ${b}: the counter and the live region`);
  }
});

// ------------------------------------------------------------------ how high boards fly

test('cappedRise: the largest rise whose arc just touches the top, from anywhere at or under it', () => {
  const r = GEO.restY;
  assert.ok(Math.abs(cappedRise(r, r, PEAK) - ARC.move) < 1e-12); // from rest: the full rise
  assert.ok(Math.abs(cappedRise(PEAK, r, PEAK) - ARC.move / 4) < 1e-12); // from the top: it only comes down
  const highest = (a, b, h) => Math.max(...Array.from({ length: 2001 }, (_, i) => arcPoint({ x: 0, y: a, z: 0 }, { x: 0, y: b, z: 0 }, i / 2000, h).y));
  for (const a of [r, 0.3, 0.7, 1.0, 1.2, PEAK]) {
    const h = cappedRise(a, r, PEAK);
    assert.ok(highest(a, r, h) <= PEAK + 1e-9, `from ${a}`);
    assert.ok(highest(a, r, h) >= PEAK - 1e-4, `from ${a}: just touches`); // and no lower than it needs to be
  }
});

test('a move from rest is as before: a full rise, the single-move peak exactly halfway', () => {
  const m = make();
  const b15 = m.boards.get('B15');
  moveToThreshold(m, 65, 0);
  stepMotion(m, FRAME);
  assert.equal(b15.flight.rise, ARC.move);
  stepMotion(m, MOVE_MS / 2);
  assert.ok(Math.abs(b15.pos.y - PEAK) < 1e-12, String(b15.pos.y));
});

test('flicking the slider 50 ↔ 65 every 224 ms: boards turn mid-air but never fly above a single move\'s peak', () => {
  const m = make();
  const b15 = m.boards.get('B15');
  let t = 0, top = 0, v = 65;
  for (let i = 0; i < 12; i++) {
    moveToThreshold(m, v, t);
    v = v === 65 ? 50 : 65;
    t = run(m, t, t + 224, () => {
      checkRules(m, `flick ${i}`);
      for (const b of m.boards.values()) top = Math.max(top, b.pos.y);
    });
  }
  assert.ok(top <= PEAK + 1e-6, `highest board ${top}, single-move peak ${PEAK}`);
  assert.ok(top > PEAK - 0.05, String(top)); // they did fly up that high
  // a turn right at the top of the arc only comes down from there
  const n = make();
  moveToThreshold(n, 65, 0);
  stepMotion(n, MOVE_MS / 2);
  const nb = n.boards.get('B15'), y0 = nb.pos.y;
  assert.ok(Math.abs(y0 - PEAK) < 1e-12);
  moveToThreshold(n, 50, MOVE_MS / 2);
  run(n, MOVE_MS / 2, MOVE_MS * 2, () => assert.ok(nb.pos.y <= y0 + 1e-9, `${nb.pos.y} > ${y0}`));
  assert.equal(nb.at, 'people');
  run(m, t, t + SETTLED_MS);
  checkAtRest(m, 'after the flicks');
});

test('ending the intro early puts every board in its slot with no pulse; a second end does nothing', () => {
  const m = make({ intro: true, threshold: 65 });
  run(m, 0, 800);
  assert.equal(endIntro(m), true);
  checkAtRest(m, 'cut short');
  assert.equal(m.boards.get('B15').missed, true);
  assert.equal(endIntro(m), false);
});

test('moveToThreshold: the same value does nothing; a string works like the number', () => {
  const m = make();
  assert.equal(moveToThreshold(m, 50, 0), false);
  assert.equal(moveToThreshold(m, '50', 0), false);
  assert.equal(isMoving(m), false);
  assert.equal(moveToThreshold(m, '65', 0), true);
  assert.equal(m.threshold, 65);
  assert.deepEqual([...m.boards.values()].filter((b) => b.next).map((b) => b.id), ['B15', 'B09']);
});

test('reduced motion: a change lands the boards at once, marks shown, no pulse', () => {
  const m = make({ reduceMotion: true });
  moveToThreshold(m, 65, 0);
  checkAtRest(m, 'at once');
  assert.equal(m.boards.get('B15').missed, true);
  assert.deepEqual(landedCounts(m), { people: 5, cleared: 19 });
});

// ------------------------------------------------------------------ the intro

test('intro: boards appear in id order, ride the belt, and are all in their slots by the last delay plus one ride', () => {
  const m = make({ intro: true });
  const end = (BOARDS.length - 1) * INTRO_STEP_MS + INTRO_RIDE_MS; // 3070 ms
  assert.deepEqual(landedCounts(m), { people: 0, cleared: 0 });
  for (const b of m.boards.values()) assert.ok(!b.visible && close(b.pos, OPENING), b.id);
  const b02 = m.boards.get('B02'); // leaves 90 ms after B01
  let t = run(m, 0, 80);
  assert.deepEqual([m.boards.get('B01').visible, b02.visible], [true, false]);
  t = run(m, t, 96);
  assert.ok(b02.visible);
  let z = b02.pos.z;
  t = run(m, t, 90 + ON_BELT * INTRO_RIDE_MS - 1, () => { // on the belt: straight ahead, at belt height
    assert.ok(b02.pos.x === 0 && b02.pos.y === GEO.beltY && b02.pos.z > z);
    z = b02.pos.z;
  });
  let counted = 0;
  t = run(m, t, end - 1, () => {
    assert.equal(m.intro, true);
    const n = landedCounts(m);
    assert.ok(n.people + n.cleared >= counted);
    counted = n.people + n.cleared;
  });
  assert.equal(t, 3056);
  stepMotion(m, 3072); // the first frame at or after 3070 ms
  assert.equal(m.intro, false);
  checkAtRest(m, 'after the intro');
});

test("intro: boards leave the belt's end at speed ('out' ease), further in the first frame than a smoothstep would go", () => {
  const m = make({ intro: true });
  BOARDS.forEach((board, i) => { // in id order, so the scene time only moves forward
    const b = m.boards.get(board.id), handOff = i * INTRO_STEP_MS + ON_BELT * INTRO_RIDE_MS;
    stepMotion(m, handOff);
    assert.ok(close(b.pos, BELT_END), board.id);
    stepMotion(m, handOff + FRAME);
    const target = slot(b.tray, b.rank);
    const smooth = arcPoint(BELT_END, target, FRAME / ((1 - ON_BELT) * INTRO_RIDE_MS), ARC.intro);
    assert.ok(flat(b.pos, BELT_END) > 5 * flat(smooth, BELT_END), board.id);
    assert.ok(flat(b.pos, target) < flat(BELT_END, target), `${board.id} heads for its slot`);
  });
});

test('a huge jump in scene time ends the intro with every board landed (not skipped), and the pulse after it', () => {
  const m = make({ intro: true, threshold: 65 });
  assert.equal(stepMotion(m, 3_600_000), true); // boards landed in this step
  assert.equal(m.intro, false);
  const b15 = m.boards.get('B15');
  assert.deepEqual([b15.at, b15.missed, b15.pulse?.start], ['cleared', true, 3_600_000]); // its pulse still plays
  checkRules(m, 'after the jump');
  stepMotion(m, 3_600_000 + PULSE.ms);
  checkAtRest(m, 'after the pulse');
  moveToThreshold(m, 50, 3_600_800);
  stepMotion(m, 1e12); // a move, then a jump far past it: the boards land
  checkAtRest(m, 'after the second jump');
});

// ------------------------------------------------------------------ the scene clock

test('the scene clock moves by the gap between frames, never more than MAX_STEP_MS, never backwards', () => {
  assert.ok(Math.abs(MAX_STEP_MS - 1000 / 30) < 1e-12);
  assert.equal(advanceClock(1000, 16), 1016);
  assert.equal(advanceClock(1000, 0), 1000);
  assert.equal(advanceClock(1000, -50), 1000);
  assert.equal(advanceClock(1000, 3_600_000), 1000 + MAX_STEP_MS);
  assert.equal(advanceClock(1000, Infinity), 1000 + MAX_STEP_MS);
});

test('a tab back after an hour: the board in flight goes on from where it was, then lands; nothing is NaN', () => {
  const m = make();
  const b15 = m.boards.get('B15');
  moveToThreshold(m, 65, 0);
  let t = run(m, 0, 208);
  const before = b15.pos;
  t = advanceClock(t, 3_600_000); // the first frame back
  stepMotion(m, t);
  assert.ok(b15.flight && b15.at === 'people', 'still on its way, not skipped to the end');
  assert.ok(dist(b15.pos, before) < 1);
  checkRules(m, 'back');
  run(m, t, t + SETTLED_MS, (now) => checkRules(m, `after, ${now} ms`));
  checkAtRest(m, 'the end');
});
