// Kopi Contoh in 3D — camera moves: the opening glide, flying in to a tap spot and back, and the film.
// OrbitControls handles dragging and zooming; this rig takes over only while it is moving the camera.
import * as THREE from 'three';
import { createTweener, viewToPosition, aspectScale, clampView } from './tween.js';

const V = () => new THREE.Vector3();

export function createCameraRig({ camera, controls, CAMERA, reducedMotion, now }) {
  const tw = createTweener(now ? { now } : {});
  const target0 = new THREE.Vector3(...CAMERA.target);
  let scale = 1;
  let mode = 'orbit'; // 'intro' | 'orbit' | 'focus' | 'film'
  let saved = null; // the orbit pose to return to: { pos, look }
  let focused = null; // the anchor currently shown
  let token = 0;

  const home = () => ({ ...CAMERA.home, distance: CAMERA.home.distance * scale });
  const place = (pos, look) => {
    camera.position.copy(pos);
    controls.target.copy(look);
    camera.lookAt(look);
  };
  const placeView = (view) => place(V().fromArray(viewToPosition(view, CAMERA.target)), target0);
  const flushInertia = () => {
    if (mode !== 'orbit') return;
    const d = controls.enableDamping;
    controls.enableDamping = false;
    controls.update(); // applies what's left of a fling now, so it can't land after a return
    controls.enableDamping = d;
  };
  const handOver = () => {
    // Give the camera back to OrbitControls without a jump from leftover damping.
    controls.enabled = true;
    const d = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = d;
    mode = 'orbit';
  };
  // Fly along a soft curve through `via`, so a move from outside into the shop passes under the
  // upper floor instead of through it.
  const fly = (fromPos, fromLook, toPos, toLook, via, seconds) => {
    const p = V();
    const l = V();
    return tw.to({ k: 0 }, { k: 1 }, reducedMotion ? 0 : seconds, ({ k }) => {
      const a = (1 - k) * (1 - k);
      const b = 2 * (1 - k) * k;
      const c = k * k;
      p.set(0, 0, 0).addScaledVector(fromPos, a).addScaledVector(via, b).addScaledVector(toPos, c);
      l.lerpVectors(fromLook, toLook, k);
      place(p, l);
    });
  };
  const viaFor = (anchor) => {
    // A point in front of the opening, low, on the way in.
    const a = anchor.position;
    return new THREE.Vector3(a.x, Math.min(a.y + 0.4, 3.0), Math.max(a.z, 0) + 6.5);
  };

  return {
    get mode() {
      return mode;
    },
    get busy() {
      return tw.busy || mode !== 'orbit';
    },
    get focused() {
      return focused;
    },
    setAspect(aspect) {
      const next = aspectScale(aspect);
      if (next === scale) return;
      const k = next / scale;
      scale = next;
      controls.maxDistance = CAMERA.maxDistance * scale;
      if (mode === 'orbit' && !tw.busy) {
        const off = V().subVectors(camera.position, controls.target).multiplyScalar(k);
        camera.position.copy(controls.target).add(off);
      }
    },
    goHome() {
      placeView(home());
      handOver();
    },
    playIntro() {
      if (reducedMotion) {
        this.goHome();
        return Promise.resolve('done');
      }
      mode = 'intro';
      controls.enabled = false;
      const from = { ...CAMERA.intro.from, distance: CAMERA.intro.from.distance * scale };
      const skip = () => {
        if (mode !== 'intro') return;
        tw.cancel();
        this.goHome();
      };
      window.addEventListener('pointerdown', skip, { once: true, capture: true });
      return tw.to(from, home(), CAMERA.intro.seconds, (view) => placeView(view)).then((r) => {
        window.removeEventListener('pointerdown', skip, { capture: true });
        if (r === 'done') handOver();
        return r;
      });
    },
    // Fly to a tap spot's anchor. Resolves 'done' on arrival, 'cancelled' if something else took over.
    focus(anchor) {
      const my = ++token;
      if (mode === 'intro') tw.cancel();
      flushInertia();
      if (!saved) saved = { pos: camera.position.clone(), look: controls.target.clone() };
      const fromPos = camera.position.clone();
      const fromLook = controls.target.clone();
      // On tall screens stand further back, so the subject still fits across.
      const toPos = anchor.look.clone().add(V().subVectors(anchor.position, anchor.look).multiplyScalar(scale));
      // ...and, where a card slides up from the bottom, aim a little low so the subject sits above it.
      const toLook = anchor.look.clone().add(V().set(0, anchor.card === false ? 0 : -0.8 * (scale - 1), 0));
      const via = viaFor({ position: toPos });
      mode = 'focus';
      controls.enabled = false;
      focused = anchor;
      return fly(fromPos, fromLook, toPos, toLook, via, 1.5).then((r) => (my === token ? r : 'cancelled'));
    },
    // Back to where the visitor was before the first tap spot.
    restore() {
      if (!saved || mode !== 'focus') return Promise.resolve('done');
      const my = ++token;
      const back = saved;
      const via = focused ? viaFor(focused) : back.pos.clone().lerp(camera.position, 0.5);
      const fromPos = camera.position.clone();
      const fromLook = controls.target.clone();
      return fly(fromPos, fromLook, back.pos, back.look, via, 1.3).then((r) => {
        if (r === 'done' && my === token) {
          saved = null;
          focused = null;
          handOver();
        }
        return r;
      });
    },
    // The film drives the camera directly, frame by frame.
    film(on) {
      tw.cancel();
      token++;
      if (on) {
        flushInertia();
        mode = 'film';
        controls.enabled = false;
        saved = null;
        focused = null;
      } else {
        this.goHome();
      }
    },
    filmView(view) {
      placeView(clampView(view, { ...CAMERA, maxDistance: CAMERA.maxDistance * scale }));
    },
    filmPose(pos, look) {
      place(pos, look);
    },
    home,
    update() {
      tw.update();
    },
  };
}
