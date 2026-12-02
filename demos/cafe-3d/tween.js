// Camera maths and a tiny tweener (no three.js import, unit-tested).

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Keep a view {azimuthDeg, polarDeg, distance} inside the CAMERA limits.
export function clampView(view, C) {
  return {
    azimuthDeg: clamp(view.azimuthDeg, C.minAzimuthDeg, C.maxAzimuthDeg),
    polarDeg: clamp(view.polarDeg, C.minPolarDeg, C.maxPolarDeg),
    distance: clamp(view.distance, C.minDistance, C.maxDistance),
  };
}

// A view on a sphere around `target`: azimuth 0 looks from +z, positive turns toward +x; polar 0 is overhead.
export function viewToPosition({ azimuthDeg, polarDeg, distance }, target) {
  const a = (azimuthDeg * Math.PI) / 180;
  const p = (polarDeg * Math.PI) / 180;
  return [target[0] + distance * Math.sin(p) * Math.sin(a), target[1] + distance * Math.cos(p), target[2] + distance * Math.sin(p) * Math.cos(a)];
}

const blend = (a, b, k) => {
  if (typeof a === 'number') return a + (b - a) * k;
  if (Array.isArray(a)) return a.map((v, i) => blend(v, b[i], k));
  const out = {};
  for (const key of Object.keys(a)) out[key] = blend(a[key], b[key], k);
  return out;
};

// One tween at a time: to() cancels whatever is running (its promise resolves 'cancelled'), so the last
// request always wins. Drive it by calling update() every frame.
export function createTweener({ now = () => performance.now(), ease = easeInOutCubic } = {}) {
  let job = null;
  const end = (result) => {
    if (!job) return;
    const j = job;
    job = null;
    j.resolve(result);
  };
  return {
    get busy() {
      return job !== null;
    },
    to(from, to, seconds, onUpdate) {
      end('cancelled');
      return new Promise((resolve) => {
        job = { from, to, ms: Math.max(1, seconds * 1000), start: now(), onUpdate, resolve };
        if (seconds <= 0) {
          onUpdate(to, 1);
          end('done');
        }
      });
    },
    cancel() {
      end('cancelled');
    },
    update() {
      if (!job) return;
      const t = Math.min(1, (now() - job.start) / job.ms);
      const k = ease(t);
      job.onUpdate(t === 1 ? job.to : blend(job.from, job.to, k), k);
      if (t === 1) end('done');
    },
  };
}

// How much further back the camera sits on tall (portrait) screens so the shop still fits across:
// 1 at landscape, up to 1.6 on a phone held upright.
export function aspectScale(aspect, ref = 1.3) {
  return Math.min(1.6, Math.max(1, Math.pow(ref / aspect, 0.6)));
}
