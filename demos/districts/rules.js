// Timing, camera and screen rules for the districts viewer. No imports: tested in Node (scripts/lib/districts-view.test.mjs).

export const INTRO_END = 22; // seconds: the intro camera stops here
export const startCamera = { az: -0.7, el: 1.05, rad: 2100, ty: 0 };

export const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

/** Buildings rise from the landmark outwards: the edge of the place starts about 3 s after the centre. */
export const riseDelay = (dist, radius) => 0.8 + (dist / radius) * 3;
/** 0 = day, 1 = night: dusk falls between 5.5 s and 10 s. */
export const skyNight = (t) => smooth(5.5, 10, t);
/** 0 = no windows lit, 1 = all lit: between 8.5 s and 11.5 s. */
export const windowsLit = (t) => smooth(8.5, 11.5, t);

/** One slow half orbit from high above down to a view that frames the landmark (lmH = its height, spire included). */
export function introCamera(t, lmH) {
  const a = smooth(0, 5.5, t), b = smooth(5.5, INTRO_END, t);
  return {
    az: startCamera.az + 0.25 * a + 2.0 * b,
    el: lerp(lerp(startCamera.el, 0.78, a), lmH > 400 ? 0.22 : 0.42, b), // shorter towers: look from higher, over the roofs
    rad: lerp(lerp(startCamera.rad, 1650, a), Math.max(900, lmH * 1.9), b),
    ty: lerp(startCamera.ty, lmH * 0.5, b),
  };
}

/** Reduced motion opens on the finished night view. */
export const initialTime = (reduceMotion) => (reduceMotion ? INTRO_END : 0);
/** Phones draw at most 1.5 device pixels per CSS pixel, other screens 2. */
export const pixelRatio = (dpr, phone) => Math.min(dpr || 1, phone ? 1.5 : 2);
/** Portrait screens see more of the place. */
export const fov = (width, height) => (width < height ? 58 : 42);
