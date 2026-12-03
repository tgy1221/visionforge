// Kopi Contoh in 3D — the film: a scripted ~25 s camera pass with the controls hidden, through rainy dusk,
// a kopi pull, sunny morning and night. Made to be screen-recorded into a short clip (hold a phone upright
// for a vertical one). Any touch, Esc or the button stops it.
import * as THREE from 'three';
import { viewToPosition } from './tween.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a, b, k) => a + (b - a) * k;
const mixView = (a, b, k) => ({ azimuthDeg: mix(a.azimuthDeg, b.azimuthDeg, k), polarDeg: mix(a.polarDeg, b.polarDeg, k), distance: mix(a.distance, b.distance, k) });

export function createFilm({ rig, moods, shop, CAMERA }) {
  const s = () => rig.home().distance / CAMERA.home.distance; // portrait screens sit further back
  const k0 = shop.anchors.kopi;
  const kopi = {
    look: k0.look,
    get position() {
      return k0.look.clone().add(new THREE.Vector3().subVectors(k0.position, k0.look).multiplyScalar(s()));
    },
  };
  const V = (az, pol, d) => ({ azimuthDeg: az, polarDeg: pol, distance: d * s() });
  const T = new THREE.Vector3(...CAMERA.target);
  const pos = (view) => new THREE.Vector3(...viewToPosition(view, CAMERA.target));
  const via = () => new THREE.Vector3(kopi.position.x, 2.6, Math.max(kopi.position.z, 0) + 6.5);
  const bez = (a, b, c, k) => new THREE.Vector3().addScaledVector(a, (1 - k) * (1 - k)).addScaledVector(b, 2 * (1 - k) * k).addScaledVector(c, k * k);

  // [start, end, frame(k)] — k runs 0..1 over the shot.
  const shots = [
    [0, 6, (k) => rig.filmView(mixView(V(-14, 76, 30), V(16, 72, 26), ease(k)))],
    [6, 9, (k) => {
      const e = ease(k);
      rig.filmPose(bez(pos(V(16, 72, 26)), via(), kopi.position, e), new THREE.Vector3().lerpVectors(T, kopi.look, e));
    }],
    [9, 11.5, (k) => rig.filmPose(kopi.position.clone().add(new THREE.Vector3(-0.25 * k, 0.05 * k, 0)), kopi.look)],
    [11.5, 14, (k) => {
      const e = ease(k);
      rig.filmPose(bez(kopi.position, via(), pos(V(40, 70, 26)), e), new THREE.Vector3().lerpVectors(kopi.look, T, e));
    }],
    [14, 19, (k) => rig.filmView(mixView(V(40, 70, 26), V(64, 66, 25), ease(k)))],
    [19, 25.5, (k) => rig.filmView(mixView(V(64, 66, 25), V(CAMERA.home.azimuthDeg, CAMERA.home.polarDeg, CAMERA.home.distance), ease(k)))],
  ];
  const cues = [
    [0, () => moods.set('dusk')],
    [8.4, () => shop.tapir.pull()], // the pour runs while the camera holds on the counter (9–11.5 s)
    [12, () => moods.set('morning')],
    [18.6, () => moods.set('night')],
  ];
  const LENGTH = 25.5;

  let t = -1;
  let fired = 0;
  let before = null;
  let onDone = null;

  const stop = () => {
    if (t < 0) return;
    t = -1;
    rig.film(false);
    if (before) moods.set(before);
    const done = onDone;
    onDone = null;
    done?.();
  };

  return {
    get playing() {
      return t >= 0;
    },
    play(onEnd) {
      if (t >= 0) return;
      before = moods.current;
      onDone = onEnd;
      t = 0;
      fired = 0;
      rig.film(true);
    },
    stop,
    update(dt) {
      if (t < 0) return;
      t += dt;
      while (fired < cues.length && t >= cues[fired][0]) cues[fired++][1]();
      const shot = shots.find(([a, b]) => t >= a && t < b) || shots[shots.length - 1];
      const [a, b, frame] = shot;
      frame(Math.min(1, (t - a) / (b - a)));
      if (t >= LENGTH) stop();
    },
  };
}
