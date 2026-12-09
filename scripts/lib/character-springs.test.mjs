import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChain, step, positions, drawn } from '../../demos/character/springs.js';

const H = 1 / 60;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hanging = () => [[0, 1, 0], [0, 0.9, 0], [0, 0.8, 0], [0, 0.7, 0]]; // a 30 cm tie, hanging straight down
const segments = (pts) => pts.slice(1).map((p, i) => dist(p, pts[i]));

test('at rest, without gravity, it stays where the animation puts it', () => {
  const targets = hanging();
  const chain = createChain({ points: targets, gravity: [0, 0, 0] });
  for (let i = 0; i < 120; i++) step(chain, targets, H);
  positions(chain).forEach((p, i) => assert.ok(dist(p, targets[i]) < 1e-3, `point ${i} drifted`));
});

test('with gravity, a sideways tie sags but keeps its length', () => {
  const targets = [[0, 1, 0], [0.1, 1, 0], [0.2, 1, 0], [0.3, 1, 0]]; // held out flat
  const chain = createChain({ points: targets });
  for (let i = 0; i < 120; i++) step(chain, targets, H);
  const pts = positions(chain);
  assert.ok(pts[3][1] < 1 - 0.005, `tail did not sag: y = ${pts[3][1]}`);
  segments(pts).forEach((l) => assert.ok(Math.abs(l - 0.1) <= 0.001, `segment ${l}`));
});

test('the anchor follows its target exactly', () => {
  const chain = createChain({ points: hanging() });
  const moved = hanging().map(([x, y, z]) => [x + 0.2, y, z]);
  step(chain, moved, H);
  assert.deepEqual(positions(chain)[0], moved[0]);
});

test('after the body jumps, the tail lags, then settles', () => {
  const chain = createChain({ points: hanging(), gravity: [0, 0, 0] });
  const moved = hanging().map(([x, y, z]) => [x + 0.2, y, z]);
  step(chain, moved, H);
  const tail = positions(chain)[3];
  assert.ok(dist(tail, hanging()[3]) < dist(tail, moved[3]), 'tail jumped with the body');
  for (let i = 0; i < 180; i++) step(chain, moved, H);
  positions(chain).forEach((p, i) => assert.ok(dist(p, moved[i]) < 0.01, `point ${i} has not settled`));
});

test('segments keep their rest length while the body moves about', () => {
  const chain = createChain({ points: hanging() });
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.4;
  for (let i = 0; i < 200; i++) {
    const off = [rand(), rand(), rand()];
    step(chain, hanging().map(([x, y, z]) => [x + off[0], y + off[1], z + off[2]]), H);
    segments(positions(chain)).forEach((l) => assert.ok(Math.abs(l - 0.1) <= 0.001, `segment ${l} at step ${i}`));
  }
});

test('a 10 s step (a tab that was hidden) runs at most 4 sub-steps and stays finite', () => {
  const moved = hanging().map(([x, y, z]) => [x + 0.2, y, z]);
  const a = createChain({ points: hanging() });
  step(a, moved, 10);
  const b = createChain({ points: hanging() });
  for (let i = 0; i < 4; i++) step(b, moved, H);
  positions(a).flat().forEach((v) => assert.ok(Number.isFinite(v)));
  positions(a).forEach((p, i) => assert.ok(dist(p, positions(b)[i]) < 1e-9, `point ${i} ran more than 4 sub-steps`));
});

test('a 0 s step changes nothing', () => {
  const chain = createChain({ points: hanging() });
  const before = positions(chain);
  step(chain, hanging().map(([x, y, z]) => [x + 0.3, y, z]), 0);
  assert.deepEqual(positions(chain), before);
});

test('small frame times add up: two 1/120 s steps equal one 1/60 s step', () => {
  const moved = hanging().map(([x, y, z]) => [x + 0.2, y, z]);
  const a = createChain({ points: hanging() });
  step(a, moved, H / 2);
  step(a, moved, H / 2);
  const b = createChain({ points: hanging() });
  step(b, moved, H);
  positions(a).forEach((p, i) => assert.ok(dist(p, positions(b)[i]) < 1e-9, `point ${i}`));
});

test('what is drawn starts where the chain is', () => {
  assert.deepEqual(drawn(createChain({ points: hanging() })), hanging());
});

// Browsers round frame times (to 0.1 ms or 1 ms), so a 60 Hz screen gives 16.6, 16.7, 16.7 ms, and a 120 Hz screen
// half that. With fixed 1/60 s steps some frames then take no step and the next takes two, unless what is drawn sits
// between the last two steps.
for (const [hz, round] of [[60, 0.1], [60, 1], [120, 0.1], [144, 1]]) {
  test(`what is drawn moves smoothly on every frame at ${hz} Hz with frame times rounded to ${round} ms`, () => {
    const chain = createChain({ points: hanging(), gravity: [0, 0, 0] });
    const speed = 0.3; // the body walks sideways at 0.3 m/s
    let last = 0, x = 0;
    const moves = [];
    let prevTail = drawn(chain)[3][0];
    for (let k = 1; k <= 240; k++) {
      const now = Math.round((k * 1000) / hz / round) * round; // a rounded frame time in ms
      const dt = (now - last) / 1000;
      last = now;
      x += speed * dt;
      step(chain, hanging().map(([px, py, pz]) => [px + x, py, pz]), dt);
      const tail = drawn(chain)[3][0];
      if (k > 120) moves.push(tail - prevTail); // once the swing has settled into the walk
      prevTail = tail;
    }
    const mean = moves.reduce((a, b) => a + b, 0) / moves.length;
    assert.ok(Math.abs(mean - speed / hz) < 0.2 * (speed / hz), `mean move ${mean}`);
    for (const m of moves) assert.ok(m > 0.5 * mean && m < 1.5 * mean, `a frame moved ${(m / mean).toFixed(2)}x the mean`);
  });
}
