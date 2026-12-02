// Kopi Contoh in 3D — one registry of materials, shared by the building and the furniture.
// Photo textures (Task 10) swap maps on these same materials, so nothing else needs to know.
import * as THREE from 'three';

export function createMaterials(tex) {
  const std = (t, extra = {}) =>
    new THREE.MeshStandardMaterial({
      map: t.map,
      roughnessMap: t.roughnessMap,
      bumpMap: t.bumpMap,
      bumpScale: 2,
      roughness: 1,
      metalness: 0,
      ...extra,
    });
  const flat = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
  const glow = (color, emissive, intensity) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness: 0.6 });

  const m = {
    plaster: std(tex.plaster),
    plasterUpper: std(tex.plasterUpper),
    column: std(tex.column),
    floor: std(tex.floor, { bumpScale: 1 }),
    wood: std(tex.wood),
    marble: std(tex.marble, { bumpScale: 0 }),
    roof: std(tex.roof, { bumpScale: 4 }),
    asphalt: std(tex.asphalt, { bumpScale: 1.5 }),
    walkway: std(tex.walkway, { bumpScale: 1 }),
    shutter: std(tex.shutter, { bumpScale: 4 }),
    menuBoard: new THREE.MeshStandardMaterial({ map: tex.menuBoard.map, roughness: 0.92 }),
    doorSign: new THREE.MeshStandardMaterial({ map: tex.doorSign.map, roughness: 0.7 }),
    sign: std(tex.sign, { metalnessMap: tex.sign.roughnessMap, metalness: 1, bumpScale: 3 }),
    // Tinted versions of the same textures.
    neighbourUpper: std(tex.plasterUpper, { color: '#a6c4d8' }),
    doorPaint: new THREE.MeshStandardMaterial({ color: '#4d8486', bumpMap: tex.wood.bumpMap, bumpScale: 3, roughnessMap: tex.wood.roughnessMap, roughness: 1.4 }),
    ceilingWood: std(tex.wood, { color: '#d9c2a5' }),
    plinth: std(tex.wood, { color: '#5a4034', roughness: 0.8 }),
    tabletop: std(tex.wood, { color: '#6a5244', roughness: 0.75, bumpScale: 1 }),
    // Plain materials.
    concrete: flat('#8e887e', 0.9),
    soffit: flat('#d6c8ac', 0.92),
    trim: flat('#ece3cf', 0.7),
    dark: flat('#14110f', 1),
    curtain: flat('#9a3a2b', 0.95, { side: THREE.DoubleSide }),
    brass: new THREE.MeshStandardMaterial({ color: '#b48f55', metalness: 1, roughness: 0.35 }),
    metal: new THREE.MeshStandardMaterial({ color: '#5d6166', metalness: 0.6, roughness: 0.45 }),
    paintYellow: flat('#e3b53c', 0.55),
    paintWhite: flat('#e9e6de', 0.55),
    water: new THREE.MeshStandardMaterial({ color: '#1b2024', roughness: 0.04, metalness: 0 }),
    lantern: glow('#b72a1c', '#ff4a26', 1.6),
    lampGlow: glow('#fff4dc', '#ffcf8a', 2.2),
  };
  for (const [name, mat] of Object.entries(m)) mat.name = name;
  return m;
}
