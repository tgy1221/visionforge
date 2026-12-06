// Starts the 3D sorting scene once the page already works (ui.js never needs it). The head script has decided whether
// 3D can run here (html.has-3d); from here on, any failure puts the plain page back through __noScene().
// Test switches: ?3d=off (read by the head script), ?quality=low|mid|high, ?motion=reduce.
import { onThreshold, openBoard } from './ui.js';
import { BOARDS } from './boards.js';

const params = new URLSearchParams(location.search);

async function start() {
  const reduceMotion = params.get('motion') === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let scene = null, stop = null;
  const shutdown = () => {
    stop?.();
    scene?.dispose();
  };
  const canvas = document.getElementById('scene-canvas');
  try {
    if (reduceMotion) canvas.style.transition = 'none'; // no fade either: the CSS fade follows only the media query
    const { createSortScene } = await import('./scene3d.js');
    if (window.__scene3d === 'off') return; // the 15 s watchdog gave up while three.js was loading
    scene = createSortScene({
      canvas,
      boards: BOARDS,
      threshold: Number(document.getElementById('threshold').value), // the browser may have kept a moved slider
      gpu: window.__gl,
      quality: params.get('quality'),
      reduceMotion,
      onFirstFrame() {
        if (window.__scene3d === 'off') return shutdown(); // too late: the watchdog already put the plain page back
        document.getElementById('scene').classList.add('ready');
        window.__scene3d = 'on';
      },
      onError(err) {
        window.__noScene('lost', err);
        shutdown();
      },
      onPick: (id) => openBoard(id, { fromScene: true }),
    });
  } catch (err) {
    window.__noScene('none', err); // three.js or the scene's code did not load or start
    shutdown();
    return;
  }
  if (window.__scene3d === 'off') return shutdown(); // it failed while being built
  stop = onThreshold((t) => scene.setThreshold(t));
  // for checking in a browser: the scene's tier and frame count, and which tray each board is really in
  window.__inspect3d = {
    get stats() {
      return scene.stats;
    },
    trays() {
      return scene.trays();
    },
  };
}

if (document.documentElement.classList.contains('has-3d')) start();
