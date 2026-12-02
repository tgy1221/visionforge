// Kopi Contoh in 3D — small geometry helpers shared by the building and the furniture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function box(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

// Box-projected UVs in metres: floors use (x, −z), walls facing ±x use (∓z, y), walls facing ±z use (±x, y).
// `origin` shifts the mapping, e.g. so a wall texture's bottom edge sits on the floor line.
export function projectUV(geo, span, origin = [0, 0, 0]) {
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
export class Kit {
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

// A cylinder from point a to point b (both THREE.Vector3), for legs, rods and rails.
export function rod(a, b, r, seg = 8) {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

// Merge pieces (any mix of indexed and non-indexed) into one geometry with position, normal and uv.
export function merge(geos) {
  const list = geos.map((g0) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.clearGroups();
    return g;
  });
  return mergeGeometries(list);
}
