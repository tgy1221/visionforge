// One guard for taps that change shared state: a second guarded tap within `ms` is ignored, wherever it lands.
// Shared by the whole app, so a card that slides under the pointer after a tap cannot take the second click.

/** Returns allow(): true for a tap that may go ahead, false within `ms` of the last allowed one. */
export function createGuard(ms = 800, clock = () => Date.now()) {
  let last = -Infinity;
  return () => {
    const t = clock();
    if (t - last < ms) return false;
    last = t;
    return true;
  };
}
