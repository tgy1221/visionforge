import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS } from '../../demos/inspection/boards.js';
import { COLS, ROWS, PITCH, BOARD, TRAY_X, MOVE_STAGGER_MS, INTRO_STEP_MS, INTRO_RIDE_MS, placement, slotXZ, boardXZ,
  moves, introSchedule, signText, pickNearest, arcPoint, fitDistance } from '../../demos/inspection/layout.js';

const T = Array.from({ length: 21 }, (_, i) => i * 5);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const ranksIn = (t, tray) => placement(BOARDS, t).filter((p) => p.tray === tray).map((p) => p.rank);
const close = (a, b) => ['x', 'y', 'z'].every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 1e-9);

test('every board has one tray and a fixed rank in score order', () => {
  const at50 = placement(BOARDS, 50);
  assert.deepEqual(at50.map((p) => p.rank), range(0, 23));
  const rank = Object.fromEntries(at50.map((p) => [p.id, p.rank]));
  assert.equal(rank.B06, 0); // score 99
  assert.equal(rank.B15, 5); // 62
  assert.equal(rank.B09, 6); // 56
  for (const t of T) for (const p of placement(BOARDS, t)) assert.equal(p.rank, rank[p.id], `${p.id} at ${t}`);
});
test('at 50 the people tray holds ranks 0-6 and the cleared tray 7-23', () => {
  assert.deepEqual(ranksIn(50, 'people'), range(0, 6));
  assert.deepEqual(ranksIn(50, 'cleared'), range(7, 23));
  assert.deepEqual(ranksIn(0, 'cleared'), []);
  assert.deepEqual(ranksIn(100, 'people'), []);
});
test('missed is true exactly for real defects in the cleared tray', () => {
  const missed = (t) => placement(BOARDS, t).filter((p) => p.missed).map((p) => p.id).sort();
  assert.deepEqual(missed(50), []);
  assert.deepEqual(missed(65), ['B15']);
  assert.deepEqual(missed(75), ['B15', 'B21']);
  const real = new Set(BOARDS.filter((b) => b.truth === 'real').map((b) => b.id));
  for (const t of T) for (const p of placement(BOARDS, t)) assert.equal(p.missed, p.tray === 'cleared' && real.has(p.id));
});
test('moves: only boards that change tray, in rank order, staggered', () => {
  const m = moves(BOARDS, 50, 65);
  assert.deepEqual(m.map((x) => x.id), ['B15', 'B09']);
  assert.deepEqual(m.map((x) => [x.from, x.to]), [['people', 'cleared'], ['people', 'cleared']]);
  assert.deepEqual(m.map((x) => x.delay), [0, MOVE_STAGGER_MS]);
  assert.deepEqual(moves(BOARDS, 65, 50).map((x) => [x.id, x.to]), [['B15', 'people'], ['B09', 'people']]);
  for (const t of T) assert.deepEqual(moves(BOARDS, t, t), []);
});
test('review focus 1: moves(a, b) applied to placement(a) gives placement(b), for every pair', () => {
  for (const a of T) for (const b of T) {
    const trays = Object.fromEntries(placement(BOARDS, a).map((p) => [p.id, p.tray]));
    for (const m of moves(BOARDS, a, b)) { assert.equal(trays[m.id], m.from); trays[m.id] = m.to; }
    assert.deepEqual(trays, Object.fromEntries(placement(BOARDS, b).map((p) => [p.id, p.tray])), `${a} → ${b}`);
  }
});
test('review focus 2: a threshold given as a string works like the number', () => {
  assert.deepEqual(placement(BOARDS, '65'), placement(BOARDS, 65));
  assert.deepEqual(moves(BOARDS, '50', '65'), moves(BOARDS, 50, 65));
});
test('slots are all different, inside the tray, rank 0 at the back; the trays do not overlap', () => {
  const pts = range(0, 23).map(slotXZ);
  assert.equal(new Set(pts.map((p) => `${p.x},${p.z}`)).size, 24);
  for (const p of pts) {
    assert.ok(Math.abs(p.x) + BOARD.w / 2 <= (COLS * PITCH.x) / 2);
    assert.ok(Math.abs(p.z) + BOARD.d / 2 <= (ROWS * PITCH.z) / 2);
  }
  assert.ok(slotXZ(0).z < slotXZ(23).z);
  assert.ok(TRAY_X.cleared - TRAY_X.people > COLS * PITCH.x);
  assert.ok(Math.abs(boardXZ('cleared', 7).x - boardXZ('people', 7).x - (TRAY_X.cleared - TRAY_X.people)) < 1e-9);
});
test('intro: boards leave in id order and all land in about 3 s', () => {
  const s = introSchedule(BOARDS);
  assert.deepEqual(s.map((x) => x.id), BOARDS.map((b) => b.id));
  assert.deepEqual(s.slice(0, 3).map((x) => x.delay), [0, INTRO_STEP_MS, 2 * INTRO_STEP_MS]);
  const end = s.at(-1).delay + INTRO_RIDE_MS;
  assert.ok(end >= 2800 && end <= 3400, String(end));
});
test('tray signs', () => {
  assert.equal(signText('people', 7), 'To people · 7');
  assert.equal(signText('cleared', 17), 'Cleared · 17');
  assert.equal(signText('people', 0), 'To people · 0');
});
test('tap picking takes the nearest board within the radius', () => {
  const pts = [{ id: 'B01', x: 10, y: 10 }, { id: 'B02', x: 40, y: 10 }];
  assert.equal(pickNearest(pts, 12, 11, 24), 'B01');
  assert.equal(pickNearest(pts, 30, 10, 24), 'B02');
  assert.equal(pickNearest(pts, 25, 10, 24), 'B01'); // a tie goes to the first
  assert.equal(pickNearest(pts, 100, 100, 24), null);
  assert.equal(pickNearest([], 0, 0, 24), null);
});
test('arcPoint starts at a, ends at b, peaks halfway, and clamps', () => {
  const a = { x: -3, y: 0, z: 0 }, b = { x: 3, y: 0, z: 1 };
  assert.ok(close(arcPoint(a, b, 0, 1), a));
  assert.ok(close(arcPoint(a, b, 1, 1), b));
  assert.ok(close(arcPoint(a, b, -0.5, 1), a));
  assert.ok(close(arcPoint(a, b, 2, 1), b));
  assert.ok(Math.abs(arcPoint(a, b, 0.5, 1).y - 1) < 1e-9);
});
test('review focus 4: fitDistance fits the width at every phone and desktop aspect', () => {
  for (const aspect of [1.2, 1.6, 1.78, 2.4]) {
    const d = fitDistance(aspect, 8, 35);
    assert.ok(d * Math.tan((35 * Math.PI) / 360) * aspect >= 8 - 1e-9, String(aspect));
  }
  assert.ok(fitDistance(1.2, 8, 35) > fitDistance(2.4, 8, 35));
});

test('arcPoint ease "out" leaves a at speed, ends at b, and the default is unchanged', () => {
  const a = { x: 0, y: 0, z: 0 }, b = { x: 10, y: 0, z: 0 };
  assert.ok(close(arcPoint(a, b, 0, 1, 'out'), a));
  assert.ok(close(arcPoint(a, b, 1, 1, 'out'), b));
  assert.ok(arcPoint(a, b, 0.1, 0, 'out').x > arcPoint(a, b, 0.1, 0).x);
  assert.ok(close(arcPoint(a, b, 0.3, 1), arcPoint(a, b, 0.3, 1, undefined)));
  assert.ok(Math.abs(arcPoint(a, b, 0.3, 0).x - 10 * (0.09 * (3 - 0.6))) < 1e-9);
});
