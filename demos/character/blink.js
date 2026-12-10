// When Abang Tapi blinks (no DOM, no three.js; scripts/lib/character-blink.test.mjs). From a fixed seed: a blink every
// 2–6 s, now and then a quick double blink. Each blink shuts the eyes in 70 ms and opens them again over 110 ms.
import { rng } from './textures.js';

export const BLINK = { close: 0.07, open: 0.11, double: 0.25 };
const DOUBLE_CHANCE = 0.18;

// blink start times in seconds, ascending, from 0 to `until`
export function blinks(seed, until) {
  const rand = rng(seed);
  const starts = [];
  for (let t = 2 + 4 * rand(); t <= until; t += 2 + 4 * rand()) {
    starts.push(t);
    if (rand() < DOUBLE_CHANCE && t + BLINK.double <= until) starts.push(t + BLINK.double);
  }
  return starts;
}

const ease = (x) => x * x * (3 - 2 * x);

// how shut the eyes are at time t: 0 open, 1 shut
export function closure(t, starts) {
  let lo = 0, hi = starts.length - 1, s = -1;
  while (lo <= hi) { // the last start at or before t
    const mid = (lo + hi) >> 1;
    if (starts[mid] <= t) { s = starts[mid]; lo = mid + 1; } else hi = mid - 1;
  }
  if (s < 0) return 0;
  const d = t - s;
  if (d < BLINK.close) return ease(d / BLINK.close);
  if (d < BLINK.close + BLINK.open) return 1 - ease((d - BLINK.close) / BLINK.open);
  return 0;
}

// the first blink that starts after t, or null
export function nextBlink(t, starts) {
  return starts.find((s) => s > t) ?? null;
}

// seconds from t until the next blink starts, on a clock that wraps every `period` seconds: after the period's last
// blink comes the first one of the next period. Null if there are no blinks at all.
export function untilNextBlink(t, starts, period) {
  if (!starts.length) return null;
  const next = nextBlink(t, starts);
  return next !== null ? next - t : period - t + starts[0];
}
