// Kopi Contoh menu in 3D — laying loose pieces (spoon, fork) on a dish so they rest on it instead of cutting into
// it (no three.js import, unit-tested). A dish's top surface is an [r, y] profile from the middle out; y never falls.

export const SAUCER_TOP = [[0, 0.006], [0.036, 0.006], [0.05, 0.0067], [0.07, 0.012], [0.0772, 0.0145]];
export const PLATE_TOP = [[0, 0.004], [0.079, 0.004], [0.0975, 0.0108]];

/** Height of the dish's top surface at distance r from its middle (the last height past the rim). */
export function surfaceAt(profile, r) {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1];
    const [r1, y1] = profile[i];
    if (r <= r1) return y0 + ((y1 - y0) * (r - r0)) / (r1 - r0);
  }
  return profile[profile.length - 1][1];
}

/** How far to move a piece, given its points [x, y, z], up (or down) so its lowest point sits `gap` above the dish. */
export function liftToRest(points, profile, gap = 0.0002) {
  let lift = -Infinity;
  for (const [x, y, z] of points) lift = Math.max(lift, surfaceAt(profile, Math.hypot(x, z)) + gap - y);
  return lift;
}
