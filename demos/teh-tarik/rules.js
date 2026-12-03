// Rules of the teh tarik mini-game. No drawing and no DOM, so node can test them (scripts/teh-tarik.test.mjs).
// One round: the player holds to lift the pouring mug and lets go to lower it. A high pull aerates the tea
// (foam), a pull that is too high splashes, and a low pull just pours flat tea. The round ends when the mug is empty.

export const BAND = [0.55, 0.85];     // pull heights that make foam
export const SPLASH = 0.9;            // above this the stream splashes
export const FLOW_AT = 0.12;          // below this the mug rests and nothing pours
export const POUR = 0.2;              // share of the tea per second, scaled by the pull
export const RISE = 0.75, FALL = 1.8; // how fast the arm lifts while held, and drops when let go (per second)

const MID = (BAND[0] + BAND[1]) / 2, REACH = (BAND[1] - BAND[0]) / 2 + 0.1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const stepPull = (pull, holding, dt) => clamp(pull + (holding ? RISE : -FALL) * dt, 0, 1);
export const foamQuality = (pull) => clamp(1 - Math.abs(pull - MID) / REACH, 0, 1);

export const newRound = (best = 0) =>
  ({ phase: 'ready', pull: 0, holding: false, tea: 1, poured: 0, foam: 0, spill: 0, score: 0, best });

export const isFlowing = (s) => s.phase === 'pour' && s.pull > FLOW_AT && s.tea > 0;

export const scoreOf = ({ foam, poured, spill }) =>
  poured > 0 ? clamp(Math.round((100 * foam) / poured) - 4 * spill, 0, 100) : 0;

// pointer or key down/up. A press starts the pour, or a new round once the last one is over.
export function press(s, down) {
  if (down && s.phase === 'done') Object.assign(s, newRound(s.best));
  s.holding = down;
  if (down && s.phase === 'ready') s.phase = 'pour';
  return s;
}

// advances the round by dt seconds; returns how many splashes happened (0 or 1), for the drawing to show
export function step(s, dt, rand = Math.random) {
  s.pull = stepPull(s.pull, s.holding, dt);
  if (!isFlowing(s)) return 0;
  const amount = Math.min(s.tea, POUR * dt * (0.5 + s.pull));
  s.tea -= amount;
  s.poured += amount;
  s.foam = Math.min(s.poured, s.foam + amount * foamQuality(s.pull) * 1.15);
  let splashes = 0;
  if (s.pull > SPLASH && rand() < (s.pull - SPLASH) * 90 * dt) { splashes = 1; s.spill++; }
  if (s.tea <= 1e-9) {
    s.tea = 0;
    s.phase = 'done';
    s.score = scoreOf(s);
    s.best = Math.max(s.best, s.score);
  }
  return splashes;
}

export function statusFor(s) {
  if (s.phase === 'ready') return 'Hold to lift the mug high, let go to lower it';
  if (s.phase === 'done') {
    const drops = s.spill ? ` · ${s.spill} drop${s.spill === 1 ? '' : 's'} spilled` : '';
    return `Foam ${s.score}%${drops} · tap to pour again`;
  }
  if (s.pull > SPLASH) return 'Too high, it splashes';
  if (s.pull >= BAND[0]) return 'Good pull, the foam is rising';
  return 'Higher for foam';
}
