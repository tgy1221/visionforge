// Telling a tap from a drag or a pinch (no three.js import, unit-tested). A tap is one pointer pressed and
// lifted within `maxMove` px, with no other pointer down at any point during the gesture.

export function createTapGesture({ maxMove = 6 } = {}) {
  const down = new Map(); // pointerId → { x, y }
  let multi = false; // a second pointer joined this gesture

  return {
    down(id, x, y) {
      down.set(id, { x, y });
      if (down.size > 1) multi = true;
    },
    up(id, x, y) {
      const start = down.get(id);
      down.delete(id);
      const wasMulti = multi;
      if (down.size === 0) multi = false; // the gesture is over
      if (!start || wasMulti) return false;
      return Math.hypot(x - start.x, y - start.y) <= maxMove;
    },
    cancel(id) {
      down.delete(id);
      if (down.size === 0) multi = false;
    },
  };
}
