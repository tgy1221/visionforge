// Kopi Contoh in 3D — the corner shophouse, its closed neighbour, the five-foot way, the drain and the
// street, all on a wooden diorama base. Static parts are merged into one mesh per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Levels and lines (metres). See the plan's scene conventions.
export const FLOOR = 0.2; // walkway and café floor, above the street
export const TOP = FLOOR + 3.6; // ground-floor ceiling
export const EAVE = TOP + 3.2; // top of the upper floor
const FRONT = 1.8; // upper-floor front face, over the five-foot way
const BACK = -8.2;
const PITCH = (24 * Math.PI) / 180;
const RIDGE_Z = (FRONT + BACK) / 2;
const RIDGE = EAVE + (FRONT - RIDGE_Z) * Math.tan(PITCH);
const EDGE = { x0: -9.9, x1: 9.9, z0: -9.5, z1: 9.7 }; // diorama base
const DRAIN = { front: [1.8, 2.35], side: [4.6, 5.15] };
const DEPTH = -0.36; // drain floor and ground slab bottom

function box(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

// Box-projected UVs in metres: floors use (x, −z), walls facing ±x use (∓z, y), walls facing ±z use (±x, y).
// `origin` shifts the mapping, e.g. so a wall texture's bottom edge sits on the floor line.
function projectUV(geo, span, origin = [0, 0, 0]) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) - origin[0];
    const y = p.getY(i) - origin[1];
    const z = p.getZ(i) - origin[2];
    const nx = n.getX(i);
    const ny = n.getY(i);
    const nz = n.getZ(i);
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);
    let u;
    let v;
    if (ay >= ax && ay >= az) {
      u = x;
      v = -z;
    } else if (ax >= az) {
      u = nx > 0 ? -z : z;
      v = y;
    } else {
      u = nz > 0 ? x : -x;
      v = y;
    }
    uv[i * 2] = u / span[0];
    uv[i * 2 + 1] = v / span[1];
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// Collects geometry per material, then merges each material's pieces into a single mesh.
class Kit {
  constructor(mats) {
    this.mats = mats;
    this.parts = new Map();
  }
  add(mat, geos, uv) {
    for (const g0 of [].concat(geos)) {
      let g = g0.index ? g0.toNonIndexed() : g0;
      if (uv) projectUV(g, uv.span, uv.origin);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      g.clearGroups();
      if (!this.parts.has(mat)) this.parts.set(mat, []);
      this.parts.get(mat).push(g);
    }
  }
  build(group, { noShadow = [] } = {}) {
    for (const [name, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), this.mats[name]);
      mesh.name = name;
      mesh.castShadow = !noShadow.includes(name);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      list.forEach((g) => g.dispose());
    }
  }
}

// A wall with a row of window openings: it runs along `axis` ('x' = faces ±z, 'z' = faces ±x) between
// `from` and `to`, is `t0..t1` thick on the other axis, and spans y0..y1.
function wallWithWindows({ axis, from, to, t0, t1, y0, y1, wins, winW, winY0, winY1 }) {
  const mk = (a0, a1, b0, b1) => (axis === 'x' ? box(a0, a1, b0, b1, t0, t1) : box(t0, t1, b0, b1, a0, a1));
  const out = [mk(from, to, y0, winY0), mk(from, to, winY1, y1)];
  let a = from;
  for (const c of [...wins].sort((p, q) => p - q)) {
    out.push(mk(a, c - winW / 2, winY0, winY1));
    a = c + winW / 2;
  }
  out.push(mk(a, to, winY0, winY1));
  return out;
}

// Closed louvred shutters in a window opening, set back from the wall face, with a sill and a head.
function windowSet(kit, { axis, c, face, sign, winW, winY0, winY1 }) {
  const h = winY1 - winY0;
  const plane = new THREE.PlaneGeometry(winW, h);
  if (axis === 'x') {
    if (sign < 0) plane.rotateY(Math.PI);
    plane.translate(c, (winY0 + winY1) / 2, face - 0.12 * sign);
    kit.add('shutter', plane);
    kit.add('trim', [
      box(c - winW / 2 - 0.1, c + winW / 2 + 0.1, winY0 - 0.08, winY0, Math.min(face - 0.2 * sign, face + 0.1 * sign), Math.max(face - 0.2 * sign, face + 0.1 * sign)),
      box(c - winW / 2 - 0.08, c + winW / 2 + 0.08, winY1, winY1 + 0.1, Math.min(face, face + 0.06 * sign), Math.max(face, face + 0.06 * sign)),
    ]);
  } else {
    plane.rotateY((sign * Math.PI) / 2);
    plane.translate(face - 0.12 * sign, (winY0 + winY1) / 2, c);
    kit.add('shutter', plane);
    kit.add('trim', [
      box(Math.min(face - 0.2 * sign, face + 0.1 * sign), Math.max(face - 0.2 * sign, face + 0.1 * sign), winY0 - 0.08, winY0, c - winW / 2 - 0.1, c + winW / 2 + 0.1),
      box(Math.min(face, face + 0.06 * sign), Math.max(face, face + 0.06 * sign), winY1, winY1 + 0.1, c - winW / 2 - 0.08, c + winW / 2 + 0.08),
    ]);
  }
}

// A gable end: a triangle of wall in the y–z plane at x = x0..x1.
function gable(x0, x1) {
  const s = new THREE.Shape();
  s.moveTo(BACK, EAVE);
  s.lineTo(FRONT, EAVE);
  s.lineTo(RIDGE_Z, RIDGE);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false });
  // Shape is drawn in (x = z, y = y); turn it so its depth runs along world x.
  g.rotateY(-Math.PI / 2);
  g.translate(x1, 0, 0);
  g.computeVertexNormals();
  return g;
}

// Folded timber doors: a zig-zag stack of panels standing against a pier.
function doorStack(kit, { x, z, along, dir, panels = 4 }) {
  const w = 0.42;
  const h = TOP - 0.45 - FLOOR;
  for (let i = 0; i < panels; i++) {
    const g = new THREE.BoxGeometry(w, h, 0.04);
    const ang = (i % 2 ? -1 : 1) * 1.25;
    g.translate(w / 2, h / 2, 0);
    g.rotateY(ang);
    const off = i * 0.13;
    if (along === 'x') g.translate(x + dir * off, FLOOR, z + 0.02 + (i % 2) * 0.01);
    else {
      g.rotateY(Math.PI / 2);
      g.translate(x - 0.02, FLOOR, z + dir * off);
    }
    kit.add('doorPaint', g, { span: [1.5, 1.5] });
  }
}

export function createBuilding(mats) {
  const group = new THREE.Group();
  group.name = 'building';
  const kit = new Kit(mats);
  const wall = { span: [3.6, 3.6], origin: [0, FLOOR, 0] };
  const upper = { span: [3.2, 3.2], origin: [0, TOP, 0] };
  const pier = { span: [1.6, 3.6], origin: [0, FLOOR, 0] };

  // ---------- diorama base, ground, drains, street ----------
  kit.add('plinth', box(EDGE.x0, EDGE.x1, DEPTH - 0.75, DEPTH - 0.03, EDGE.z0, EDGE.z1), { span: [1.5, 1.5] });
  kit.add('brass', box(EDGE.x0 - 0.02, EDGE.x1 + 0.02, DEPTH - 0.06, DEPTH, EDGE.z0 - 0.02, EDGE.z1 + 0.02));
  // Pavement slab: five-foot way, side pavement and back lane, under both units.
  kit.add('walkway', box(EDGE.x0, DRAIN.side[0], DEPTH, FLOOR, EDGE.z0, DRAIN.front[0]), { span: [2, 2] });
  // Roads.
  kit.add('asphalt', [
    box(EDGE.x0, EDGE.x1, DEPTH, 0, DRAIN.front[1], EDGE.z1),
    box(DRAIN.side[1], EDGE.x1, DEPTH, 0, EDGE.z0, DRAIN.front[1]),
  ], { span: [4, 4] });
  // Kerbs (concrete faces and top edges) and the open monsoon drain.
  kit.add('concrete', [
    box(EDGE.x0, DRAIN.side[0], DEPTH, FLOOR + 0.004, DRAIN.front[0] - 0.08, DRAIN.front[0]),
    box(DRAIN.side[0] - 0.08, DRAIN.side[0], DEPTH, FLOOR + 0.004, EDGE.z0, DRAIN.front[0]),
    box(EDGE.x0, DRAIN.side[1] + 0.08, DEPTH, 0.004, DRAIN.front[1], DRAIN.front[1] + 0.08),
    box(DRAIN.side[1], DRAIN.side[1] + 0.08, DEPTH, 0.004, EDGE.z0, DRAIN.front[1]),
    box(EDGE.x0, DRAIN.side[1], DEPTH - 0.03, DEPTH + 0.04, DRAIN.front[0], DRAIN.front[1]),
    box(DRAIN.side[0], DRAIN.side[1], DEPTH - 0.03, DEPTH + 0.04, EDGE.z0, DRAIN.front[0]),
    // Slab covers bridging the drain at the café's front step and at the corner.
    box(-0.9, 0.8, -0.08, 0.002, DRAIN.front[0], DRAIN.front[1]),
    box(DRAIN.side[0], DRAIN.side[1], -0.08, 0.002, -1.6, -0.2),
  ], { span: [1.2, 1.2] });
  const water = [
    new THREE.PlaneGeometry(DRAIN.side[1] - EDGE.x0, DRAIN.front[1] - DRAIN.front[0]).rotateX(-Math.PI / 2).translate((EDGE.x0 + DRAIN.side[1]) / 2, DEPTH + 0.1, (DRAIN.front[0] + DRAIN.front[1]) / 2),
    new THREE.PlaneGeometry(DRAIN.side[1] - DRAIN.side[0], DRAIN.front[0] - EDGE.z0).rotateX(-Math.PI / 2).translate((DRAIN.side[0] + DRAIN.side[1]) / 2, DEPTH + 0.1, (EDGE.z0 + DRAIN.front[0]) / 2),
  ];
  kit.add('water', water, { span: [1, 1] });
  // Road markings: a double yellow line along both kerbs, white dashes down the middle.
  const mark = (x0, x1, z0, z1) => new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.004, (z0 + z1) / 2);
  kit.add('paintYellow', [
    mark(EDGE.x0, DRAIN.side[1] + 0.2, 2.55, 2.63),
    mark(EDGE.x0, DRAIN.side[1] + 0.32, 2.7, 2.78),
    mark(5.35, 5.43, EDGE.z0, 2.55),
    mark(5.5, 5.58, EDGE.z0, 2.7),
  ], { span: [1, 1] });
  const dashes = [];
  for (let x = EDGE.x0 + 0.4; x < EDGE.x1 - 1; x += 2.6) dashes.push(mark(x, x + 1.3, 6.05, 6.17));
  for (let z = EDGE.z0 + 0.4; z < 1.2; z += 2.6) dashes.push(mark(7.45, 7.57, z, z + 1.3));
  kit.add('paintWhite', dashes, { span: [1, 1] });

  // ---------- the café (corner unit, x −3…3) ----------
  // Interior walls: back wall with a kitchen doorway, the party wall on the left.
  kit.add('plaster', [
    box(-3.2, 0.9, FLOOR, TOP, BACK, BACK + 0.2),
    box(1.9, 3.0, FLOOR, TOP, BACK, BACK + 0.2),
    box(0.9, 1.9, FLOOR + 2.35, TOP, BACK, BACK + 0.2),
    box(-3.2, -3.0, FLOOR, TOP, BACK, 0),
    // Lintels over the open front and side.
    box(-3.2, 3.0, TOP - 0.38, TOP, -0.22, 0),
    box(2.8, 3.0, TOP - 0.38, TOP, BACK, FRONT),
  ], wall);
  kit.add('dark', box(0.9, 1.9, FLOOR, FLOOR + 2.35, BACK - 0.05, BACK + 0.02));
  const curtain = new THREE.PlaneGeometry(1.0, 1.25, 8, 1);
  const cp = curtain.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 18) * 0.025);
  curtain.computeVertexNormals();
  curtain.translate(1.4, FLOOR + 2.35 - 0.625, BACK + 0.24);
  kit.add('curtain', curtain, { span: [1, 1] });
  // Piers: front-left (party wall end), and three down the open side.
  kit.add('column', [
    box(-3.2, -2.85, FLOOR, TOP - 0.38, -0.35, 0),
    box(2.62, 3.0, FLOOR, TOP - 0.38, -0.38, 0),
    box(2.62, 3.0, FLOOR, TOP - 0.38, -4.2, -3.82),
    box(2.62, 3.0, FLOOR, TOP - 0.38, BACK, BACK + 0.38),
  ], pier);
  // Floor tiles.
  kit.add('floor', new THREE.PlaneGeometry(6, 8).rotateX(-Math.PI / 2).translate(0, FLOOR + 0.004, -4), { span: [1.2, 1.2] });
  // Timber ceiling with joists.
  kit.add('ceilingWood', new THREE.PlaneGeometry(6, 8.2).rotateX(Math.PI / 2).translate(0, TOP - 0.01, -4.1), { span: [1.5, 1.5] });
  const joists = [];
  for (let z = -7.6; z < 0; z += 0.85) joists.push(box(-3.0, 2.8, TOP - 0.2, TOP - 0.01, z - 0.05, z + 0.05));
  kit.add('ceilingWood', joists, { span: [1.5, 1.5] });
  // Folded doors at the open front and the two side openings.
  doorStack(kit, { x: -2.83, z: 0, along: 'x', dir: 1 });
  doorStack(kit, { x: 2.0, z: 0, along: 'x', dir: 1, panels: 3 });
  doorStack(kit, { x: 2.82, z: -0.4, along: 'z', dir: -1, panels: 3 });
  doorStack(kit, { x: 2.82, z: -4.25, along: 'z', dir: -1, panels: 3 });

  // ---------- upper floor ----------
  const winW = 1.1;
  const winY0 = TOP + 0.65;
  const winY1 = TOP + 2.65;
  const frontWins = [-1.9, 0, 1.9];
  const sideWins = [-6.2, -3.2, -0.2];
  kit.add('plasterUpper', [
    ...wallWithWindows({ axis: 'x', from: -3.1, to: 3.0, t0: FRONT - 0.2, t1: FRONT, y0: TOP, y1: EAVE, wins: frontWins, winW, winY0, winY1 }),
    ...wallWithWindows({ axis: 'z', from: BACK, to: FRONT, t0: 2.8, t1: 3.0, y0: TOP, y1: EAVE, wins: sideWins, winW, winY0, winY1 }),
    box(-3.1, 3.0, TOP, EAVE, BACK, BACK + 0.2),
    gable(2.8, 3.0),
  ], upper);
  for (const c of frontWins) windowSet(kit, { axis: 'x', c, face: FRONT, sign: 1, winW, winY0, winY1 });
  for (const c of sideWins) windowSet(kit, { axis: 'z', c, face: 3.0, sign: 1, winW, winY0, winY1 });
  // A round vent in the gable.
  kit.add('dark', new THREE.CircleGeometry(0.28, 24).rotateY(Math.PI / 2).translate(3.006, EAVE + 1.05, RIDGE_Z));
  kit.add('trim', new THREE.TorusGeometry(0.31, 0.04, 6, 24).rotateY(Math.PI / 2).translate(3.01, EAVE + 1.05, RIDGE_Z));
  // String course under the windows and a stepped cornice under the eaves, front and side.
  kit.add('trim', [
    box(-3.1, 3.08, TOP, TOP + 0.12, FRONT - 0.2, FRONT + 0.07),
    box(2.8, 3.08, TOP, TOP + 0.12, BACK, FRONT + 0.07),
    box(-3.1, 3.12, EAVE - 0.3, EAVE - 0.14, FRONT - 0.2, FRONT + 0.12),
    box(-3.1, 3.2, EAVE - 0.14, EAVE, FRONT - 0.2, FRONT + 0.2),
    box(2.8, 3.12, EAVE - 0.3, EAVE - 0.14, BACK, FRONT + 0.12),
    box(2.8, 3.2, EAVE - 0.14, EAVE, BACK, FRONT + 0.2),
  ], { span: [1, 1] });

  // ---------- the closed neighbour (x −9…−3) ----------
  const nx0 = -9.0;
  const nx1 = -3.1;
  kit.add('plaster', [
    box(nx0, nx0 + 0.35, FLOOR, TOP, -0.35, 0),
    box(nx0, nx1, TOP - 0.38, TOP, -0.22, 0),
    box(nx0 - 0.2, nx0, FLOOR, TOP, BACK, 0),
  ], wall);
  kit.add('doorPaint', box(nx0 + 0.35, -3.2, FLOOR, TOP - 0.38, -0.14, -0.06), { span: [1.5, 1.5] });
  const nWins = [-7.95, -6.05, -4.15];
  kit.add('neighbourUpper', [
    ...wallWithWindows({ axis: 'x', from: nx0, to: nx1, t0: FRONT - 0.2, t1: FRONT, y0: TOP, y1: EAVE, wins: nWins, winW, winY0, winY1 }),
    box(nx0 - 0.2, nx0, TOP, EAVE, BACK, FRONT),
    gable(nx0 - 0.2, nx0),
  ], upper);
  for (const c of nWins) windowSet(kit, { axis: 'x', c, face: FRONT, sign: 1, winW, winY0, winY1 });
  kit.add('trim', [
    box(nx0 - 0.08, nx1, TOP, TOP + 0.12, FRONT - 0.2, FRONT + 0.07),
    box(nx0 - 0.12, nx1, EAVE - 0.3, EAVE - 0.14, FRONT - 0.2, FRONT + 0.12),
    box(nx0 - 0.2, nx1, EAVE - 0.14, EAVE, FRONT - 0.2, FRONT + 0.2),
  ], { span: [1, 1] });

  // ---------- five-foot way: columns and soffit ----------
  kit.add('column', [
    box(-8.98, -8.62, FLOOR, TOP, FRONT - 0.36, FRONT),
    box(-3.23, -2.87, FLOOR, TOP, FRONT - 0.36, FRONT),
    box(2.64, 3.0, FLOOR, TOP, FRONT - 0.36, FRONT),
  ], pier);
  kit.add('soffit', new THREE.PlaneGeometry(3.0 - nx0, FRONT).rotateX(Math.PI / 2).translate((3.0 + nx0) / 2, TOP - 0.002, FRONT / 2), { span: [1, 1] });

  // ---------- roof: one pitched clay roof over both units, ridge along x ----------
  const run = FRONT - RIDGE_Z + 0.5;
  const len = run / Math.cos(PITCH);
  const roofX0 = nx0 - 0.55;
  const roofX1 = 3.35;
  const slope = (side) => {
    const g = new THREE.BoxGeometry(roofX1 - roofX0, 0.12, len);
    g.rotateX(side * PITCH);
    const yc = RIDGE - (run / 2) * Math.tan(PITCH) + 0.06 / Math.cos(PITCH);
    g.translate((roofX0 + roofX1) / 2, yc, side > 0 ? RIDGE_Z + run / 2 : RIDGE_Z - run / 2);
    return g;
  };
  kit.add('roof', [slope(1), slope(-1)], { span: [2, 1.5] });
  kit.add('roof', new THREE.CylinderGeometry(0.13, 0.13, roofX1 - roofX0, 10).rotateZ(Math.PI / 2).translate((roofX0 + roofX1) / 2, RIDGE + 0.1, RIDGE_Z), { span: [2, 1.5] });
  // Fascia boards along the eaves.
  const eaveY = RIDGE - run * Math.tan(PITCH);
  kit.add('doorPaint', [
    box(roofX0, roofX1, eaveY - 0.12, eaveY + 0.06, FRONT + 0.48, FRONT + 0.52),
    box(roofX0, roofX1, eaveY - 0.12, eaveY + 0.06, BACK - 0.52, BACK - 0.48),
  ], { span: [1.5, 1.5] });

  // ---------- shop sign over the five-foot way ----------
  const sign = new THREE.PlaneGeometry(2.4, 0.6).translate(0, TOP + 0.36, FRONT + 0.075);
  kit.add('sign', sign);
  kit.add('doorPaint', box(-1.28, 1.28, TOP + 0.02, TOP + 0.7, FRONT + 0.02, FRONT + 0.07), { span: [1.5, 1.5] });

  // ---------- lantern at the corner and the street lamp ----------
  const lanternPos = new THREE.Vector3(2.35, TOP - 0.75, 1.25);
  const lanternGeo = new THREE.SphereGeometry(0.2, 20, 14).scale(1, 1.25, 1).translate(lanternPos.x, lanternPos.y, lanternPos.z);
  kit.add('lantern', lanternGeo, { span: [1, 1] });
  kit.add('brass', [
    new THREE.CylinderGeometry(0.12, 0.12, 0.05, 14).translate(lanternPos.x, lanternPos.y + 0.25, lanternPos.z),
    new THREE.CylinderGeometry(0.12, 0.12, 0.05, 14).translate(lanternPos.x, lanternPos.y - 0.25, lanternPos.z),
    new THREE.CylinderGeometry(0.008, 0.008, TOP - lanternPos.y - 0.27, 4).translate(lanternPos.x, (TOP + lanternPos.y + 0.27) / 2, lanternPos.z),
  ]);
  kit.add('curtain', new THREE.CylinderGeometry(0.02, 0.05, 0.3, 8).translate(lanternPos.x, lanternPos.y - 0.42, lanternPos.z), { span: [1, 1] });
  // Street lamp at the road edge in front of the neighbour, its arm reaching over the road.
  const pole = new THREE.Vector3(-5.9, 0, 2.62);
  const headY = 6.1;
  const arm = new THREE.CatmullRomCurve3([
    new THREE.Vector3(pole.x, headY - 0.6, pole.z),
    new THREE.Vector3(pole.x, headY, pole.z + 0.3),
    new THREE.Vector3(pole.x, headY + 0.15, pole.z + 1.0),
    new THREE.Vector3(pole.x, headY + 0.1, pole.z + 1.7),
  ]);
  kit.add('metal', [
    new THREE.CylinderGeometry(0.07, 0.1, headY - 0.6, 12).translate(pole.x, (headY - 0.6) / 2, pole.z),
    new THREE.CylinderGeometry(0.14, 0.16, 0.5, 12).translate(pole.x, 0.25, pole.z),
    new THREE.TubeGeometry(arm, 16, 0.05, 8),
    box(pole.x - 0.25, pole.x + 0.25, headY - 0.02, headY + 0.14, pole.z + 1.5, pole.z + 2.15),
  ]);
  kit.add('lampGlow', box(pole.x - 0.21, pole.x + 0.21, headY - 0.05, headY - 0.02, pole.z + 1.55, pole.z + 2.1), { span: [1, 1] });

  kit.build(group, { noShadow: ['water', 'paintYellow', 'paintWhite', 'lampGlow', 'soffit', 'brass', 'plinth'] });

  const lantern = new THREE.PointLight('#ff6a3a', 3, 7, 2);
  lantern.position.copy(lanternPos);
  const streetLamp = new THREE.PointLight('#ffb35c', 30, 16, 2);
  streetLamp.position.set(pole.x, headY - 0.3, pole.z + 1.8);
  group.add(lantern, streetLamp);

  const sockets = {
    counter: new THREE.Vector3(-1.1, FLOOR, -6.1),
    menuBoard: new THREE.Vector3(-2.99, FLOOR + 1.95, -3.6),
    doorSign: new THREE.Vector3(2.81, FLOOR + 1.45, 0.01),
    tables: [
      new THREE.Vector3(-1.7, FLOOR, -1.7),
      new THREE.Vector3(0.95, FLOOR, -2.0),
      new THREE.Vector3(-0.5, FLOOR, -4.0),
      new THREE.Vector3(1.85, FLOOR, -4.6),
      new THREE.Vector3(0.6, FLOOR, 0.95),
    ],
    walkwayChair: new THREE.Vector3(1.6, FLOOR, 1.0),
  };
  return { group, lights: { lantern, streetLamp }, sockets };
}
