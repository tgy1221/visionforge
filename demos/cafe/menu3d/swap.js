// Kopi Contoh menu in 3D — swapping dishes: the old one shrinks away, the new one grows in with a little settle
// (no three.js import, unit-tested). The viewer mounts the dish `step` names and scales it by `scale`.
// With reduced motion a pick swaps at once. Either way, step(dt).changed says when a frame must be drawn.
import { easeInOutCubic as ease } from '../../cafe-3d/tween.js';

const SMALLEST = 0.001; // never scale to exactly 0

export function createSwap({ outTime = 0.18, inTime = 0.42, reducedMotion = false } = {}) {
  let shown = null;
  let next = null;
  let phase = 'idle'; // 'out' | 'in' | 'idle'
  let t = 0;
  let scale = 1;
  let from = 1; // the size the dish had when it started to shrink
  let dirty = false;

  return {
    get shown() {
      return shown;
    },
    get phase() {
      return phase;
    },
    get scale() {
      return scale;
    },
    /** Pick a dish. Returns its id when it must be mounted now (the first pick, or reduced motion), else null. */
    pick(id) {
      if (id === shown && phase !== 'out') return null;
      if (shown === null || reducedMotion) {
        shown = id;
        next = null;
        phase = 'idle';
        scale = 1;
        dirty = true;
        return id;
      }
      next = id;
      if (phase !== 'out') {
        phase = 'out';
        t = 0;
        from = scale; // a dish still growing in shrinks from where it is
      }
      return null;
    },
    /** Advance by dt seconds: { mount: the id to mount now or null, changed: whether to draw }. */
    step(dt) {
      let changed = dirty;
      dirty = false;
      let mount = null;
      if (phase === 'out') {
        t += dt;
        const k = Math.min(1, t / outTime);
        scale = Math.max(SMALLEST, from * (1 - ease(k)));
        if (k >= 1) {
          shown = next;
          next = null;
          mount = shown;
          phase = 'in';
          t = 0;
          scale = SMALLEST;
        }
        changed = true;
      } else if (phase === 'in') {
        t += dt;
        const k = Math.min(1, t / inTime);
        const settle = 1 + 0.06 * Math.sin(k * Math.PI) * (1 - k);
        scale = k < 1 ? Math.max(SMALLEST, ease(k) * settle) : 1;
        if (k >= 1) phase = 'idle';
        changed = true;
      }
      return { mount, changed };
    },
  };
}
