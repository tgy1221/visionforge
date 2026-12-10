// The live 3D Abang Tapi (three.js, loaded only by a dynamic import from main.js, so the page works without it).
// The model, its skeleton and its moves come from abang-tapi.glb (scripts/character/build_tapir.py); look.js dresses it
// (fur, cloth, eyes, lights). This file plays the moves, switches outfits, swings the ears and apron strings with
// springs.js, and renders the sticker.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { pickTier, createGovernor, wantsAntialias } from '../cafe-3d/perf.js';
import { MOVES, OUTFITS, ACCESSORIES, SPRING_CHAINS, STICKER, FUR_SHELLS, EYES, nextMove, springFor, framing, shaderReport } from './character.js';
import { blinks, closure, untilNextBlink, BLINK } from './blink.js';
import { dressUp, addLights } from './look.js';
import { drawTiles } from './textures.js';
import { createChain, step, drawn } from './springs.js';
import { canvasToBlob, outline } from './sticker.js';

const DEG = Math.PI / 180;
const FADE = 0.25;               // seconds to blend from one move to the next
const MAX_DT = 0.1;              // a frame after a pause never jumps the moves further than this
const ZOOM_S = 0.6;              // seconds to ease into or out of Close up
const MAX_DPR = { low: 1.5, mid: 2, high: 2 };
const FOV = 30;
const TARGET = new THREE.Vector3(0, 0.8, 0);
const HALF = { up: 0.95, side: 0.62 }; // half his height and width, with room for raised arms and the songkok
const BG = '#f4ede2';

// three.js renames nodes the way its animation tracks do ('ear.L' becomes 'earL')
const nodeName = (n) => THREE.PropertyBinding.sanitizeNodeName(n);

export function createCharacterView({ canvas, gpu, reduceMotion, quality, onFirstFrame, onMove = () => {}, onError }) {
  const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const tier = pickTier({ isMobile, deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, maxTextureSize: gpu.maxTextureSize, override: quality });
  const maxDpr = Math.min(devicePixelRatio, MAX_DPR[tier]);
  // alpha, so the sticker can be drawn on a see-through background; the page view has an opaque one
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: wantsAntialias(devicePixelRatio, MAX_DPR[tier]), alpha: true });
  renderer.setPixelRatio(maxDpr);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const governor = createGovernor({ minDpr: Math.min(0.75, maxDpr), maxDpr });

  const scene = new THREE.Scene();
  const background = new THREE.Color(BG);
  scene.background = background;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environmentIntensity = 0.8;
  const lights = addLights(scene);
  // a soft contact shadow, painted (no shadow maps)
  const sh = document.createElement('canvas');
  sh.width = sh.height = 128;
  const sg = sh.getContext('2d'), grad = sg.createRadialGradient(64, 64, 6, 64, 64, 64);
  grad.addColorStop(0, 'rgba(60,40,25,0.42)');
  grad.addColorStop(1, 'rgba(60,40,25,0)');
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  scene.add(shadow);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.1;
  controls.enablePan = false;
  controls.minPolarAngle = 40 * DEG;
  controls.maxPolarAngle = 98 * DEG;
  controls.minDistance = 1.6;
  controls.maxDistance = 7;
  let interacted = false;
  controls.addEventListener('start', () => { interacted = true; });

  // far enough back that all of him (or his head and chest, in Close up) fits, whatever the shape of the view
  let closeUp = false, zoom = null; // zoom: an ease from one view to the other, in progress
  const home = (aspect) => {
    const f = framing(closeUp, aspect), az = 22 * DEG, pol = 84 * DEG, t = controls.target.fromArray(f.target), d = f.distance;
    camera.position.set(t.x + d * Math.sin(pol) * Math.sin(az), t.y + d * Math.cos(pol), t.z + d * Math.sin(pol) * Math.cos(az));
  };
  // ease the target and the distance to the other view, keeping the angle the visitor is looking from
  function zoomTo(on) {
    closeUp = on;
    const f = framing(on, camera.aspect);
    zoom = { from: controls.target.clone(), to: new THREE.Vector3().fromArray(f.target), d0: camera.position.distanceTo(controls.target), d1: f.distance, t0: performance.now() };
    if (reduceMotion) zoom.t0 = -Infinity;
    wake(ZOOM_S + 0.2);
  }
  const zdir = new THREE.Vector3();
  function stepZoom(now) {
    if (!zoom) return;
    const k = Math.min(1, (now - zoom.t0) / (ZOOM_S * 1000)), e = k * k * (3 - 2 * k);
    zdir.copy(camera.position).sub(controls.target).normalize();
    controls.target.lerpVectors(zoom.from, zoom.to, e);
    camera.position.copy(controls.target).addScaledVector(zdir, zoom.d0 + (zoom.d1 - zoom.d0) * e);
    if (k >= 1) zoom = null;
  }

  // blinks: the cartoon eyes squash shut, by scaling the lids bone's y (it stands upright at eye height)
  const HOUR = 3600, BLINKS = blinks(1221, HOUR), born = performance.now();
  let lids = null;
  const clockS = () => ((performance.now() - born) / 1000) % HOUR;
  function blink() {
    if (!lids) return;
    lids.scale.y = 1 - (1 - EYES.closedScale) * closure(clockS(), BLINKS);
  }
  // under reduced motion nothing else keeps drawing, so wake for each blink (round the hour, too)
  let blinkTimer = 0;
  function wakeForBlink() {
    clearTimeout(blinkTimer);
    const wait = untilNextBlink(clockS(), BLINKS, HOUR);
    if (wait !== null) blinkTimer = setTimeout(() => wake(BLINK.close + BLINK.open + 0.05), wait * 1000);
  }

  let model = null, mixer = null, look = null, current = 'idle', outfitId = OUTFITS[0].id;
  const actions = {}, parts = {}, chains = [];

  function applyOutfit() {
    if (!model) return;
    const o = OUTFITS.find((x) => x.id === outfitId) ?? OUTFITS[0];
    for (const name of ACCESSORIES) if (parts[name]) parts[name].visible = o.show.includes(name);
    look.setOutfit({ apron: o.apron, trim: o.trim });
    wake(0.2);
  }

  // Blend to a move (or back to idle). A one-off holds its last pose until the 'finished' event fades it to idle.
  function go(id) {
    const next = actions[id];
    if (!next) return;
    const prev = actions[current];
    const loop = id === 'idle' || MOVES.find((m) => m.id === id)?.loop;
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = !loop;
    next.play();
    if (prev && prev !== next) prev.crossFadeTo(next, FADE, false);
    current = id;
    onMove(id);
    wake(FADE + 1.5);
  }

  // --- springs: each chain's points follow where the animation puts its bones, then the bones turn to point at them
  const v = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Quaternion(), pq = new THREE.Quaternion(), pqi = new THREE.Quaternion();
  function setupSprings() {
    for (const names of SPRING_CHAINS) {
      const bones = names.map((n) => model.getObjectByName(nodeName(n)));
      const s = springFor(names[0]);
      if (!s || bones.some((b) => !b)) continue;
      // where each bone's tip sits in its own space: the next bone's head, or `tip` along the bone (+Y) for the last
      const tips = bones.map((b, i) => (i < bones.length - 1 ? bones[i + 1].position.clone() : new THREE.Vector3(0, s.tip, 0)));
      chains.push({ bones, tips, rest: bones.map((b) => b.quaternion.clone()), points: Array.from({ length: bones.length + 1 }, () => [0, 0, 0]), sim: null, s });
    }
  }
  function swing(dt) {
    for (const c of chains) {
      c.bones.forEach((b, i) => b.quaternion.copy(c.rest[i]));
      c.bones[0].updateWorldMatrix(true, true);
      c.bones.forEach((b, i) => b.getWorldPosition(v).toArray(c.points[i]));
      v.copy(c.tips.at(-1)).applyMatrix4(c.bones.at(-1).matrixWorld).toArray(c.points.at(-1));
      if (!c.sim) c.sim = createChain({ points: c.points, stiffness: c.s.stiffness, damping: c.s.damping, gravity: c.s.gravity });
      step(c.sim, c.points, dt);
      const pts = drawn(c.sim); // between the last two fixed steps, so the swing moves on every frame
      c.bones.forEach((b, i) => {
        b.updateWorldMatrix(true, false);
        const head = b.getWorldPosition(v);
        const now = w.copy(c.tips[i]).applyMatrix4(b.matrixWorld).sub(head).normalize();
        const want = u.fromArray(pts[i + 1]).sub(head).normalize();
        q.setFromUnitVectors(now, want);
        b.parent.getWorldQuaternion(pq);
        // turn in world space, written in the parent's space: local' = parent⁻¹ · turn · parent · local
        b.quaternion.premultiply(pqi.copy(pq).invert().multiply(q).multiply(pq));
        b.updateWorldMatrix(false, true);
      });
    }
  }

  function tick(dt) {
    if (!model) return;
    dt = Math.min(dt, MAX_DT);
    mixer.update(dt);
    swing(dt);
    blink();
  }

  // draw while something moves: always (he breathes), or under reduced motion only while a move, a fade, a drag or a
  // swing is still settling; stop when the tab is hidden or the view is off screen
  let queued = false, frames = 0, dead = false, shown = false, onScreen = true, last = 0, awakeUntil = 0;
  const animating = () => model && (!reduceMotion || current !== 'idle' || zoom || performance.now() < awakeUntil);
  const request = () => {
    // the first frame draws even off screen (a page brought back scrolled down), so the controls switch on
    if (queued || dead || document.hidden || (shown && !onScreen)) return;
    queued = true;
    requestAnimationFrame(frame);
  };
  function wake(seconds) {
    awakeUntil = Math.max(awakeUntil, performance.now() + seconds * 1000);
    request();
  }
  function frame(now) {
    queued = false;
    if (dead) return;
    try {
      const dt = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      tick(dt);
      stepZoom(now);
      const moved = controls.update();
      lights.follow(controls.getAzimuthalAngle());
      renderer.render(scene, camera);
      frames++;
      if (model && !shown) {
        shown = true;
        onFirstFrame();
        later(prewarm);
      }
      const dpr = model && !reduceMotion ? governor.sample(Math.min(dt, MAX_DT)) : null;
      if (dpr) {
        renderer.setPixelRatio(dpr);
        resize();
      }
      if (moved || animating()) request();
      else {
        last = 0; // the next frame starts fresh instead of counting the pause
        if (model && reduceMotion) wakeForBlink();
      }
    } catch (err) {
      if (stop()) onError(err);
    }
  }
  // After the first frame, when the browser is idle: build the shaders of the parts no outfit has shown yet (a hidden
  // part's shader is otherwise built the first time it shows, which stalls that frame) and send every texture to the
  // GPU, so the first festive switch is as smooth as the rest.
  const later = window.requestIdleCallback ?? ((f) => setTimeout(f, 50));
  function prewarm() {
    if (dead) return;
    renderer.compileAsync(scene, camera)
      .then(() => { if (!dead) for (const t of look.textures) renderer.initTexture(t); })
      .catch((err) => console.warn('3D character: could not build the outfits ahead of time', err));
  }
  // stop for good: free the GPU and the listeners (the page shows the poster); false if it had already stopped
  function stop(lost = false) {
    if (dead) return false;
    dead = true;
    clearTimeout(blinkTimer);
    controls.dispose();
    seen.disconnect();
    sized.disconnect();
    renderer.dispose();
    if (!lost) renderer.forceContextLoss();
    return true;
  }
  controls.addEventListener('change', request);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    request();
  });
  const seen = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1).isIntersecting;
    last = 0;
    request();
  });
  seen.observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (stop(true)) onError(new Error('WebGL context lost'));
  });

  function resize() {
    const wd = canvas.clientWidth, ht = canvas.clientHeight;
    if (!wd || !ht) return;
    renderer.setSize(wd, ht, false);
    camera.aspect = wd / ht;
    camera.updateProjectionMatrix();
    if (!interacted) home(camera.aspect);
    request();
  }
  const sized = new ResizeObserver(resize);
  sized.observe(canvas);
  resize();

  // the fur and cloth patterns are drawn while the model downloads, a tile at a time
  Promise.all([new GLTFLoader().loadAsync(new URL('abang-tapi.glb', import.meta.url).href), drawTiles(1221)]).then(([gltf, tiles]) => {
    if (dead) return;
    model = gltf.scene;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false; // skinned bounds are from the rest pose; a bow or a wave can leave them
    });
    look = dressUp(model, { shells: FUR_SHELLS[tier], msaa: !!renderer.getContext().getContextAttributes()?.antialias, tiles });
    // a phone whose GPU can't compile the look's shaders still gets him, in the model's own plain materials
    renderer.debug.onShaderError = (gl, program, vs, fs) => {
      console.warn(`3D character: a shader did not compile here, so the plain look is used.\n${shaderReport(gl, program, vs, fs)}`);
      look.plain();
    };
    for (const name of ACCESSORIES) parts[name] = model.getObjectByName(nodeName(name));
    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    if (!actions.idle) throw new Error('the model has no idle clip');
    actions.idle.timeScale = reduceMotion ? 0 : 1; // under reduced motion he stands still between moves
    actions.idle.play();
    mixer.addEventListener('finished', (e) => {
      if (e.action === actions[current]) go('idle');
    });
    scene.add(model);
    model.updateMatrixWorld(true);
    lids = model.getObjectByName('lids') ?? null;
    setupSprings();
    applyOutfit();
    if (!reduceMotion) go('wave'); // hello
    wake(0.5);
  }).catch((err) => {
    if (stop()) onError(err, 'load');
  });

  return {
    // returns the move now playing, or null when he idles
    play(moveId) {
      const next = model ? nextMove(current, moveId) : null;
      if (next) go(next);
      return current === 'idle' ? null : current;
    },
    setCloseUp(on) {
      if (!model || dead || on === closeUp) return;
      zoomTo(!!on);
    },
    setOutfit(id) {
      if (!OUTFITS.some((o) => o.id === id)) return;
      outfitId = id;
      applyOutfit();
    },
    // His pose and outfit right now, from the angle the visitor is looking, on a see-through square with a white
    // edge. Drawn at twice the size and scaled down for smooth edges, in the same task as the render, so the canvas
    // is read before the browser shows or clears it.
    sticker() {
      if (!model || dead) return Promise.reject(new Error('the 3D view is not running'));
      const size = STICKER.size, big = size * 2;
      const cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30);
      const dir = v.copy(camera.position).sub(controls.target).normalize();
      cam.position.copy(TARGET).addScaledVector(dir, (HALF.up + 0.12) / Math.tan((FOV / 2) * DEG) + 0.3);
      cam.lookAt(TARGET);
      const dpr = renderer.getPixelRatio(), was = renderer.getSize(new THREE.Vector2());
      const out = document.createElement('canvas');
      out.width = out.height = size;
      try {
        renderer.setDrawingBufferSize(big, big, 1);
        scene.background = null;
        shadow.visible = false;
        renderer.setClearColor(0x000000, 0);
        if (lids) lids.scale.y = 1; // eyes open: a sticker never catches him mid-blink
        renderer.render(scene, cam);
        outline(out.getContext('2d'), canvas, size, 6);
      } finally {
        blink();
        scene.background = background;
        shadow.visible = true;
        renderer.setDrawingBufferSize(was.x, was.y, dpr);
        renderer.render(scene, camera);
      }
      return canvasToBlob(out);
    },
    // for checking in a browser (?debug): step the moves and springs by dt seconds and draw
    advance(dt) {
      tick(dt);
      renderer.render(scene, camera);
    },
    get stats() {
      return { tier, frames, dpr: renderer.getPixelRatio(), move: current, outfit: outfitId, loaded: !!model, interacted, closeUp, clock: clockS() };
    },
  };
}
