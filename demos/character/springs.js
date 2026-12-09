// Spring chains for the ears and apron strings (no three.js, unit-tested). A chain is a row of points: the first one
// is held where the animation puts it; each later point is pulled toward where the animation would put it, keeps some
// of its speed, falls a little, and is then kept at its rest distance from the point before it.
// Steps are a fixed 1/60 s, at most 4 per call, so a slow phone swings the same way and a long pause can't blow up.

const H = 1 / 60;
const MAX_STEPS = 4;

export function createChain({ points, stiffness = 0.12, damping = 0.86, gravity = [0, -9.8, 0] }) {
  const p = points.map((v) => [...v]);
  return {
    p,
    prev: p.map((v) => [...v]),
    rest: p.map((v, i) => (i === 0 ? 0 : Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1], v[2] - p[i - 1][2]))),
    stiffness,
    damping,
    fall: gravity.map((g) => g * H * H),
    time: 0,
  };
}

function substep(c, targets) {
  const { p, prev, rest, stiffness, damping, fall } = c;
  for (let k = 0; k < 3; k++) prev[0][k] = p[0][k];
  for (let k = 0; k < 3; k++) p[0][k] = targets[0][k];
  for (let i = 1; i < p.length; i++) {
    const a = p[i], b = prev[i], t = targets[i];
    for (let k = 0; k < 3; k++) {
      const next = a[k] + (a[k] - b[k]) * damping + (t[k] - a[k]) * stiffness + fall[k];
      b[k] = a[k];
      a[k] = next;
    }
  }
  for (let i = 1; i < p.length; i++) {
    const a = p[i], o = p[i - 1];
    const dx = a[0] - o[0], dy = a[1] - o[1], dz = a[2] - o[2];
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-9) continue;
    const s = rest[i] / d;
    a[0] = o[0] + dx * s;
    a[1] = o[1] + dy * s;
    a[2] = o[2] + dz * s;
  }
}

export function step(chain, targets, dt) {
  if (!(dt > 0)) return;
  chain.time += dt;
  let n = 0;
  while (chain.time >= H - 1e-9 && n < MAX_STEPS) {
    substep(chain, targets);
    chain.time -= H;
    n++;
  }
  if (n === MAX_STEPS) chain.time = 0; // time past the last allowed step is dropped
}

export const positions = (chain) => chain.p.map((v) => [...v]);

// What to draw: the points between the last two steps, as far along as the time left over. Browsers round frame times,
// so with fixed steps some frames take no step and the next takes two; drawing in between keeps the swing smooth.
export function drawn(chain) {
  const a = Math.min(1, chain.time / H);
  return chain.p.map((v, i) => {
    const b = chain.prev[i];
    return [b[0] + (v[0] - b[0]) * a, b[1] + (v[1] - b[1]) * a, b[2] + (v[2] - b[2]) * a];
  });
}
