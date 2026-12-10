// Abang Tapi's blinks (demos/character/blink.js): from a fixed seed, every 2–6 s, now and then a double blink, each one
// quick (shut in 70 ms, open again 110 ms later).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blinks, closure, nextBlink, untilNextBlink, BLINK } from '../../demos/character/blink.js';

// a double blink's second start comes BLINK.double after its first; fold those into one event
const events = (starts) => starts.filter((s, i) => i === 0 || s - starts[i - 1] > BLINK.double + 1e-9);

test('same seed, same blinks; another seed, other blinks', () => {
  assert.deepEqual(blinks(7, 120), blinks(7, 120));
  assert.notDeepEqual(blinks(7, 120), blinks(8, 120));
  const s = blinks(7, 120);
  assert.ok(s.every((t, i) => t >= 0 && t <= 120 && (i === 0 || t > s[i - 1])), 'ascending, inside the time asked for');
});

test('blinks come every 2–6 s', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const e = events(blinks(seed, 120));
    assert.ok(e[0] <= 6, `seed ${seed}: first blink at ${e[0]}`);
    for (let i = 1; i < e.length; i++) {
      const gap = e[i] - e[i - 1];
      assert.ok(gap >= 2 && gap <= 6, `seed ${seed}: gap ${gap}`);
    }
  }
});

test('a double blink now and then', () => {
  let doubles = 0, all = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = blinks(seed, 120), e = events(s);
    doubles += s.length - e.length;
    all += e.length;
  }
  assert.ok(doubles > 0, 'no double blinks');
  assert.ok(doubles / all < 0.4, `${doubles} doubles in ${all} blinks`);
});

test('a blink is shut for under 200 ms', () => {
  const s = [10];
  assert.equal(closure(9.99, s), 0);
  assert.equal(closure(10 + BLINK.close, s), 1);
  assert.equal(closure(10 + BLINK.close + BLINK.open + 0.001, s), 0);
  assert.ok(closure(10.03, s) > 0 && closure(10.03, s) < 1);
  assert.ok(closure(10.12, s) > 0 && closure(10.12, s) < 1);
  let shut = 0;
  for (let t = 9.9; t < 10.5; t += 0.001) if (closure(t, s) > 0.5) shut += 0.001;
  assert.ok(shut < 0.2, `shut for ${shut} s`);
  for (let t = 9.9; t < 10.5; t += 0.005) {
    const c = closure(t, s);
    assert.ok(c >= 0 && c <= 1);
  }
});

test('nextBlink finds the next start, or null after the last', () => {
  const s = [2, 5.5, 5.75, 9];
  assert.equal(nextBlink(0, s), 2);
  assert.equal(nextBlink(2, s), 5.5);
  assert.equal(nextBlink(5.6, s), 5.75);
  assert.equal(nextBlink(9, s), null);
});

const near = (a, b) => Math.abs(a - b) < 1e-9;

test("untilNextBlink waits for the next blink, and after the hour's last one, for the first of the next hour", () => {
  const s = [2, 5.5, 5.75, 3597];
  assert.ok(near(untilNextBlink(0, s, 3600), 2));
  assert.ok(near(untilNextBlink(5.6, s, 3600), 0.15));
  assert.ok(near(untilNextBlink(3597, s, 3600), 5), 'the clock wraps at the hour, then 2 s to the first blink');
  assert.ok(near(untilNextBlink(3599.5, s, 3600), 2.5));
  assert.equal(untilNextBlink(10, [], 3600), null);
});

test("the page's own blinks never run out: from any moment, the next one is at most 12 s away", () => {
  const s = blinks(1221, 3600);
  for (let t = 0; t < 3600; t += 0.37) {
    const d = untilNextBlink(t, s, 3600);
    assert.ok(d > 0 && d <= 12, `at ${t.toFixed(2)} s the next blink is ${d} s away`);
  }
});
