// Kopi Contoh menu in 3D — the marble tabletop and the six dishes, built from simple shapes in code.
// Units are metres; every dish stands on y = 0 (the tabletop), centred on the turntable.
// Each dish is { group, reach, top, update(dt, t) }: `update` drives the steam on hot drinks.
import * as THREE from 'three';
import * as T from './textures.js';
import { SAUCER_TOP, PLATE_TOP, liftToRest } from './rest.js';

const V2 = (r, y) => new THREE.Vector2(r, y);
// A solid of revolution from an [r, y] outline: bottom centre → out → up the outside → over the lip → down
// the inside → inner centre. Walking it this way gives outward-facing normals.
const lathe = (pts, segments = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), segments);

let shared = null;
function materials() {
  if (shared) return shared;
  const physical = (o) => new THREE.MeshPhysicalMaterial({ metalness: 0, ...o });
  shared = {
    ceramic: physical({ color: '#f8f5ee', roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.08 }),
    greenBand: physical({ color: '#2f6b45', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1, side: THREE.DoubleSide }),
    enamel: physical({ color: '#fbfaf5', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }),
    enamelRim: physical({ color: '#2e5d3b', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide }),
    glaze: physical({ color: '#b4623a', roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    steel: new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.22 }),
    shadow: new THREE.MeshBasicMaterial({ map: T.shadowTexture(), transparent: true, depthWrite: false }),
    glass: physical({ color: '#f2f8f6', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.8 }),
    ice: physical({ color: '#f6fbff', roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false }),
  };
  return shared;
}

const mesh = (geo, mat, setup) => {
  const m = new THREE.Mesh(geo, mat);
  setup?.(m);
  return m;
};

function contactShadow(radius) {
  return mesh(new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), materials().shadow, (m) => {
    m.position.y = 0.0006;
    m.renderOrder = -1;
    m.userData.noFit = true; // the soft edge shouldn't push the camera back
  });
}

// A C-shaped cup handle on the +x side, standing upright.
function handle(material, { x, y, size = 0.0145, thick = 0.005 }) {
  return mesh(new THREE.TorusGeometry(size, thick, 10, 28, Math.PI * 1.25), material, (m) => {
    m.rotation.z = -Math.PI * 0.625;
    m.position.set(x, y, 0);
  });
}

// Rising wisps of steam for hot drinks. Hidden when reduced motion is on.
function steam(group, { y, spread = 0.012, reducedMotion }) {
  if (reducedMotion) return () => {};
  const mat = new THREE.SpriteMaterial({ map: T.steamTexture(), transparent: true, depthWrite: false, opacity: 0 });
  const wisps = [0, 0.33, 0.66].map((phase, i) => {
    const s = new THREE.Sprite(mat.clone());
    s.scale.set(0.045, 0.085, 1);
    s.userData = { phase, side: (i - 1) * spread };
    group.add(s);
    return s;
  });
  return (dt, t) => {
    for (const s of wisps) {
      const k = (t * 0.28 + s.userData.phase) % 1;
      s.position.set(s.userData.side + Math.sin(t * 1.3 + s.userData.phase * 6) * 0.006, y + 0.02 + k * 0.08, 0);
      s.material.opacity = Math.sin(k * Math.PI) * 0.42;
    }
  };
}

function saucer(material, scale = 1) {
  return mesh(
    lathe([
      [0, 0.001], [0.045, 0.001], [0.047, 0], [0.05, 0.002], [0.072, 0.0095], [0.078, 0.0125],
      [0.0772, 0.0145], [0.07, 0.012], [0.05, 0.0067], [0.036, 0.006], [0, 0.006],
    ]).scale(scale, 1, scale),
    material,
  );
}

// Move a loose piece (spoon, fork) up or down until its lowest point just touches the dish under it (rest.js).
function restOn(obj, profile) {
  obj.updateMatrixWorld(true);
  const pts = [];
  const p = new THREE.Vector3();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      pts.push([p.x, p.y, p.z]);
    }
  });
  obj.position.y += liftToRest(pts, profile);
  return obj;
}

function spoon() {
  const g = new THREE.Group();
  const bowl = mesh(new THREE.SphereGeometry(0.0085, 16, 10), materials().steel, (m) => m.scale.set(1.6, 0.22, 1));
  const stem = mesh(new THREE.BoxGeometry(0.052, 0.0016, 0.0048), materials().steel, (m) => m.position.set(0.036, 0.0022, 0));
  g.add(bowl, stem);
  return g;
}

// ---------------------------------------------------------------- the dishes

function kopiO({ reducedMotion }) {
  const m = materials();
  const g = new THREE.Group();
  g.add(contactShadow(0.1), saucer(m.ceramic));
  g.add(mesh(lathe([[0.0703, 0.0121], [0.0748, 0.0136]]), m.greenBand, (x) => (x.position.y = 0.0004)));
  const cup = new THREE.Group();
  cup.position.y = 0.006;
  cup.add(
    mesh(
      lathe([
        [0, 0.0005], [0.026, 0.0005], [0.027, 0.002], [0.026, 0.006], [0.032, 0.014], [0.038, 0.034],
        [0.041, 0.056], [0.0415, 0.066], [0.0405, 0.0695], [0.0385, 0.0698], [0.0368, 0.066], [0.036, 0.054],
        [0.031, 0.026], [0.022, 0.011], [0, 0.009],
      ]),
      m.ceramic,
    ),
    mesh(lathe([[0.0412, 0.055], [0.0418, 0.061]]), m.greenBand),
    mesh(new THREE.CircleGeometry(0.0366, 40).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: T.kopiTexture(), roughness: 0.06, clearcoat: 1 }), (x) => (x.position.y = 0.06)),
    handle(m.ceramic, { x: 0.0465, y: 0.036 }),
  );
  g.add(cup);
  const s = spoon();
  s.position.set(-0.024, 0, 0.048);
  s.rotation.y = 0.5;
  g.add(restOn(s, SAUCER_TOP));
  return { group: g, update: steam(g, { y: 0.066, reducedMotion }) };
}

function kayaToast() {
  const m = materials();
  const g = new THREE.Group();
  const PLATE = 0.82; // a small side plate
  g.add(contactShadow(0.135 * PLATE));
  g.add(mesh(lathe([[0, 0], [0.095, 0], [0.112, 0.012], [0.1145, 0.0135], [0.1115, 0.0137], [0.094, 0.0042], [0, 0.0042]], 64).scale(PLATE, 1, PLATE), m.enamel));
  g.add(mesh(lathe([[0.1005, 0.0074], [0.1135, 0.0139]], 64).scale(PLATE, 1, PLATE), m.enamelRim, (x) => (x.position.y = 0.0005)));

  // One slice is a rounded right triangle, made at unit size (so its top UVs span the texture) and scaled.
  const tri = new THREE.Shape();
  tri.moveTo(0, 0);
  tri.lineTo(1, 0);
  tri.lineTo(0, 1);
  tri.closePath();
  const slab = (depth, inset = 1) => {
    const geo = new THREE.ExtrudeGeometry(tri, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.02, bevelSegments: 2, curveSegments: 1 });
    geo.translate(-1 / 3, -1 / 3, 0); // centroid on the axis
    geo.scale(0.088 * inset, 0.088 * inset, 0.088);
    geo.rotateX(-Math.PI / 2);
    return geo;
  };
  const toastMats = [new THREE.MeshStandardMaterial({ map: T.toastTexture(), roughness: 0.85 }), new THREE.MeshStandardMaterial({ map: T.crustTexture(), roughness: 0.9 })];
  const kaya = new THREE.MeshPhysicalMaterial({ color: '#a86026', roughness: 0.25, clearcoat: 0.6 });
  const butter = new THREE.MeshStandardMaterial({ color: '#f4df95', roughness: 0.5 });
  const sandwich = () => {
    const s = new THREE.Group();
    const layers = [
      [slab(0.08), toastMats, 0],
      [slab(0.02, 0.93), kaya, 0.0094],
      [slab(0.05, 0.82), butter, 0.0118],
      [slab(0.02, 0.93), kaya, 0.0158],
      [slab(0.08), toastMats, 0.0182],
    ];
    for (const [geo, mat, y] of layers) s.add(mesh(geo, mat, (x) => (x.position.y = y)));
    return s;
  };
  const a = sandwich();
  a.position.set(-0.012, 0.0046, 0.012);
  a.rotation.y = 0.35;
  const b = sandwich();
  b.position.set(0.016, 0.0046 + 0.0285, -0.006);
  b.rotation.y = 2.6;
  b.rotation.z = -0.06;
  g.add(a, b);
  return { group: g };
}

function flatWhite({ reducedMotion }) {
  const m = materials();
  const g = new THREE.Group();
  g.add(contactShadow(0.105), saucer(m.glaze, 1.05));
  const cup = new THREE.Group();
  cup.position.y = 0.006;
  cup.add(
    mesh(lathe([[0, 0.0005], [0.025, 0.0005], [0.026, 0.003], [0.034, 0.012], [0.044, 0.03], [0.049, 0.046], [0.0502, 0.0525], [0.0496, 0.0548], [0.0484, 0.0546]]), m.glaze),
    mesh(lathe([[0.0484, 0.0546], [0.0478, 0.05], [0.042, 0.032], [0.03, 0.015], [0, 0.012]]), m.ceramic),
    mesh(new THREE.CircleGeometry(0.0474, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: T.latteTexture(), roughness: 0.4 }), (x) => {
      x.position.y = 0.0495;
      x.rotation.y = Math.PI / 2; // the heart's point toward the handle
    }),
    handle(m.glaze, { x: 0.0545, y: 0.03, size: 0.013, thick: 0.0048 }),
  );
  g.add(cup);
  return { group: g, update: steam(g, { y: 0.058, spread: 0.016, reducedMotion }) };
}

function halfBoiledEggs() {
  const m = materials();
  const g = new THREE.Group();
  g.add(contactShadow(0.07));
  // A small, fairly deep bowl in pale jade glaze, so the runny whites stand out against it.
  const jade = new THREE.MeshPhysicalMaterial({ color: '#b9d3bf', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 });
  g.add(mesh(lathe([[0, 0], [0.03, 0], [0.032, 0.002], [0.045, 0.016], [0.058, 0.03], [0.06, 0.033], [0.0575, 0.0335], [0.043, 0.019], [0.03, 0.008], [0, 0.007]], 56), jade));
  const white = new THREE.MeshPhysicalMaterial({ color: '#fbf6ea', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, sheen: 0.4, sheenColor: '#ffffff' });
  const yolk = new THREE.MeshPhysicalMaterial({ color: '#f08a12', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.3, sheenColor: '#ffcf6a' });
  const soy = new THREE.MeshPhysicalMaterial({ color: '#3a1a0b', roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.85 });
  // One pool of soft white filling the bottom of the bowl; the wall hides its edge.
  g.add(mesh(new THREE.SphereGeometry(1, 40, 16), white, (w) => (w.position.set(0, 0.008, 0), w.scale.set(0.04, 0.0066, 0.04))));
  const yolks = [[-0.014, 0.005], [0.015, -0.007]];
  for (const [x, z] of yolks) g.add(mesh(new THREE.SphereGeometry(0.0145, 24, 16), yolk, (y) => (y.position.set(x, 0.0142, z), y.scale.set(1, 0.68, 1))));
  g.add(mesh(new THREE.SphereGeometry(1, 28, 10), soy, (s) => (s.position.set(0.004, 0.0147, 0.013), s.scale.set(0.021, 0.0016, 0.013), (s.rotation.y = 0.4))));
  // White pepper: fine specks on the whites.
  const pts = [];
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.025; // kept off the edge of the white, where it reads as a dotted ring
    pts.push(Math.cos(a) * d, 0.0148 - (d / 0.04) ** 2 * 0.004, Math.sin(a) * d);
  }
  const pepper = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.Points(pepper, new THREE.PointsMaterial({ color: '#5e564d', size: 0.0016 })));
  return { group: g };
}

function pandanChiffon() {
  const m = materials();
  const g = new THREE.Group();
  g.add(contactShadow(0.115));
  g.add(mesh(lathe([[0, 0], [0.08, 0], [0.098, 0.009], [0.1, 0.0105], [0.0975, 0.0108], [0.079, 0.004], [0, 0.004]], 64), m.ceramic));
  g.add(mesh(lathe([[0.088, 0.0068], [0.096, 0.0098]], 64), m.greenBand, (x) => (x.position.y = 0.0004)));

  // A wedge from a tube pan: outer crust, inner (tube) side, top crust and two cut faces of green crumb.
  const R = 0.1;
  const r = 0.026;
  const H = 0.082;
  const A = 0.66; // about 38°
  const crumb = new THREE.MeshStandardMaterial({ map: T.spongeTexture(), roughness: 0.95, side: THREE.DoubleSide });
  const crust = new THREE.MeshStandardMaterial({ map: T.chiffonCrustTexture(), roughness: 0.85, side: THREE.DoubleSide });
  const wedge = new THREE.Group();
  wedge.add(
    mesh(new THREE.CylinderGeometry(R, R, H, 24, 1, true, -A / 2, A), crust, (x) => (x.position.y = H / 2)),
    mesh(new THREE.CylinderGeometry(r, r, H, 8, 1, true, -A / 2, A), crumb, (x) => (x.position.y = H / 2)),
    mesh(new THREE.RingGeometry(r, R, 24, 1, -A / 2 - Math.PI / 2, A).rotateX(-Math.PI / 2), crust, (x) => (x.position.y = H)),
  );
  for (const phi of [-A / 2, A / 2]) {
    wedge.add(
      mesh(new THREE.PlaneGeometry(R - r, H), crumb, (x) => {
        x.rotation.y = phi - Math.PI / 2;
        x.position.set(((R + r) / 2) * Math.sin(phi), H / 2, ((R + r) / 2) * Math.cos(phi));
      }),
    );
  }
  wedge.position.set(0, 0.004, -(R + r) / 2 + 0.004); // the slice's middle over the plate's centre
  g.add(wedge);

  // A cake fork lying in front of the slice, wholly on the flat middle of the plate (inside r 0.079, where the
  // rim starts to rise), so no part of it cuts into the rim.
  const fork = new THREE.Group();
  fork.add(mesh(new THREE.BoxGeometry(0.075, 0.0018, 0.0065), m.steel, (x) => x.position.set(0.035, 0, 0)));
  for (let i = 0; i < 3; i++) fork.add(mesh(new THREE.BoxGeometry(0.026, 0.0016, 0.0014), m.steel, (x) => x.position.set(-0.012, 0, (i - 1) * 0.003)));
  fork.add(mesh(new THREE.BoxGeometry(0.006, 0.0018, 0.009), m.steel, (x) => x.position.set(0.001, 0, 0)));
  fork.position.set(-0.024, 0, 0.052); // the fork runs x -0.025 … 0.0725, so this centres it
  fork.rotation.y = 0.08;
  g.add(restOn(fork, PLATE_TOP));
  return { group: g };
}

function icedTehTarik() {
  const m = materials();
  const g = new THREE.Group();
  g.add(contactShadow(0.062));
  const tea = new THREE.MeshPhysicalMaterial({ color: '#c58c55', roughness: 0.28, clearcoat: 0.4 });
  const foam = new THREE.MeshStandardMaterial({ map: T.foamTexture(), roughness: 0.75 });
  g.add(
    mesh(new THREE.CylinderGeometry(0.0376, 0.0346, 0.09, 40), tea, (x) => (x.position.y = 0.008 + 0.045)),
    mesh(new THREE.CylinderGeometry(0.0379, 0.0376, 0.012, 40), new THREE.MeshStandardMaterial({ color: '#e2c59b', roughness: 0.7 }), (x) => (x.position.y = 0.098 + 0.006)),
    mesh(new THREE.SphereGeometry(0.0379, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2), foam, (x) => (x.position.y = 0.11, x.scale.y = 0.12)),
  );
  // Ice poking up through the foam.
  const cubes = [
    [-0.012, 0.11, 0.008, 0.3, 0.019],
    [0.013, 0.108, -0.006, 1.1, 0.017],
    [0.002, 0.112, 0.016, 2.2, 0.016],
  ];
  for (const [x, y, z, rot, s] of cubes) {
    g.add(mesh(new THREE.BoxGeometry(s, s * 0.9, s), m.ice, (c) => (c.position.set(x, y, z), c.rotation.set(0.3, rot, 0.2), c.renderOrder = 1)));
  }
  g.add(
    mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.17, 12), new THREE.MeshStandardMaterial({ color: '#4f9a62', roughness: 0.45 }), (s) => {
      s.position.set(-0.008, 0.1, -0.006);
      s.rotation.set(0.12, 0, 0.2);
    }),
  );
  // The glass mug last, so the tea shows through it.
  const glass = new THREE.Group();
  glass.add(
    mesh(lathe([[0, 0], [0.034, 0], [0.0362, 0.004], [0.0402, 0.12], [0.041, 0.1245], [0.0398, 0.1252], [0.0387, 0.1215], [0.0347, 0.008], [0, 0.0062]], 48), m.glass),
    handle(m.glass, { x: 0.0475, y: 0.062, size: 0.022, thick: 0.0055 }),
  );
  glass.traverse((o) => (o.renderOrder = 2));
  g.add(glass);
  return { group: g };
}

const BUILDERS = {
  'kopi-o': kopiO,
  'kaya-toast': kayaToast,
  'flat-white': flatWhite,
  'half-boiled-eggs': halfBoiledEggs,
  'pandan-chiffon': pandanChiffon,
  'iced-teh-tarik': icedTehTarik,
};

/** Build one dish: { group, reach and top (the cylinder it sweeps as it turns, for framing), update(dt, t) }. */
export function buildDish(id, { reducedMotion = false } = {}) {
  const make = BUILDERS[id];
  if (!make) throw new Error(`no model for ${id}`);
  const dish = make({ reducedMotion });
  dish.group.updateMatrixWorld(true);
  let reach = 0;
  let top = 0;
  const p = new THREE.Vector3();
  dish.group.traverse((o) => {
    if (!o.isMesh || o.userData.noFit) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      reach = Math.max(reach, Math.hypot(p.x, p.z));
      top = Math.max(top, p.y);
    }
  });
  return { group: dish.group, reach, top, update: dish.update ?? (() => {}) };
}

/** The round marble tabletop the dishes stand on (top surface at y = 0). */
export function buildTable({ textureSize = 512 } = {}) {
  const top = new THREE.MeshPhysicalMaterial({ map: T.marbleTexture(textureSize), roughness: 0.18, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const edge = new THREE.MeshStandardMaterial({ color: '#d9d3c8', roughness: 0.35 });
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.018, 72), [edge, top, edge], (x) => (x.position.y = -0.009)));
  return g;
}
