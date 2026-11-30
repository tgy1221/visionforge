// Viewfinder scene: a point-cloud object being captured by a sweeping scan band,
// seen through a camera viewfinder. Plain canvas 2D; maths in ./scene-core.js.
// Mounts every <canvas data-scene="home|physical|nosignal">.
// - Runs at most ~30 fps, and stops whenever the canvas is off-screen or the tab is hidden.
// - Draws one still, fully scanned frame when the visitor prefers reduced motion.
// - Exposes its state as canvas[data-running] ("1" / "0") for testing; no globals.
import { rng, sampleFloor, scanHeight, STILL_T, timecode, projector, bounds, isDetected, PRESETS } from './scene-core.js';

const EMBER = '#FF5B1F';
const BONE = 'rgba(242, 240, 235, 0.85)';
const COLOURS = {
  grid: 'rgba(242, 240, 235, 0.14)',
  pending: 'rgba(120, 116, 108, 0.45)',
  captured: BONE,
  band: EMBER,
};
const SIZES = { pending: 1.3, captured: 1.6, band: 2.2 };
const MONO = '"JetBrains Mono", ui-monospace, monospace';
const FRAME_MS = 1000 / 30; // decorative: no need for the display's full refresh rate

export function mountScene(canvas, presetName) {
  const preset = PRESETS[presetName];
  if (!preset || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const rand = rng(1); // fixed seed: the same scene on every visit
  const groups = preset.groups.map((g) => {
    const pts = g.sample(rand);
    return { label: g.label, pts, top: pts.reduce((m, p) => Math.max(m, p[1]), -Infinity) };
  });
  const floor = sampleFloor(preset.floor);
  let width = 0;
  let height = 0;
  let onScreen = false;
  let raf = 0;
  let lastDraw = 0;
  const t0 = performance.now();

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(raf ? (performance.now() - t0) / 1000 : STILL_T);
  }

  function frame(now) {
    if (now - lastDraw >= FRAME_MS - 1) {
      lastDraw = now;
      draw((now - t0) / 1000);
    }
    raf = requestAnimationFrame(frame);
  }

  function update() {
    const run = onScreen && !document.hidden && !reducedMotion.matches;
    if (run && !raf) raf = requestAnimationFrame(frame);
    if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (!run) draw(STILL_T);
    canvas.dataset.running = run ? '1' : '0';
  }

  function draw(t) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const narrow = width < 700 && preset.layout.narrow;
    const L = narrow ? { ...preset.layout, ...preset.layout.narrow } : preset.layout;
    const project = projector({
      width,
      height,
      yaw: 0.5 + t * 0.25,
      pitch: -0.34,
      dist: L.dist,
      zoom: L.zoom,
      cx: width * L.cxF,
      cy: height * L.cyF,
    });
    const scanY = scanHeight(t);

    ctx.fillStyle = COLOURS.grid;
    ctx.beginPath();
    for (const p of floor) {
      const [sx, sy] = project(p);
      ctx.rect(sx, sy, 1.2, 1.2);
    }
    ctx.fill();

    // Object points, batched by colour so each frame needs only a few fills.
    const batches = { pending: [], captured: [], band: [] };
    const projected = groups.map((g) =>
      g.pts.map((p) => {
        const s = project(p);
        const d = p[1] - scanY;
        batches[Math.abs(d) < 0.05 ? 'band' : d < 0 ? 'captured' : 'pending'].push(s);
        return s;
      }),
    );
    for (const [key, pts] of Object.entries(batches)) {
      const size = SIZES[key];
      ctx.fillStyle = COLOURS[key];
      ctx.beginPath();
      for (const [sx, sy] of pts) ctx.rect(sx - size / 2, sy - size / 2, size, size);
      ctx.fill();
    }

    if (preset.detections) {
      groups.forEach((g, i) => {
        if (isDetected(g, scanY)) detection(bounds(projected[i]), g.label);
      });
    }
    if (preset.contacts) contacts(project, scanY);
    if (preset.viewfinder) viewfinder(t);
    if (preset.label) {
      ctx.font = `500 12px ${MONO}`;
      ctx.fillStyle = BONE;
      ctx.textAlign = 'center';
      ctx.fillText(preset.label, width / 2, height * 0.42);
      ctx.textAlign = 'left';
    }
  }

  function corners(x0, y0, x1, y1, len) {
    ctx.moveTo(x0, y0 + len);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0 + len, y0);
    ctx.moveTo(x1 - len, y0);
    ctx.lineTo(x1, y0);
    ctx.lineTo(x1, y0 + len);
    ctx.moveTo(x1, y1 - len);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x1 - len, y1);
    ctx.moveTo(x0 + len, y1);
    ctx.lineTo(x0, y1);
    ctx.lineTo(x0, y1 - len);
  }

  function detection([x0, y0, x1, y1], label) {
    const pad = 10;
    ctx.strokeStyle = EMBER;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    corners(x0 - pad, y0 - pad, x1 + pad, y1 + pad, 12);
    ctx.stroke();
    ctx.font = `500 10px ${MONO}`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = EMBER;
    ctx.fillRect(x0 - pad, y0 - pad - 17, tw + 10, 15);
    ctx.fillStyle = '#0B0B0C';
    ctx.fillText(label, x0 - pad + 5, y0 - pad - 6);
  }

  // Contact markers where the object is "held", once that height is captured.
  function contacts(project, scanY) {
    const contactY = -0.05;
    if (scanY <= contactY) return;
    ctx.strokeStyle = EMBER;
    ctx.lineWidth = 1.2;
    for (const angle of [0.4, 0.4 + Math.PI]) {
      const [sx, sy, depth] = project([0.42 * Math.cos(angle), contactY, 0.42 * Math.sin(angle)]);
      if (depth < -0.1) continue; // hide markers on the far side
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.moveTo(sx - 10, sy);
      ctx.lineTo(sx + 10, sy);
      ctx.moveTo(sx, sy - 10);
      ctx.lineTo(sx, sy + 10);
      ctx.stroke();
    }
  }

  function viewfinder(t) {
    const inset = width < 480 ? 14 : 24;
    ctx.strokeStyle = 'rgba(242, 240, 235, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    corners(inset, inset, width - inset, height - inset, 22);
    ctx.stroke();
    ctx.font = `500 11px ${MONO}`;
    ctx.fillStyle = 'rgba(242, 240, 235, 0.7)';
    const top = inset + 22;
    ctx.fillText(`REC  ${timecode(t)}`, inset + 34, top);
    ctx.textAlign = 'right';
    ctx.fillText(width < 480 ? 'CAM 01 · 4D' : 'CAM 01 · 4D · 30 FPS', width - inset - 20, top);
    ctx.textAlign = 'left';
    if (reducedMotion.matches || Math.floor(t * 2) % 2 === 0) {
      ctx.fillStyle = EMBER;
      ctx.beginPath();
      ctx.arc(inset + 24, top - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pixel density can change without a size change (window moved to another
  // screen, browser zoom). This query matches only the current density, so it
  // fires once on change; re-arm it for the new density each time.
  const watchDensity = () => {
    matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        resize();
        watchDensity();
      },
      { once: true },
    );
  };
  watchDensity();

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver((entries) => {
    // Use the newest entry: a fast scroll can deliver "enter" and "leave" together.
    onScreen = entries[entries.length - 1].isIntersecting;
    update();
  }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  reducedMotion.addEventListener('change', update);
  // Still frames are drawn once; redraw when the mono font arrives.
  document.fonts?.ready.then(() => {
    if (!raf) draw(STILL_T);
  });
}

for (const canvas of document.querySelectorAll('canvas[data-scene]')) mountScene(canvas, canvas.dataset.scene);
