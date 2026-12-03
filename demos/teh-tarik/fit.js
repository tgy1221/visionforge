// Where the pixel canvas sits on the stage (no DOM, unit-tested in scripts/teh-tarik.test.mjs). Each art pixel gets a
// whole number of device pixels, and the canvas edges land on device pixels too, so on phones at pixel ratios like
// 2.625 no art pixel is blurred or drawn twice. The diorama's bounds are centred, with room for the HUD lines.
export function fitPixels({ w, h, dpr, bounds, W, H, hud = 110 }) {
  const bw = bounds.x1 - bounds.x0, bh = bounds.y1 - bounds.y0;
  const room = Math.min((w * 0.94) / bw, Math.max(h - hud, h * 0.5) / bh);
  const scale = Math.max(1, Math.floor(room * dpr)) / dpr;
  const snap = (v) => Math.round(v * dpr) / dpr;
  return {
    scale,
    width: W * scale,
    height: H * scale,
    left: snap(w / 2 - ((bounds.x0 + bounds.x1) / 2) * scale),
    top: snap(h / 2 - ((bounds.y0 + bounds.y1) / 2) * scale),
  };
}
