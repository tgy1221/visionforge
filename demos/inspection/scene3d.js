// The 3D sorting scene at the top of the AOI review demo (three.js; start3d.js loads it with a dynamic import, so the
// page works without it): the AOI machine at the back, its belt, and two trays, "To people" and "Cleared", holding the
// 24 boards (built in scene-parts.js). Where everything sits comes from layout.js.
// Motion (motion.js, pure and tested): on load the boards come out of the machine, along the belt and into their slots;
// on a slider change only the boards whose tray changes fly across; a board that becomes missed has its marker pulse.
// All of it runs on the scene's own clock, which moves only on drawn frames; this file moves the clock, asks motion.js
// where each board is and puts the meshes there. Frames are drawn only while something moves, and after a resize, a
// hover or a pixel-ratio change; never while the tab is hidden or the scene is off screen.
import * as THREE from 'three';
import { pickTier, createGovernor, wantsAntialias } from '../cafe-3d/perf.js';
import { BOARD, TRAY_X, TRAY_Z, TAP_RADIUS_PX, placement, pickNearest, fitDistance } from './layout.js';
import { TRAYS, TRAY_W, TRAY_D, RIM, FLOOR_Y, MACHINE, MACHINE_FRONT, BELT, SIGN, SIN, COS, addSet, addBoards, loadAtlas } from './scene-parts.js';
import { advanceClock, createMotion, stepMotion, moveToThreshold, endIntro, isMoving, landedCounts } from './motion.js';

const MAX_DPR = { low: 1.5, mid: 2, high: 2 };

// The camera is fixed: 45° above the front (ELEV in scene-parts.js), looking at TARGET. No orbit, no zoom.
const FOV = 35;
const TARGET = new THREE.Vector3(0, 0, 0);
const FIT = 0.94; // every key point stays inside 94% of the view's half width and half height

// What must stay in view: each tray's outer corners, each sign's corners and the machine's top corners. A board in the
// air (an arc, a hover lift) and a pulsing marker stay well inside these at every aspect from 1.3 to 4.5: no board ever
// flies higher than a move from one tray to the other, 1.2 above the trays, however fast the slider is flicked
// (motion.js keeps a board that turns mid-air under that top), and the marks show only on boards lying in a tray. Both
// stay below the machine's top (1.4).
const KEY_POINTS = [];
for (const tray of TRAYS) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) KEY_POINTS.push([TRAY_X[tray] + sx * (TRAY_W / 2 + RIM.t), RIM.h, TRAY_Z + sz * (TRAY_D / 2 + RIM.t)]);
    for (const e of [-1, 1]) KEY_POINTS.push([TRAY_X[tray] + sx * SIGN.w / 2, SIGN.y + e * (SIGN.h / 2) * COS, SIGN.z - e * (SIGN.h / 2) * SIN]);
  }
}
for (const sx of [-1, 1]) for (const sz of [-1, 1]) KEY_POINTS.push([sx * MACHINE.w / 2, MACHINE.h, MACHINE.z + sz * MACHINE.d / 2]);

/** How far the camera sits from TARGET at this aspect: the nearest distance that keeps every key point inside FIT of
 * the view. fitDistance(aspect, half, FOV) is the distance at which `half` just fills half the view across (at aspect 1:
 * half the view's height). A point nearer the camera than the target, along the view, needs that much more distance.
 * Across binds on tall views (the trays' front corners); the height binds on short, wide strips (the machine's top and
 * the signs' bottom edge), so both trays, the machine and the signs fit at every aspect. */
function cameraDistance(aspect) {
  let d = 0;
  for (const [x, y, z] of KEY_POINTS) {
    const ry = y - TARGET.y, rz = z - TARGET.z;
    const nearer = ry * SIN + rz * COS; // how far in front of the target it is, along the view
    const up = Math.abs(ry * COS - rz * SIN); // how far above or below the target it is, on the view
    d = Math.max(d, fitDistance(aspect, Math.abs(x - TARGET.x) / FIT, FOV) + nearer, fitDistance(1, up / FIT, FOV) + nearer);
  }
  return d;
}

// Where the boards move between, for motion.js
const GEOMETRY = {
  restY: FLOOR_Y + BOARD.h / 2, // a board's centre, lying in a tray
  beltY: BELT.h + BOARD.h / 2, // a board's centre, on the belt
  openingZ: MACHINE_FRONT - BOARD.d / 2, // a board just inside the machine, behind its opening
  beltEndZ: BELT.to - BOARD.d / 2, // a board at the belt's end
};
const LIFT = BOARD.h * 2; // a board under the mouse rises this much
const TAP_SLOP_PX = 6; // a pointer that moves this far is a drag or a scroll, not a tap

export function createSortScene({ canvas, boards, threshold, gpu, quality, reduceMotion, onFirstFrame, onError, onPick }) {
  const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const tier = pickTier({ isMobile, deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, maxTextureSize: gpu?.maxTextureSize, override: quality });
  const shadows = tier !== 'low';
  const governor = createGovernor({ minDpr: 0.75, maxDpr: Math.min(devicePixelRatio, MAX_DPR[tier]) });
  const ranked = placement(boards, 0).map((p) => p.id); // a board's rank never changes with the threshold
  // Per board id, in rank order: its meshes ({ group, marks, marker, hits }). Where each board is, and where it is
  // heading, lives in `motion` (motion.js); the meshes follow it after every change.
  const pieces = new Map();
  const hits = []; // the board meshes a tap can hit
  const textures = [];
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3();
  let renderer = null, scene = null, camera = null, topMat = null, signs = null, sizes = null, sight = null;
  let motion = null, sceneMs = 0, hovered = null, tap = null, picked = null;
  let ready = false, dead = false, lost = false, onScreen = true, wantFrame = false, scheduled = false, frames = 0;
  let raf = 0, timer = 0, lostTimer = 0, lastStamp = null;

  const fail = (err) => {
    if (dead) return;
    api.dispose();
    onError(err);
  };
  const safe = (fn) => (...args) => {
    try {
      fn(...args);
    } catch (err) {
      fail(err);
    }
  };

  // ------------------------------------------------------------------ frames on demand
  const canRun = () => ready && !dead && !lost && !document.hidden && onScreen;

  function schedule() {
    if (scheduled || dead || lost || !ready) return;
    if (!frames) {
      // The first frame is drawn at once, even off screen or in a background tab (where animation frames wait), so the
      // 15 s watchdog in the page head never removes a scene that works. The intro plays on the frames after it.
      scheduled = true;
      if (document.hidden) timer = setTimeout(frame, 0);
      else raf = requestAnimationFrame(frame);
      return;
    }
    if (!canRun() || !(wantFrame || isMoving(motion))) return;
    scheduled = true;
    raf = requestAnimationFrame(frame);
  }
  /** One frame soon (or once the tab and the scene are back), and more while something moves. */
  function request() {
    wantFrame = true;
    schedule();
  }

  function draw() {
    wantFrame = false;
    renderer.render(scene, camera);
    if (++frames === 1) onFirstFrame();
  }

  function frame(stamp) {
    scheduled = false;
    if (dead || lost || (frames && !canRun())) {
      lastStamp = null; // hidden or off screen since this frame was asked for: wait, and don't count the pause
      return;
    }
    try {
      const now = stamp ?? performance.now();
      // the time since the previous frame of this run, in ms; the first frame of a run (after idle, hidden, off screen)
      // gets 0
      const gap = lastStamp === null ? 0 : Math.max(0, now - lastStamp);
      const dt = gap / 1000;
      if (lastStamp !== null && dt < 0.25 && governor.sample(dt)) sizeTo(); // a new pixel ratio, before this frame
      const moved = isMoving(motion);
      sceneMs = advanceClock(sceneMs, gap);
      if (stepMotion(motion, sceneMs)) countSigns();
      syncBoards();
      if (moved && shadows) renderer.shadowMap.needsUpdate = true;
      draw();
      if (document.hidden) wantFrame = true; // drawn in a background tab: draw it again once the tab is in front
      if (isMoving(motion) && canRun()) {
        lastStamp = now;
        schedule();
      } else lastStamp = null;
    } catch (err) {
      fail(err);
    }
  }

  const onVisible = safe(() => {
    if (document.hidden) lastStamp = null; // the frame that waits for the tab to come back starts a new run (dt 0)
    if (document.hidden && scheduled && !frames) {
      // the first frame was waiting for an animation frame, which a background tab never gives: use a timer instead
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      scheduled = false;
    }
    schedule(); // back in front: finish what is still moving
  });

  /** The renderer's pixel ratio and size, and the camera, for the scene box as it is now. False when it has no size. */
  function sizeTo() {
    const box = canvas.parentElement, w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return false; // hidden: the plain page is back
    renderer.setPixelRatio(governor.dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const d = cameraDistance(camera.aspect);
    camera.position.set(TARGET.x, TARGET.y + d * SIN, TARGET.z + d * COS);
    camera.lookAt(TARGET);
    camera.far = d + 25;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(); // taps pick through the camera before the next frame is drawn
    return true;
  }
  const resize = safe(() => {
    if (dead || !sizeTo()) return;
    // setSize cleared the canvas: draw now, before the page is painted, so a resize never shows an empty frame
    if (frames && canRun()) draw();
    else request();
  });

  // A lost context gets 2 s to come back before the plain page returns
  const onLost = (e) => {
    e.preventDefault();
    lost = true;
    clearTimeout(lostTimer);
    lostTimer = setTimeout(() => {
      if (lost) fail(new Error('WebGL context lost'));
    }, 2000);
  };
  const onRestored = safe(() => {
    lost = false;
    clearTimeout(lostTimer);
    if (shadows) renderer.shadowMap.needsUpdate = true;
    request();
  });

  // ------------------------------------------------------------------ where the boards are
  /** Puts a board's meshes where motion.js says it is, its missed marks and marker to match; a resting board under the
   * mouse sits a little higher. */
  function syncBoard(id) {
    const b = motion.boards.get(id), { group, marks, marker } = pieces.get(id);
    group.visible = b.visible;
    group.position.set(b.pos.x, b.pos.y + (id === hovered && !b.flight ? LIFT : 0), b.pos.z);
    marks.visible = b.missed;
    marker.scale.setScalar(b.scale);
  }
  function syncBoards() {
    for (const id of pieces.keys()) syncBoard(id);
  }
  /** Each sign counts the boards that have landed in its tray; a board in flight counts where it came from. */
  function countSigns() {
    const n = landedCounts(motion);
    for (const tray of TRAYS) signs[tray](n[tray]);
  }

  /** Ends the intro if it still plays: every board straight into its slot, the marks and signs to match, no pulse. */
  function finishIntro() {
    if (!endIntro(motion)) return;
    syncBoards();
    countSigns();
    if (shadows) renderer.shadowMap.needsUpdate = true;
    request();
  }

  // ------------------------------------------------------------------ taps and hover
  /** The board at a pointer: the first one its ray hits, else (`nearest`, for fingers) the one whose centre is nearest
   * on screen, within TAP_RADIUS_PX. */
  function boardAt(e, nearest) {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    ndc.set((x / r.width) * 2 - 1, 1 - (y / r.height) * 2);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(hits, false)[0];
    if (hit) return hit.object.userData.id;
    if (!nearest) return null;
    const points = [];
    for (const [id, p] of pieces) {
      v.copy(p.group.position).project(camera);
      points.push({ id, x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height });
    }
    return pickNearest(points, x, y, TAP_RADIUS_PX);
  }
  function setHover(id) {
    if (id === hovered) return;
    const was = hovered;
    hovered = id;
    for (const k of [was, id]) if (k) syncBoard(k);
    canvas.style.cursor = id ? 'pointer' : '';
    if (shadows) renderer.shadowMap.needsUpdate = true;
    request();
  }

  // A tap is one pointer that moves under TAP_SLOP_PX. It is found on pointerup, but the board opens on the click that
  // follows: a dialog opened on pointerup would be under the finger when that click lands, and take it as a tap on its
  // backdrop. Nothing here calls preventDefault, so a finger drag scrolls the page (touch-action: pan-y).
  const onDown = (e) => {
    picked = null;
    tap = e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; // a second finger is never a tap
  };
  const onMove = safe((e) => {
    if (tap && e.pointerId === tap.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) >= TAP_SLOP_PX) tap = null;
    if (e.pointerType === 'mouse' && frames && !motion.intro) setHover(boardAt(e, false));
  });
  const onUp = safe((e) => {
    const down = tap;
    tap = null;
    if (!down || e.pointerId !== down.id || Math.hypot(e.clientX - down.x, e.clientY - down.y) >= TAP_SLOP_PX) return;
    if (!frames) return;
    if (motion.intro) return finishIntro(); // a tap during the intro only ends it
    picked = boardAt(e, e.pointerType === 'touch' || e.pointerType === 'pen');
  });
  const onCancel = () => {
    tap = null; // the browser took the pointer, e.g. to scroll the page
  };
  const onLeave = safe((e) => {
    if (e.pointerType === 'mouse') setHover(null);
  });
  const onClick = () => {
    const id = picked;
    picked = null;
    if (id) onPick(id);
  };

  // ------------------------------------------------------------------ setup
  function build() {
    // reduced motion has no intro: the boards start in their slots
    motion = createMotion({ boards, threshold, intro: !reduceMotion, reduceMotion, geometry: GEOMETRY });
    renderer = new THREE.WebGLRenderer({ canvas, antialias: wantsAntialias(devicePixelRatio, MAX_DPR[tier]), alpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (shadows) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false; // drawn again only when something moves (needsUpdate)
      renderer.shadowMap.needsUpdate = true;
    }
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#16181b'); // the page colour, so the scene sits in the page, not in a box
    camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 60);
    signs = addSet(scene, renderer, { tier, shadows, textures });
    const made = addBoards(scene, boards);
    topMat = made.topMat;
    for (const id of motion.boards.keys()) { // in rank order
      const part = made.parts.get(id);
      pieces.set(id, part);
      hits.push(...part.hits);
    }
    syncBoards(); // hidden inside the machine until its turn, or (no intro) in its slot
    countSigns(); // with the intro, both trays start empty
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', onClick);
    document.addEventListener('visibilitychange', onVisible);
    sizes = new ResizeObserver(resize);
    sizes.observe(canvas.parentElement);
    sight = new IntersectionObserver(safe((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      schedule(); // back on screen: finish what is still moving
    }), { rootMargin: '64px' }); // wakes just before the box scrolls in
    sight.observe(canvas.parentElement);
    sizeTo();
    loadAtlas(boards, tier, renderer).then((texture) => {
      if (dead) return texture.dispose();
      textures.push(texture);
      topMat.map = texture;
      topMat.needsUpdate = true;
      ready = true;
      schedule(); // the first frame, at once: the boards still in the machine, or (reduced motion) in their slots
    }).catch(fail);
  }

  const api = {
    /** Boards to their trays for threshold t (a number or a numeric string): only the boards whose tray changes move.
     * During the intro, the intro ends first. */
    setThreshold(t) {
      if (dead || Number(t) === motion.threshold) return;
      try {
        finishIntro();
        setHover(null); // a board flying away must not stay lifted
        moveToThreshold(motion, t, sceneMs);
        syncBoards(); // with reduced motion the boards jumped; otherwise they set off on the next frames
        if (reduceMotion) {
          countSigns(); // the boards jumped: signs and shadows now
          if (shadows) renderer.shadowMap.needsUpdate = true;
        }
        request();
      } catch (err) {
        fail(err);
      }
    },
    finishIntro: safe(() => {
      if (!dead) finishIntro();
    }),
    get stats() {
      return { tier, frames, dpr: renderer ? renderer.getPixelRatio() : 0, moving: Boolean(motion && isMoving(motion)) };
    },
    /** For browser checks: which tray each board is really in, read from where its mesh is (the people tray is on the
     * left, x < 0), in rank order. */
    trays() {
      const out = { people: [], cleared: [] };
      for (const id of ranked) {
        const piece = pieces.get(id);
        if (piece) out[piece.group.position.x < 0 ? 'people' : 'cleared'].push(id);
      }
      return out;
    },
    dispose() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      clearTimeout(lostTimer);
      sizes?.disconnect();
      sight?.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVisible);
      canvas.style.cursor = '';
      const geometries = new Set(), materials = new Set();
      scene?.traverse((o) => {
        o.shadow?.dispose(); // the key light's shadow map
        if (o.geometry) geometries.add(o.geometry);
        for (const m of [].concat(o.material ?? [])) materials.add(m);
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      if (renderer) {
        renderer.dispose();
        if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); // hand the GPU memory back
      }
    },
  };

  try {
    build();
  } catch (err) {
    fail(err);
  }
  return api;
}
