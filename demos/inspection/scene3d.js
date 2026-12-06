// The 3D sorting scene at the top of the AOI review demo (three.js; start3d.js loads it with a dynamic import, so the
// page works without it): the AOI machine at the back, its belt, and two trays, "To people" and "Cleared", holding the
// 24 boards (built in scene-parts.js). Where everything sits comes from layout.js.
// Motion: on load the boards come out of the machine, along the belt and into their slots; on a slider change only the
// boards whose tray changes fly across; a board that becomes missed has its marker pulse. All of it runs on the scene's
// own clock, which moves only on drawn frames. Frames are drawn only while something moves, and after a resize, a hover
// or a pixel-ratio change; never while the tab is hidden or the scene is off screen.
import * as THREE from 'three';
import { pickTier, createGovernor, wantsAntialias } from '../cafe-3d/perf.js';
import { BOARD, TRAY_X, TRAY_Z, MOVE_MS, INTRO_RIDE_MS, TAP_RADIUS_PX, placement, boardXZ, moves, introSchedule, arcPoint, pickNearest, fitDistance } from './layout.js';
import { TRAYS, TRAY_W, TRAY_D, RIM, FLOOR_Y, MACHINE, MACHINE_FRONT, BELT, SIGN, SIN, COS, addSet, addBoards, loadAtlas } from './scene-parts.js';

const MAX_DPR = { low: 1.5, mid: 2, high: 2 };

// The camera is fixed: 45° above the front (ELEV in scene-parts.js), looking at TARGET. No orbit, no zoom.
const FOV = 35;
const TARGET = new THREE.Vector3(0, 0, 0);
const FIT = 0.94; // every key point stays inside 94% of the view's half width and half height

// What must stay in view: each tray's outer corners, each sign's corners and the machine's top corners. A board in the
// air (an arc, a hover lift, a pulsing marker) stays well inside these at every aspect from 1.3 to 4.5: the arcs peak
// between the trays, far below the machine's top.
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

// Motion, in scene seconds
const MOVE_S = MOVE_MS / 1000, RIDE_S = INTRO_RIDE_MS / 1000;
const MAX_STEP_S = 1 / 30; // the scene clock never moves more than this in one frame
const REST_Y = FLOOR_Y + BOARD.h / 2; // a board's centre, lying in a tray
const BELT_Y = BELT.h + BOARD.h / 2; // a board's centre, on the belt
const OPENING_Z = MACHINE_FRONT - BOARD.d / 2; // a board just inside the machine, behind its opening
const BELT_END = { x: 0, y: BELT_Y, z: BELT.to - BOARD.d / 2 };
const ON_BELT = 0.4; // the share of the intro ride spent sliding along the belt; the rest is the arc into the slot
const ARC = { intro: 0.9, move: 1.2 }; // how high a board rises above the straight line, mid-way
const PULSE = { s: 0.8, grow: 0.35 }; // the marker grows to 1.35× and back, twice, in 0.8 s
const LIFT = BOARD.h * 2; // a board under the mouse rises this much
const TAP_SLOP_PX = 6; // a pointer that moves this far is a drag or a scroll, not a tap

export function createSortScene({ canvas, boards, threshold, gpu, quality, reduceMotion, onFirstFrame, onError, onPick }) {
  const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const tier = pickTier({ isMobile, deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, maxTextureSize: gpu?.maxTextureSize, override: quality });
  const shadows = tier !== 'low';
  const governor = createGovernor({ minDpr: 0.75, maxDpr: Math.min(devicePixelRatio, MAX_DPR[tier]) });
  const ranked = placement(boards, 0).map((p) => p.id); // a board's rank never changes with the threshold
  // Per board id: its meshes; `tray`, where the threshold sends it; `at`, the tray it last landed in (null while still
  // in the machine); `pos`, where it is (before a hover lift); `flight`, a move under way; `next`, a move waiting for its
  // start; `pulse`, its marker pulsing.
  const pieces = new Map();
  const hits = []; // the board meshes a tap can hit
  const textures = [];
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3();
  let renderer = null, scene = null, camera = null, topMat = null, signs = null, sizes = null, sight = null;
  let current = null, intro = !reduceMotion, sceneTime = 0, hovered = null, tap = null, picked = null;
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
  function isMoving() {
    if (intro) return true;
    for (const p of pieces.values()) if (p.flight || p.next || p.pulse) return true;
    return false;
  }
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
    if (!canRun() || !(wantFrame || isMoving())) return;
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
      // the time since the previous frame of this run; the first frame of a run (after idle, hidden, off screen) gets 0
      const dt = lastStamp === null ? 0 : Math.max(0, (now - lastStamp) / 1000);
      if (lastStamp !== null && dt < 0.25 && governor.sample(dt)) sizeTo(); // a new pixel ratio, before this frame
      const moved = isMoving();
      sceneTime += Math.min(dt, MAX_STEP_S);
      if (intro) stepIntro();
      stepMoves();
      if (moved && shadows) renderer.shadowMap.needsUpdate = true;
      draw();
      if (document.hidden) wantFrame = true; // drawn in a background tab: draw it again once the tab is in front
      if (isMoving() && canRun()) {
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
  const slot = (p) => {
    const { x, z } = boardXZ(p.tray, p.rank);
    return { x, y: REST_Y, z };
  };
  /** Puts a board's meshes where it is; a resting board under the mouse sits a little higher. */
  function pose(p) {
    p.group.position.set(p.pos.x, p.pos.y + (p.id === hovered && !p.flight ? LIFT : 0), p.pos.z);
  }
  function moveTo(p, pos) {
    p.pos = pos;
    pose(p);
  }
  /** A board arrives in `tray`: its marks follow, and its marker pulses if it has just become missed (`animate`). */
  function land(p, tray, animate) {
    p.at = tray;
    const missed = tray === 'cleared' && p.real;
    p.pulse = missed && animate && !p.marks.visible && !reduceMotion ? { start: sceneTime } : null;
    if (!p.pulse) p.marker.scale.setScalar(1);
    p.marks.visible = missed;
  }
  /** Each sign counts the boards that have landed in its tray; a board in flight counts where it came from. */
  function countSigns() {
    const n = { people: 0, cleared: 0 };
    for (const p of pieces.values()) if (p.at) n[p.at]++;
    for (const tray of TRAYS) signs[tray](n[tray]);
  }

  /** Every board straight into its slot, the marks and signs to match, no pulse: no intro, or one cut short. */
  function settle() {
    for (const p of pieces.values()) {
      p.group.visible = true;
      p.flight = p.next = null;
      moveTo(p, slot(p));
      land(p, p.tray, false);
    }
    countSigns();
    if (shadows) renderer.shadowMap.needsUpdate = true;
  }
  function finishIntro() {
    if (!intro) return;
    intro = false;
    settle();
    request();
  }

  /** The intro at sceneTime: each board appears at the machine's opening at its delay, slides along the belt to its
   * end, then arcs up into its slot, RIDE_S in all. It ends when every board has landed. */
  function stepIntro() {
    let landed = 0, arrived = false;
    for (const p of pieces.values()) {
      const t = sceneTime - p.introDelay;
      p.group.visible = t >= 0;
      if (t < 0) continue;
      const u = t / RIDE_S;
      if (u < ON_BELT) moveTo(p, { x: 0, y: BELT_Y, z: OPENING_Z + (BELT_END.z - OPENING_Z) * (u / ON_BELT) });
      else if (u < 1) moveTo(p, arcPoint(BELT_END, slot(p), (u - ON_BELT) / (1 - ON_BELT), ARC.intro, 'out'));
      else {
        if (!p.at) {
          moveTo(p, slot(p));
          land(p, p.tray, true);
          arrived = true;
        }
        landed++;
      }
    }
    if (arrived) countSigns();
    if (landed === pieces.size) intro = false;
  }

  /** Moves and pulses at sceneTime. A waiting move starts from wherever the board is when its delay is up. */
  function stepMoves() {
    let arrived = false;
    for (const p of pieces.values()) {
      if (p.next && sceneTime >= p.next.start) {
        p.flight = { from: p.pos, to: slot(p), tray: p.tray, start: p.next.start };
        p.next = null;
      }
      if (p.flight) {
        const k = (sceneTime - p.flight.start) / MOVE_S;
        if (k < 1) moveTo(p, arcPoint(p.flight.from, p.flight.to, k, ARC.move));
        else {
          const { to, tray } = p.flight;
          p.flight = null;
          moveTo(p, to);
          land(p, tray, true);
          arrived = true;
        }
      }
      if (p.pulse) {
        const k = (sceneTime - p.pulse.start) / PULSE.s;
        p.marker.scale.setScalar(k < 1 ? 1 + PULSE.grow * Math.sin(Math.PI * ((2 * k) % 1)) : 1);
        if (k >= 1) p.pulse = null;
      }
    }
    if (arrived) countSigns();
  }

  /** A board whose tray changed: with reduced motion it jumps there; otherwise it flies there after `delay` ms, unless
   * it is already there or on its way. Nothing queues: a newer target replaces a waiting one. */
  function retarget(p, delay) {
    if (reduceMotion) {
      p.flight = p.next = null;
      moveTo(p, slot(p));
      land(p, p.tray, false);
      return;
    }
    const heading = p.flight ? p.flight.tray : p.at;
    p.next = heading === p.tray ? null : { start: sceneTime + delay / 1000 };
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
    for (const p of pieces.values()) {
      v.copy(p.group.position).project(camera);
      points.push({ id: p.id, x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height });
    }
    return pickNearest(points, x, y, TAP_RADIUS_PX);
  }
  function setHover(id) {
    if (id === hovered) return;
    const was = hovered;
    hovered = id;
    for (const k of [was, id]) if (k) pose(pieces.get(k));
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
    if (e.pointerType === 'mouse' && frames && !intro) setHover(boardAt(e, false));
  });
  const onUp = safe((e) => {
    const down = tap;
    tap = null;
    if (!down || e.pointerId !== down.id || Math.hypot(e.clientX - down.x, e.clientY - down.y) >= TAP_SLOP_PX) return;
    if (!frames) return;
    if (intro) return finishIntro(); // a tap during the intro only ends it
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
    const delays = new Map(introSchedule(boards).map((s) => [s.id, s.delay / 1000]));
    const real = new Set(boards.filter((b) => b.truth === 'real').map((b) => b.id));
    current = Number(threshold);
    for (const p of placement(boards, current)) {
      const part = made.parts.get(p.id);
      pieces.set(p.id, { ...part, id: p.id, rank: p.rank, real: real.has(p.id), introDelay: delays.get(p.id), tray: p.tray,
        at: null, pos: null, flight: null, next: null, pulse: null });
      hits.push(...part.hits);
    }
    if (intro) {
      for (const p of pieces.values()) {
        p.group.visible = false; // inside the machine until its turn
        moveTo(p, { x: 0, y: BELT_Y, z: OPENING_Z });
      }
      countSigns(); // both trays start empty
    } else settle();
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
      if (dead || Number(t) === current) return;
      try {
        finishIntro();
        setHover(null); // a board flying away must not stay lifted
        const list = moves(boards, current, t);
        current = Number(t);
        for (const m of list) {
          const p = pieces.get(m.id);
          p.tray = m.to;
          retarget(p, m.delay);
        }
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
      return { tier, frames, dpr: renderer ? renderer.getPixelRatio() : 0, moving: isMoving() };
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
