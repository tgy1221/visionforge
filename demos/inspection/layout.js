// Pure scene maths (no DOM, no three.js) for the 3D sorting scene: tray slots, moves, signs, picking, camera fit.
export const COLS = 6;
export const ROWS = 4;
export const PITCH = { x: 1, z: 0.8 };
export const BOARD = { w: 0.8, d: 0.6, h: 0.06 };
export const TRAY_X = { people: -3.7, cleared: 3.7 };
export const TRAY_Z = 1.2;
export const MOVE_MS = 450;
export const MOVE_STAGGER_MS = 30;
export const INTRO_STEP_MS = 90;
export const INTRO_RIDE_MS = 1000;
export const TAP_RADIUS_PX = 24;

/** Every board's tray at a threshold, in score order (rank 0 = highest score). */
export function placement(boards, threshold) {
  const t = Number(threshold);
  return [...boards].sort((a, b) => b.score - a.score).map((b, rank) => {
    const tray = b.score >= t ? 'people' : 'cleared';
    return { id: b.id, rank, tray, missed: tray === 'cleared' && b.truth === 'real' };
  });
}

export function slotXZ(rank) {
  const col = rank % COLS, row = Math.floor(rank / COLS);
  return { x: (col - (COLS - 1) / 2) * PITCH.x, z: (row - (ROWS - 1) / 2) * PITCH.z };
}

export function boardXZ(tray, rank) {
  const s = slotXZ(rank);
  return { x: TRAY_X[tray] + s.x, z: TRAY_Z + s.z };
}

/** Boards whose tray differs between two thresholds, in rank order, staggered. */
export function moves(boards, from, to) {
  const a = placement(boards, from), b = new Map(placement(boards, to).map((p) => [p.id, p]));
  return a.filter((p) => b.get(p.id).tray !== p.tray)
    .map((p, i) => ({ id: p.id, rank: p.rank, from: p.tray, to: b.get(p.id).tray, delay: i * MOVE_STAGGER_MS }));
}

export function introSchedule(boards) {
  return boards.map((b, i) => ({ id: b.id, delay: i * INTRO_STEP_MS }));
}

export function signText(tray, n) {
  return `${tray === 'people' ? 'To people' : 'Cleared'} · ${n}`;
}

export function pickNearest(points, x, y, radius) {
  let best = null, bestD = Infinity;
  for (const p of points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d <= radius && d < bestD) { best = p.id; bestD = d; }
  }
  return best;
}

// ease: default is a smoothstep (starts and ends at rest); 'out' starts at speed and settles (for boards leaving the belt)
export function arcPoint(a, b, p, height, ease) {
  const c = Math.min(1, Math.max(0, p));
  const e = ease === 'out' ? 1 - (1 - c) ** 2 : c * c * (3 - 2 * c);
  return {
    x: a.x + (b.x - a.x) * e,
    y: a.y + (b.y - a.y) * e + height * 4 * e * (1 - e),
    z: a.z + (b.z - a.z) * e,
  };
}

export function fitDistance(aspect, halfWidth, fovDeg) {
  return halfWidth / (Math.tan(fovDeg * Math.PI / 360) * aspect);
}
