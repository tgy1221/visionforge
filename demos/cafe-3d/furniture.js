// Kopi Contoh in 3D — everything inside the shop: marble tables, bentwood chairs, the counter with its
// urns and cups, the back bench, lamps, fans, the menu board, the door sign, and the cat for night.
import * as THREE from 'three';
import { box, projectUV, rod, merge } from './geom.js';
import { FLOOR, TOP } from './building.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const flat = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

// ---------- pieces (local space, standing on y = 0, facing +z) ----------

function chairGeometry() {
  const parts = [
    new THREE.CylinderGeometry(0.2, 0.2, 0.035, 22).translate(0, 0.45, 0),
    new THREE.TorusGeometry(0.2, 0.016, 6, 28).rotateX(Math.PI / 2).translate(0, 0.435, 0),
    new THREE.TorusGeometry(0.17, 0.011, 6, 24).rotateX(Math.PI / 2).translate(0, 0.17, 0),
  ];
  // Front legs splay out; rear legs run on up into the back.
  for (const sx of [-1, 1]) {
    parts.push(rod(V(sx * 0.13, 0.43, 0.12), V(sx * 0.19, 0, 0.19), 0.017));
    parts.push(rod(V(sx * 0.13, 0.43, -0.13), V(sx * 0.18, 0, -0.2), 0.017));
    parts.push(rod(V(sx * 0.14, 0.44, -0.15), V(sx * 0.15, 0.86, -0.21), 0.017));
  }
  // Bent back hoop and the inner loop.
  const hoop = new THREE.CatmullRomCurve3([V(-0.15, 0.86, -0.21), V(-0.12, 0.94, -0.22), V(0, 0.97, -0.225), V(0.12, 0.94, -0.22), V(0.15, 0.86, -0.21)]);
  parts.push(new THREE.TubeGeometry(hoop, 16, 0.017, 6));
  parts.push(new THREE.TorusGeometry(0.1, 0.012, 6, 24).scale(1, 1.35, 1).translate(0, 0.69, -0.19));
  return merge(parts);
}

function tableTop() {
  return new THREE.CylinderGeometry(0.36, 0.36, 0.035, 36).translate(0, 0.757, 0);
}

function tableBase() {
  const parts = [
    new THREE.CylinderGeometry(0.03, 0.035, 0.66, 10).translate(0, 0.41, 0),
    new THREE.CylinderGeometry(0.1, 0.06, 0.05, 14).translate(0, 0.715, 0),
    new THREE.CylinderGeometry(0.07, 0.11, 0.1, 14).translate(0, 0.08, 0),
  ];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    parts.push(rod(V(0, 0.07, 0), V(Math.cos(a) * 0.26, 0.015, Math.sin(a) * 0.26), 0.022, 6));
  }
  return merge(parts);
}

function cupGeometry() {
  const pts = [V(0, 0, 0), V(0.032, 0, 0), V(0.036, 0.01, 0), V(0.042, 0.07, 0), V(0.039, 0.07, 0), V(0.033, 0.012, 0), V(0, 0.012, 0)].map((p) => new THREE.Vector2(p.x, p.y));
  const cup = new THREE.LatheGeometry(pts, 18);
  const handle = new THREE.TorusGeometry(0.018, 0.005, 5, 10, Math.PI).rotateZ(-Math.PI / 2).translate(0.044, 0.04, 0);
  return merge([cup, handle]);
}

function urnGeometry() {
  const prof = [[0, 0], [0.13, 0], [0.15, 0.03], [0.15, 0.46], [0.13, 0.5], [0.09, 0.53], [0.03, 0.55], [0.03, 0.6], [0, 0.6]].map(([x, y]) => new THREE.Vector2(x, y));
  return merge([
    new THREE.LatheGeometry(prof, 24),
    new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8).rotateX(Math.PI / 2).translate(0, 0.08, 0.18),
    new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8).translate(0, 0.11, 0.22),
  ]);
}

function fan() {
  const spin = new THREE.Group();
  const blades = [];
  for (let k = 0; k < 3; k++) {
    const b = new THREE.BoxGeometry(0.58, 0.012, 0.12).translate(0.36, 0, 0);
    b.rotateX(0.12);
    b.rotateY((k / 3) * Math.PI * 2);
    blades.push(b);
  }
  blades.push(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 16));
  return { spin, geo: merge(blades) };
}

function catGeometry() {
  // A ginger cat curled nose to tail, asleep.
  const body = new THREE.TorusGeometry(0.1, 0.075, 12, 24, Math.PI * 1.55).rotateX(Math.PI / 2).scale(1, 0.85, 1.1).translate(0, 0.07, 0);
  const head = new THREE.SphereGeometry(0.075, 16, 12).scale(1, 0.85, 1.05).translate(0.08, 0.075, 0.1);
  const ears = [
    new THREE.ConeGeometry(0.034, 0.065, 6).rotateZ(-0.4).translate(0.125, 0.14, 0.08),
    new THREE.ConeGeometry(0.034, 0.065, 6).rotateZ(0.3).translate(0.05, 0.145, 0.12),
  ];
  const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.12, 0.05, -0.08), V(-0.05, 0.04, 0.12), V(0.08, 0.03, 0.2), V(0.16, 0.03, 0.12)]), 16, 0.022, 6);
  return merge([body, head, ...ears, tail]);
}

// ---------- the furniture ----------

export function createFurniture(mats, sockets) {
  const group = new THREE.Group();
  group.name = 'furniture';
  const m = {
    iron: new THREE.MeshStandardMaterial({ color: '#2b2b2e', metalness: 0.55, roughness: 0.55 }),
    bentwood: new THREE.MeshStandardMaterial({ map: mats.wood.map, color: '#7a5038', roughness: 0.5 }),
    steel: new THREE.MeshStandardMaterial({ color: '#d4d6d8', metalness: 1, roughness: 0.25 }),
    ceramic: flat('#f4efe4', 0.22),
    kopi: flat('#3b1f10', 0.15),
    glass: new THREE.MeshStandardMaterial({ color: '#dfeff0', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false }),
    enamel: flat('#2f5d4a', 0.35, { side: THREE.DoubleSide }),
    bulb: new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffcf8a', emissiveIntensity: 3 }),
    cake: flat('#9cc46d', 0.8),
    toast: flat('#c98b45', 0.85),
    jar: new THREE.MeshStandardMaterial({ color: '#cfe3d6', roughness: 0.1, transparent: true, opacity: 0.55 }),
    tin: new THREE.MeshStandardMaterial({ color: '#b8402e', metalness: 0.6, roughness: 0.4 }),
    cat: flat('#e3a061', 0.85),
  };
  for (const [k, mat] of Object.entries(m)) mat.name = k;

  const mesh = (geo, mat, { shadow = true } = {}) => {
    const me = new THREE.Mesh(geo, mat);
    me.castShadow = shadow;
    me.receiveShadow = true;
    group.add(me);
    return me;
  };

  // Tables and chairs (instanced). Two chairs face each table; the walkway table gets two more.
  const tables = sockets.tables;
  const tops = new THREE.InstancedMesh(tableTop(), mats.marble, tables.length);
  const bases = new THREE.InstancedMesh(tableBase(), m.iron, tables.length);
  const tmp = new THREE.Object3D();
  tables.forEach((p, i) => {
    tmp.position.copy(p);
    tmp.rotation.set(0, i * 1.3, 0);
    tmp.updateMatrix();
    tops.setMatrixAt(i, tmp.matrix);
    bases.setMatrixAt(i, tmp.matrix);
  });
  for (const im of [tops, bases]) {
    im.castShadow = im.receiveShadow = true;
    group.add(im);
  }
  // Each chair: where it stands (down) and where it rests upside down on its table (up).
  const chairSpots = [];
  tables.forEach((p, i) => {
    const base = i * 0.9 + 0.4;
    for (const side of [0, 1]) {
      const a = base + side * Math.PI + (side ? 0.25 : -0.2);
      const pos = V(p.x + Math.sin(a) * 0.55, p.y, p.z + Math.cos(a) * 0.55);
      const yaw = a + Math.PI; // face the table
      const upPos = V(p.x + Math.sin(a) * 0.12, p.y + 0.775 + 0.47, p.z + Math.cos(a) * 0.12);
      chairSpots.push({ pos, yaw, upPos, staysDown: false });
    }
  });
  // The cat's chair on the walkway stays down at night.
  const cc = sockets.walkwayChair;
  chairSpots.push({ pos: cc.clone(), yaw: Math.PI * 0.9, upPos: cc.clone(), staysDown: true });
  const chairs = new THREE.InstancedMesh(chairGeometry(), m.bentwood, chairSpots.length);
  chairs.castShadow = chairs.receiveShadow = true;
  group.add(chairs);
  const qDown = new THREE.Quaternion();
  const qUp = new THREE.Quaternion();
  const flip = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI);
  let chairsUp = 0; // 0 = down, 1 = up on the tables
  let chairsTarget = 0;
  const placeChairs = () => {
    const k = chairsUp * chairsUp * (3 - 2 * chairsUp);
    chairSpots.forEach((c, i) => {
      const kk = c.staysDown ? 0 : k;
      qDown.setFromAxisAngle(V(0, 1, 0), c.yaw);
      qUp.copy(qDown).multiply(flip);
      tmp.quaternion.slerpQuaternions(qDown, qUp, kk);
      tmp.position.lerpVectors(c.pos, c.upPos, kk);
      tmp.position.y += Math.sin(kk * Math.PI) * 0.45; // lift over the table edge
      tmp.scale.setScalar(1);
      tmp.updateMatrix();
      chairs.setMatrixAt(i, tmp.matrix);
    });
    chairs.instanceMatrix.needsUpdate = true;
  };
  placeChairs();

  // Counter: wooden body, marble top, a kick plate; urns, cups on saucers, a glass display case.
  const c = sockets.counter;
  const cx0 = c.x - 1.45;
  const cx1 = c.x + 1.45;
  const cz0 = c.z - 0.3;
  const cz1 = c.z + 0.3;
  const body = box(cx0, cx1, FLOOR + 0.08, FLOOR + 0.8, cz0, cz1);
  projectUV(body, [1.5, 1.5]);
  mesh(merge([body]), mats.wood);
  mesh(merge([box(cx0 + 0.03, cx1 - 0.03, FLOOR, FLOOR + 0.08, cz0 + 0.03, cz1 - 0.03)]), m.iron);
  const topSlab = box(cx0 - 0.04, cx1 + 0.04, FLOOR + 0.8, FLOOR + 0.85, cz0 - 0.05, cz1 + 0.04);
  projectUV(topSlab, [0.8, 0.8]);
  mesh(merge([topSlab]), mats.marble);
  const counterTop = FLOOR + 0.85;
  // Kopi urns at the left end.
  const urn = urnGeometry();
  mesh(merge([urn.clone().translate(cx0 + 0.22, counterTop, c.z - 0.05), urn.clone().translate(cx0 + 0.55, counterTop, c.z - 0.05)]), m.steel);
  // Back bench along the wall with a toaster, jars and tins; a shelf above it.
  const wallZ = -8.0;
  const bench = box(-2.95, 0.6, FLOOR, FLOOR + 0.86, wallZ, wallZ + 0.45);
  const shelf = box(-2.95, 0.4, FLOOR + 1.75, FLOOR + 1.79, wallZ, wallZ + 0.3);
  projectUV(bench, [1.5, 1.5]);
  projectUV(shelf, [1.5, 1.5]);
  mesh(merge([bench, shelf]), mats.wood);
  mesh(merge([box(-2.6, -2.15, FLOOR + 0.86, FLOOR + 1.08, wallZ + 0.08, wallZ + 0.34), box(-2.55, -2.2, FLOOR + 1.08, FLOOR + 1.1, wallZ + 0.12, wallZ + 0.3)]), m.steel);
  const jars = [];
  const tins = [];
  for (let k = 0; k < 7; k++) {
    const x = -2.8 + k * 0.42;
    jars.push(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 14).translate(x, FLOOR + 1.9, wallZ + 0.15));
    if (k % 2) tins.push(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 14).translate(x + 0.2, FLOOR + 1.86, wallZ + 0.16));
  }
  for (let k = 0; k < 4; k++) jars.push(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 14).translate(-1.6 + k * 0.4, FLOOR + 0.99, wallZ + 0.22));
  mesh(merge(jars), m.jar, { shadow: false });
  mesh(merge(tins), m.tin);
  // Display case on the right end of the counter, with pandan chiffon and kaya toast inside.
  const dx0 = cx1 - 0.62;
  const dx1 = cx1 - 0.06;
  const glassParts = [box(dx0, dx1, counterTop, counterTop + 0.42, cz0 + 0.06, cz1 - 0.04)];
  mesh(merge(glassParts), m.glass, { shadow: false });
  mesh(merge([
    box(dx0, dx1, counterTop + 0.42, counterTop + 0.44, cz0 + 0.06, cz1 - 0.04),
    box(dx0, dx0 + 0.02, counterTop, counterTop + 0.42, cz0 + 0.06, cz1 - 0.04),
    box(dx1 - 0.02, dx1, counterTop, counterTop + 0.42, cz0 + 0.06, cz1 - 0.04),
  ]), mats.wood);
  const cake = [];
  for (let k = 0; k < 3; k++) cake.push(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 3, 1, false, 0, Math.PI / 2.5).translate(dx0 + 0.12 + k * 0.17, counterTop + 0.05, c.z));
  mesh(merge(cake), m.cake);
  const toast = [];
  for (let k = 0; k < 3; k++) toast.push(box(dx0 + 0.06 + k * 0.17, dx0 + 0.18 + k * 0.17, counterTop + 0.22, counterTop + 0.26, c.z - 0.05, c.z + 0.07));
  mesh(merge(toast), m.toast);

  // Cups on saucers: a row on the counter and one or two on each table (steam rises from those).
  const cupSpots = [];
  for (let k = 0; k < 3; k++) cupSpots.push({ p: V(c.x + 0.27 + k * 0.17, counterTop, cz1 - 0.12), steam: true });
  tables.forEach((p, i) => {
    cupSpots.push({ p: V(p.x + 0.14, p.y + 0.775, p.z + 0.08), steam: true });
    if (i % 2 === 0) cupSpots.push({ p: V(p.x - 0.16, p.y + 0.775, p.z - 0.06), steam: true });
  });
  const cups = new THREE.InstancedMesh(cupGeometry(), m.ceramic, cupSpots.length);
  const saucers = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.055, 0.012, 20).translate(0, 0.006, 0), m.ceramic, cupSpots.length);
  const drink = new THREE.InstancedMesh(new THREE.CircleGeometry(0.037, 16).rotateX(-Math.PI / 2).translate(0, 0.06, 0), m.kopi, cupSpots.length);
  const steamAt = [];
  cupSpots.forEach(({ p, steam }, i) => {
    tmp.position.copy(p);
    tmp.rotation.set(0, i * 0.7, 0);
    tmp.updateMatrix();
    saucers.setMatrixAt(i, tmp.matrix);
    tmp.position.y += 0.012;
    tmp.updateMatrix();
    cups.setMatrixAt(i, tmp.matrix);
    drink.setMatrixAt(i, tmp.matrix);
    if (steam) {
      const o = new THREE.Object3D();
      o.position.set(p.x, p.y + 0.09, p.z);
      steamAt.push(o);
    }
  });
  for (const im of [cups, saucers, drink]) {
    im.castShadow = false;
    im.receiveShadow = true;
    group.add(im);
  }

  // Menu board on the party wall, in a timber frame.
  const mb = sockets.menuBoard;
  const board = new THREE.PlaneGeometry(0.84, 1.12).rotateY(Math.PI / 2).translate(mb.x + 0.035, mb.y, mb.z);
  mesh(board, mats.menuBoard, { shadow: false });
  mesh(merge([
    box(mb.x, mb.x + 0.05, mb.y - 0.6, mb.y + 0.6, mb.z - 0.47, mb.z - 0.42),
    box(mb.x, mb.x + 0.05, mb.y - 0.6, mb.y + 0.6, mb.z + 0.42, mb.z + 0.47),
    box(mb.x, mb.x + 0.05, mb.y + 0.56, mb.y + 0.61, mb.z - 0.47, mb.z + 0.47),
    box(mb.x, mb.x + 0.07, mb.y - 0.61, mb.y - 0.56, mb.z - 0.47, mb.z + 0.47),
  ]), mats.wood);

  // "Buka / Open" sign hanging from a nail on the front corner pier.
  const ds = sockets.doorSign;
  mesh(new THREE.PlaneGeometry(0.36, 0.24).translate(ds.x, ds.y, ds.z + 0.012), mats.doorSign, { shadow: false });
  mesh(merge([
    rod(V(ds.x - 0.12, ds.y + 0.12, ds.z + 0.01), V(ds.x, ds.y + 0.24, ds.z + 0.01), 0.004, 4),
    rod(V(ds.x + 0.12, ds.y + 0.12, ds.z + 0.01), V(ds.x, ds.y + 0.24, ds.z + 0.01), 0.004, 4),
  ]), m.iron, { shadow: false });

  // Hanging lamps: one over the counter, one over the tables.
  const lampAt = [V(c.x + 0.45, TOP - 0.95, c.z + 0.1), V(0.3, TOP - 0.95, -3.4)];
  const shade = new THREE.ConeGeometry(0.24, 0.2, 24, 1, true).translate(0, -0.1, 0);
  const lampParts = [];
  const bulbs = [];
  for (const p of lampAt) {
    lampParts.push(shade.clone().translate(p.x, p.y + 0.1, p.z));
    bulbs.push(new THREE.SphereGeometry(0.055, 12, 8).translate(p.x, p.y - 0.02, p.z));
  }
  mesh(merge(lampParts), m.enamel, { shadow: false });
  mesh(merge(lampAt.map((p) => rod(V(p.x, TOP - 0.01, p.z), V(p.x, p.y + 0.2, p.z), 0.006, 4))), m.iron, { shadow: false });
  const bulbMesh = mesh(merge(bulbs), m.bulb, { shadow: false });

  // Two ceiling fans.
  const fans = [];
  for (const [x, z] of [[1.45, -2.2], [-1.5, -5.0]]) {
    const { spin, geo } = fan();
    const mount = new THREE.Group();
    mount.position.set(x, TOP - 0.62, z);
    const blades = new THREE.Mesh(geo, mats.wood);
    spin.add(blades);
    mount.add(spin);
    const rodMesh = new THREE.Mesh(rod(V(0, 0, 0), V(0, 0.6, 0), 0.02, 6), m.iron);
    mount.add(rodMesh);
    group.add(mount);
    fans.push(spin);
  }

  // The cat (night only), curled on the walkway chair.
  // Ginger with a white face, chest and paws, curled up with its face toward the street.
  const cat = new THREE.Mesh(catGeometry(), m.cat);
  const catWhite = new THREE.Mesh(
    merge([
      new THREE.SphereGeometry(0.045, 12, 10).scale(1, 0.8, 0.9).translate(0.1, 0.055, 0.14),
      new THREE.SphereGeometry(0.06, 12, 10).scale(1.2, 0.7, 1).translate(0.03, 0.04, 0.12),
      new THREE.SphereGeometry(0.025, 8, 6).translate(0.16, 0.02, 0.06),
      new THREE.SphereGeometry(0.025, 8, 6).translate(0.15, 0.02, 0.12),
    ]),
    flat('#f2ece2', 0.9),
  );
  cat.add(catWhite);
  cat.position.set(cc.x, cc.y + 0.47, cc.z);
  cat.rotation.y = -0.2;
  cat.scale.setScalar(1.6);
  cat.castShadow = true;
  cat.visible = false;
  group.add(cat);

  // Tap targets: invisible boxes, sized to be easy to hit on a phone at the home view.
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hit = {
    menu: new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.0, 2.0), hitMat),
    kopi: new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 1.8), hitMat),
    hours: new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.2), hitMat),
  };
  hit.menu.position.set(mb.x + 0.6, mb.y, mb.z);
  hit.kopi.position.set(c.x, FLOOR + 1.2, c.z - 0.2);
  hit.kopi.userData.ringAt = new THREE.Vector3(c.x + 0.45, FLOOR + 0.95, c.z + 0.2);
  hit.hours.position.set(ds.x - 0.15, ds.y, ds.z + 0.2);
  for (const [id, h] of Object.entries(hit)) {
    h.userData.id = id;
    group.add(h);
  }

  return {
    group,
    fans,
    cups: steamAt,
    chairs,
    cat,
    hit,
    lamps: { positions: lampAt, bulbs: bulbMesh },
    setChairsUp(up) {
      chairsTarget = up ? 1 : 0;
    },
    update(dt) {
      for (const f of fans) f.rotation.y += dt * 4.2;
      if (chairsUp !== chairsTarget) {
        const step = dt / 0.9;
        chairsUp = chairsTarget > chairsUp ? Math.min(1, chairsUp + step) : Math.max(0, chairsUp - step);
        placeChairs();
      }
    },
    get settled() {
      return chairsUp === chairsTarget;
    },
  };
}
