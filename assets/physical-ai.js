// Decorative hero animation for physical-ai.html: a point-cloud object being
// captured by a sweeping scan band. Plain canvas 2D, no dependencies.
// - Runs at most ~30 fps, and stops whenever the canvas is off-screen or the tab is hidden.
// - Draws a single still frame when the visitor prefers reduced motion.
// - Exposes its state as canvas[data-running] ("1" / "0") for testing; no globals.

const canvas = document.getElementById('pai-hero');
if (canvas && canvas.getContext) start(canvas);

function start(canvas) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const object = sampleBottle(2600);
  const floor = sampleFloor();
  const STILL_T = 4.6; // a moment when the scan has covered the whole object
  let width = 0;
  let height = 0;
  let onScreen = false;
  let raf = 0;
  let lastDraw = 0;
  const FRAME_MS = 1000 / 30; // decorative: no need for the display's full refresh rate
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

    const yaw = t * 0.35;
    const pitch = -0.32;
    const cy = height * 0.47;
    const cx = width * 0.5;
    const focal = Math.min(width, height * 1.25) * 0.95;
    const project = ([x, y, z]) => {
      const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
      const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
      const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
      const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
      const s = focal / (4.4 - z2);
      return [cx + x1 * s, cy - y2 * s, z2];
    };

    // Scan band sweeps bottom → top over 4 s, holds, then repeats.
    const phase = Math.min(((t % 5.5) / 4), 1);
    const scanY = -1.05 + 2.1 * phase;

    // Floor grid.
    ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.beginPath();
    for (const p of floor) {
      const [sx, sy] = project(p);
      ctx.rect(sx, sy, 1.2, 1.2);
    }
    ctx.fill();

    // Object points, batched by colour so each frame needs only a few fills.
    const batches = { pending: [], captured: [], band: [] };
    for (const p of object) {
      const d = p[1] - scanY;
      const key = Math.abs(d) < 0.06 ? 'band' : d < 0 ? 'captured' : 'pending';
      batches[key].push(project(p));
    }
    const styles = {
      pending: ['rgba(71, 85, 105, 0.55)', 1.3],
      captured: ['rgba(96, 165, 250, 0.85)', 1.6],
      band: ['rgba(196, 181, 253, 1)', 2.2],
    };
    for (const [key, pts] of Object.entries(batches)) {
      const [fill, size] = styles[key];
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (const [sx, sy] of pts) ctx.rect(sx - size / 2, sy - size / 2, size, size);
      ctx.fill();
    }

    // Scan plane outline.
    if (phase < 1) {
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      [[-0.75, -0.75], [0.75, -0.75], [0.75, 0.75], [-0.75, 0.75], [-0.75, -0.75]].forEach(([x, z], i) => {
        const [sx, sy] = project([x, scanY, z]);
        i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
      });
      ctx.stroke();
    }

    // Contact markers where the object is "held", once that height is captured.
    const contactY = -0.05;
    if (scanY > contactY) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
      ctx.lineWidth = 1.2;
      for (const angle of [0.4, 0.4 + Math.PI]) {
        const [sx, sy, z] = project([0.42 * Math.cos(angle), contactY, 0.42 * Math.sin(angle)]);
        if (z < -0.1) continue; // hide markers on the far side
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.moveTo(sx - 10, sy);
        ctx.lineTo(sx + 10, sy);
        ctx.moveTo(sx, sy - 10);
        ctx.lineTo(sx, sy + 10);
        ctx.stroke();
      }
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
}

// Points on the surface of a bottle, 2 units tall, centred on the origin.
function sampleBottle(n) {
  const radius = (y) => {
    if (y < 0.3) return 0.42;
    if (y < 0.62) {
      const u = (y - 0.3) / 0.32;
      return 0.42 - 0.27 * u * u * (3 - 2 * u);
    }
    return y < 0.9 ? 0.15 : 0.17;
  };
  const pts = [];
  while (pts.length < n) {
    const y = -1 + Math.random() * 2;
    if (Math.random() * 0.42 > radius(y)) continue; // area-weighted: fewer points where it narrows
    const a = Math.random() * Math.PI * 2;
    const r = radius(y) + (Math.random() - 0.5) * 0.01;
    pts.push([r * Math.cos(a), y, r * Math.sin(a)]);
  }
  for (let i = 0; i < n * 0.06; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.42 * Math.sqrt(Math.random());
    pts.push([r * Math.cos(a), -1, r * Math.sin(a)]);
  }
  return pts;
}

function sampleFloor() {
  const pts = [];
  for (let x = -1.6; x <= 1.601; x += 0.2) {
    for (let z = -1.6; z <= 1.601; z += 0.2) pts.push([x, -1.02, z]);
  }
  return pts;
}
