// Runs the render loop so the page knows when 3D really works (no DOM, unit-tested in scripts/rainy-night.test.mjs):
// onFirstFrame once, after the first frame that draws without an error; on any error the loop stops for good and
// onError reports it, so a visitor gets the still picture instead of a black screen.
export function guardLoop(frame, { onFirstFrame, onError }) {
  let state = 'starting';
  return (now) => {
    if (state === 'failed') return;
    try {
      frame(now);
    } catch (err) {
      state = 'failed';
      onError(err);
      return;
    }
    if (state === 'starting') {
      state = 'running';
      onFirstFrame();
    }
  };
}
