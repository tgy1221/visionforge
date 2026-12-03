// Picking a quality tier per device, and a governor that trims the pixel ratio when frames run slow
// (no three.js import, unit-tested).

const TIERS = ['low', 'mid', 'high'];

export function pickTier({ isMobile, deviceMemory, cores, maxTextureSize, override } = {}) {
  if (TIERS.includes(override)) return override;
  if (isMobile) {
    const lowMemory = typeof deviceMemory === 'number' && deviceMemory <= 4;
    const fewCores = typeof cores === 'number' && cores < 6;
    return lowMemory || fewCores ? 'low' : 'mid';
  }
  return maxTextureSize >= 8192 ? 'high' : 'mid';
}

// Feed it every frame's dt. It returns a new pixel ratio only when it changes one: down 0.25 when the
// last 2 s average slower than 28 fps, up 0.25 after 4 s faster than 55 fps, never within 2 s of the
// previous change, and never outside [minDpr, maxDpr].
export function createGovernor({ minDpr = 0.75, maxDpr = 2, start = maxDpr, now = () => performance.now() } = {}) {
  const WINDOW = 2000;
  const COOL = 2000;
  const GOOD_FOR = 4000;
  let dpr = start;
  let samples = []; // { t, dt }
  let lastChange = -Infinity;
  let goodSince = null;
  const step = (v) => Math.round(v * 4) / 4;

  return {
    get dpr() {
      return dpr;
    },
    sample(dt) {
      const t = now();
      samples.push({ t, dt });
      while (samples.length && t - samples[0].t > WINDOW) samples.shift();
      if (t - lastChange < COOL) return null;
      if (t - samples[0].t < WINDOW * 0.95) return null; // need a full window
      const avg = samples.reduce((s, x) => s + x.dt, 0) / samples.length;
      if (avg > 1 / 28) {
        goodSince = null;
        if (dpr > minDpr) {
          dpr = Math.max(minDpr, step(dpr - 0.25));
          lastChange = t;
          samples = [];
          return dpr;
        }
        return null;
      }
      if (avg < 1 / 55) {
        if (goodSince === null) goodSince = samples[0].t; // good since the oldest frame in the window
        if (t - goodSince >= GOOD_FOR && dpr < maxDpr) {
          dpr = Math.min(maxDpr, step(dpr + 0.25));
          lastChange = t;
          goodSince = null;
          samples = [];
          return dpr;
        }
        return null;
      }
      goodSince = null;
      return null;
    },
  };
}

// MSAA is worth it whenever the canvas actually renders below 2× (phones capped at 1–1.5 by their tier).
export function wantsAntialias(devicePixelRatio, maxDpr) {
  return Math.min(devicePixelRatio, maxDpr) < 2;
}
