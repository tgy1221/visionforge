// Kopi Contoh menu in 3D — the turntable: turns on its own, follows a sideways drag, carries a flick on and
// eases it to a stop, then turns on its own again after a pause (no three.js import, unit-tested).
// With reduced motion it never moves by itself: only a drag turns the dish, and it stops when let go.
// update(dt) returns true when the angle changed, so the viewer can skip drawing frames that look the same.
// One finger turns it: grab, move and release take that pointer's id, and any other finger is ignored.

export function createSpin({ autoSpeed = 0.35, radPerPx = 0.012, resumeAfter = 2, friction = 6, reducedMotion = false, start = -0.5 } = {}) {
  let angle = start;
  let vel = 0; // rad/s left over from a flick
  let held = false;
  let owner; // the pointer that holds the dish
  let lastX = 0;
  let dragVel = 0;
  let idle = resumeAfter; // seconds since the dish last stopped; starts past the pause, so it turns at once
  let auto = 1; // 0..1: the auto-turn eases back in after a drag
  let dirty = false; // a drag moved it since the last update

  return {
    get angle() {
      return angle;
    },
    get held() {
      return held;
    },
    grab(x, id) {
      if (held && id !== owner) return;
      owner = id;
      held = true;
      lastX = x;
      vel = 0;
      dragVel = 0;
      auto = 0;
      idle = 0;
    },
    /** Returns whether the move counted (false for a finger that isn't holding the dish). */
    move(x, dt, id) {
      if (!held || id !== owner) return false;
      const d = (x - lastX) * radPerPx;
      lastX = x;
      angle += d;
      dirty = true;
      if (dt > 0) dragVel = d / dt;
      return true;
    },
    // stillFor: seconds the finger rested before lifting; a resting finger doesn't fling the dish.
    release(stillFor = 0, id) {
      if (!held || id !== owner) return;
      held = false;
      vel = reducedMotion || stillFor > 0.08 ? 0 : dragVel;
      idle = 0;
    },
    update(dt) {
      let changed = dirty;
      dirty = false;
      if (held) return changed;
      if (vel !== 0) {
        angle += vel * dt;
        vel *= Math.exp(-friction * dt);
        if (Math.abs(vel) < 0.01) vel = 0;
        changed = true;
      }
      if (reducedMotion || vel !== 0) return changed;
      idle += dt;
      if (idle >= resumeAfter) {
        auto = Math.min(1, auto + dt / 0.8);
        angle += autoSpeed * auto * dt;
        changed = true;
      }
      return changed;
    },
  };
}
