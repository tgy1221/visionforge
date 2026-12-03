// Kopi Contoh in 3D — the shop as one self-contained unit: building, furniture, Abang Tapi, lights,
// tap targets and camera anchors. Nothing here touches the renderer, the camera or the page, so the same
// unit can later be placed inside a bigger scene (a street or a mall).
import * as THREE from 'three';
import { createBuilding, FLOOR } from './building.js';
import { createFurniture } from './furniture.js';
import { createTapir } from './tapir.js';

export function createShop({ mats, quality }) {
  const group = new THREE.Group();
  group.name = 'shop';
  const building = createBuilding(mats);
  const furniture = createFurniture(mats, building.sockets);
  group.add(building.group, furniture.group);

  // Abang Tapi stands behind the counter, facing the street.
  const tapir = createTapir();
  const c = building.sockets.counter;
  tapir.group.position.set(c.x - 0.2, FLOOR, c.z - 0.55);
  tapir.group.rotation.y = 0.55; // turned toward the corner, so a close look sees his long head side-on
  group.add(tapir.group);

  // Interior lights hang in the two lamp shades: the counter lamp stays on at night.
  const [counterLamp, tableLamp] = furniture.lamps.positions;
  const interior = new THREE.PointLight('#ffb867', 14, 9, 2);
  interior.position.copy(counterLamp).add(new THREE.Vector3(0, -0.12, 0));
  const interiorFill = new THREE.PointLight('#ffb867', 10, 9, 2);
  interiorFill.position.copy(tableLamp).add(new THREE.Vector3(0, -0.12, 0));
  // Warm spill from the open front onto the five-foot way, the columns and the wet kerb.
  const spill = new THREE.PointLight('#ffb867', 7, 8, 2);
  spill.position.set(0.3, 2.7, 0.6);
  group.add(interior, interiorFill, spill);

  // Where the camera goes for each tap spot, about 3 m away, and what it looks at.
  const mb = building.sockets.menuBoard;
  const ds = building.sockets.doorSign;
  const anchors = {
    menu: { look: new THREE.Vector3(mb.x, mb.y, mb.z), position: new THREE.Vector3(mb.x + 2.7, mb.y + 0.35, mb.z + 1.2) },
    // The kopi pull has no card, so the camera centres on the pour itself (in front of his white band).
    kopi: { look: new THREE.Vector3(c.x - 0.25, FLOOR + 1.3, c.z - 0.3), position: new THREE.Vector3(c.x - 0.7, FLOOR + 1.75, c.z + 2.2), card: false },
    hours: { look: new THREE.Vector3(ds.x, ds.y, ds.z), position: new THREE.Vector3(ds.x + 1.0, ds.y + 0.5, ds.z + 2.85) },
  };
  const hitTargets = Object.values(furniture.hit);

  return {
    group,
    quality,
    lights: { ...building.lights, interior, interiorFill, spill },
    anchors,
    hitTargets,
    tapir,
    furniture,
    building,
    update(dt, t) {
      furniture.update(dt);
      tapir.update(dt, t);
    },
    setProps({ chairsUp, cat }) {
      furniture.setChairsUp(chairsUp);
      furniture.cat.visible = !!cat;
    },
  };
}
