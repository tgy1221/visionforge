// Kopi Contoh menu in 3D — long jobs done a few rows at a time (no three.js import, unit-tested).
// The textures are painted pixel by pixel; doing a whole one at once would freeze the page for a moment while
// the visitor scrolls. The slicer runs rows until its time budget for this tick is spent, then yields.

export function createSlicer({ budgetMs = 6, now = () => performance.now(), schedule = (fn) => setTimeout(fn, 0) } = {}) {
  const queue = [];
  let waiting = false;

  function later() {
    if (waiting || !queue.length) return;
    waiting = true;
    schedule(tick);
  }

  function tick() {
    waiting = false;
    const end = now() + budgetMs;
    do {
      const job = queue[0];
      job.row(job.y++);
      if (job.y >= job.rows) {
        queue.shift();
        job.done();
      }
    } while (queue.length && now() < end);
    later();
  }

  return {
    /** Run row(0) … row(rows - 1) over the next ticks, then done(). */
    add(rows, row, done) {
      queue.push({ rows, row, done, y: 0 });
      later();
    },
    get pending() {
      return queue.length;
    },
  };
}
