// Kopi Contoh menu in 3D — the six dishes and how the camera frames each one (no three.js import, unit-tested).
// Units are metres: the marble tabletop is 0.44 m across. `frame` is the camera's closest spot: `distance` from
// the dish's centre, `height` above the table (their ratio is how steeply it looks down), aiming at `lookY` above
// the table. fitFrame (below) backs it off along that slope until the whole turning dish fits the box.

export const ITEMS = [
  { id: 'kopi-o', name: 'Kopi O', frame: { distance: 0.2, height: 0.094, lookY: 0.04 } },
  { id: 'kaya-toast', name: 'Kaya butter toast', frame: { distance: 0.2, height: 0.114, lookY: 0.02 } },
  { id: 'flat-white', name: 'Flat white', frame: { distance: 0.2, height: 0.105, lookY: 0.035 } },
  { id: 'half-boiled-eggs', name: 'Half-boiled eggs', frame: { distance: 0.2, height: 0.13, lookY: 0.012 } },
  { id: 'pandan-chiffon', name: 'Pandan chiffon', frame: { distance: 0.2, height: 0.1, lookY: 0.045 } },
  { id: 'iced-teh-tarik', name: 'Iced teh tarik', frame: { distance: 0.2, height: 0.081, lookY: 0.075 } },
];

const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** The id of the item with this name (case and spacing ignored), or null. */
export function itemIdFor(name) {
  const n = norm(name);
  return ITEMS.find((i) => norm(i.name) === n)?.id ?? null;
}

// ---------------------------------------------------------------- framing a turning dish
// A dish on the turntable sweeps a cylinder: `reach` (its farthest point from the turning axis) by `top`
// (its highest point above the table). The camera sits on a fixed slope (frame.height / frame.distance),
// aimed at frame.lookY; it backs off along that slope until the whole cylinder fits inside `fill` of the box.

const RIM = 48; // points sampled round each circle

/** Does every point of the turning dish land inside `fill` of the view from this camera? */
export function frameFits(view, { reach, top }, { fovDeg, aspect, fill = 1 }) {
  const tanV = Math.tan((fovDeg * Math.PI) / 360) * fill;
  const tanH = tanV * aspect;
  const cam = [0, view.height, Math.sqrt(Math.max(0, view.distance ** 2 - view.height ** 2))];
  const f = unit([0 - cam[0], view.lookY - cam[1], 0 - cam[2]]);
  const r = unit(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  for (let i = 0; i < RIM; i++) {
    const a = (i / RIM) * Math.PI * 2;
    for (const y of [0, top]) {
      const v = [Math.cos(a) * reach - cam[0], y - cam[1], Math.sin(a) * reach - cam[2]];
      const z = dot(v, f);
      if (z <= 0 || Math.abs(dot(v, r)) / z > tanH || Math.abs(dot(v, u)) / z > tanV) return false;
    }
  }
  return true;
}

/** The item's camera, moved back along its slope only as far as needed for the dish to fit. */
export function fitFrame(frame, dish, opts) {
  const at = (d) => ({ distance: d, height: frame.height * (d / frame.distance), lookY: frame.lookY });
  if (frameFits(frame, dish, opts)) return { ...frame };
  let lo = frame.distance;
  let hi = lo;
  for (let i = 0; i < 40 && !frameFits(at(hi), dish, opts); i++) {
    lo = hi;
    hi *= 1.5;
  }
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (frameFits(at(mid), dish, opts)) hi = mid;
    else lo = mid;
  }
  return at(hi);
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
