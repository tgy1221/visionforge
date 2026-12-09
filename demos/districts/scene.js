// A district in 3D from open map data: buildings rise in a wave from the landmark, day turns to night, windows light,
// the camera circles the landmark, then you drag to look around. Scene time, not the wall clock.
// Ported from a private trial (8 Dec 2026). Timing and camera come from rules.js; text and loading from start.js.
import * as THREE from 'three';
import { INTRO_END, riseDelay, skyNight, windowsLit, introCamera, initialTime, pixelRatio, fov } from './rules.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const upFacing = (a, b, c) => {
  const u = b.clone().sub(a), v = c.clone().sub(a);
  return u.z * v.x - u.x * v.z >= 0;
};
const ringsOf = (o, inners) => [o, ...inners].map((f) => {
  const r = [];
  for (let i = 0; i < f.length; i += 2) r.push([f[i], f[i + 1]]);
  return r;
});

// ---------------------------------------------------------------- geometry
function buildingArrays(data) {
  const B = { pos: [], nor: [], delay: [], info: [] };
  const push = (a, b, c, n, d, u, kind, seed, flags) => {
    for (const [p, uu] of [[a, u[0]], [b, u[1]], [c, u[2]]]) {
      B.pos.push(p.x, p.y, p.z);
      B.nor.push(n.x, n.y, n.z);
      B.delay.push(d);
      B.info.push(uu, kind, seed, flags);
    }
  };
  data.buildings.forEach((bd, idx) => {
    const rings = ringsOf(bd.o, bd.i);
    const c = rings[0].reduce((s, p) => [s[0] + p[0] / rings[0].length, s[1] + p[1] / rings[0].length], [0, 0]);
    const d = riseDelay(Math.hypot(c[0], c[1]), data.radius);
    const seed = ((idx * 9301 + 49297) % 233280) / 233280;
    const flags = bd.l + 2 * bd.g;
    for (const ring of rings) {
      let u = 0;
      for (let i = 0; i < ring.length; i++) {
        const [px, pz] = ring[i], [qx, qz] = ring[(i + 1) % ring.length];
        const dx = qx - px, dz = qz - pz, len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const n = v3(dz / len, 0, -dx / len);
        const p = v3(px, bd.m, pz), pt = v3(px, bd.h, pz), qq = v3(qx, bd.m, qz), qt = v3(qx, bd.h, qz);
        push(p, qt, qq, n, d, [u, u + len, u + len], 1, seed, flags);
        push(p, pt, qt, n, d, [u, u, u + len], 1, seed, flags);
        u += len;
      }
    }
    const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z));
    const holes = rings.slice(1).map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)));
    const all = [...contour, ...holes.flat()];
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, holes)) {
      let a = v3(all[i].x, bd.h, all[i].y), b = v3(all[j].x, bd.h, all[j].y), cc = v3(all[k].x, bd.h, all[k].y);
      if (!upFacing(a, b, cc)) [b, cc] = [cc, b];
      push(a, b, cc, v3(0, 1, 0), d, [0, 0, 0], 0, seed, flags);
    }
  });
  const spire = data.landmark?.spire;
  if (spire) { // a thin six-sided needle from the top part to the mapped height
    const { from, to, at: [sx, sz] } = spire, r = 3.5, top = v3(sx, to, sz);
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
      const p = v3(sx + r * Math.cos(a0), from, sz + r * Math.sin(a0)), q = v3(sx + r * Math.cos(a1), from, sz + r * Math.sin(a1));
      const n = v3(Math.cos((a0 + a1) / 2), 0.05, Math.sin((a0 + a1) / 2)).normalize();
      const tri = upFacing(p, q, top) ? [p, top, q] : [p, q, top];
      push(...tri, n, riseDelay(0, data.radius), [0, 0, 0], 0, 0.5, 1);
    }
  }
  return B;
}

function flatGeo(polys) { // [{o, i}] -> one up-facing BufferGeometry at y = 0
  const pos = [];
  for (const pl of polys) {
    const rings = ringsOf(pl.o, pl.i);
    const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z));
    const holes = rings.slice(1).map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)));
    const all = [...contour, ...holes.flat()];
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, holes)) {
      let a = v3(all[i].x, 0, all[i].y), b = v3(all[j].x, 0, all[j].y), c = v3(all[k].x, 0, all[k].y);
      if (!upFacing(a, b, c)) [b, c] = [c, b];
      pos.push(a.x, 0, a.z, b.x, 0, b.z, c.x, 0, c.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function roadGeo(roads) {
  const pos = [];
  for (const { p, w } of roads) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.01) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len, h = w / 2;
      const a = [ax - dx * h * 0.5, az - dz * h * 0.5], b = [bx + dx * h * 0.5, bz + dz * h * 0.5];
      const l = [-dz * h, dx * h];
      const P = [[a[0] + l[0], a[1] + l[1]], [b[0] + l[0], b[1] + l[1]], [b[0] - l[0], b[1] - l[1]], [a[0] - l[0], a[1] - l[1]]].map(([x, z]) => v3(x, 0, z));
      for (const [i0, i1, i2] of [[0, 1, 2], [0, 2, 3]]) {
        let A = P[i0], Bv = P[i1], Cv = P[i2];
        if (!upFacing(A, Bv, Cv)) [Bv, Cv] = [Cv, Bv];
        pos.push(A.x, 0, A.z, Bv.x, 0, Bv.z, Cv.x, 0, Cv.z);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

// ---------------------------------------------------------------- materials
const fogV = 'varying float vFogDepth;';
function materials() {
  const U = {
    uT: { value: 0 }, uNight: { value: 0 }, uLit: { value: 0 }, uGuess: { value: 0 },
    uSunDir: { value: v3(0.45, 0.8, 0.35).normalize() }, uFog: { value: new THREE.Color() },
    uFogNear: { value: 1100 }, uFogFar: { value: 3000 },
  };
  const building = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute float aDelay; attribute vec4 aInfo; uniform float uT;
      varying vec3 vN; varying vec4 vInfo; varying float vY; ${fogV}
      void main() {
        float r = clamp((uT - aDelay) / 1.4, 0.0, 1.0); r = 1.0 - pow(1.0 - r, 3.0);
        vec3 p = position; p.y *= max(r, 0.003);
        vY = position.y; vN = normal; vInfo = aInfo;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uNight, uLit, uGuess, uFogNear, uFogFar; uniform vec3 uSunDir, uFog;
      varying vec3 vN; varying vec4 vInfo; varying float vY; ${fogV}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 n = normalize(vN);
        float wall = vInfo.y, seed = vInfo.z, flags = vInfo.w;
        float lm = mod(flags, 2.0), guessed = step(1.5, flags);
        vec3 base = mix(vec3(0.80, 0.77, 0.71), vec3(0.60, 0.65, 0.72), hash(vec2(seed, 3.1)));
        if (lm > 0.5) base = vec3(0.66, 0.76, 0.86);
        float diff = max(dot(n, normalize(uSunDir)), 0.0), sky = 0.55 + 0.45 * n.y;
        vec3 col = mix(base * (0.42 * sky + 0.72 * diff), base * (0.05 + 0.09 * sky) + vec3(0.015, 0.02, 0.05), uNight);
        if (wall > 0.5) {
          vec2 g = vec2(vInfo.x / 3.2, vY / 3.4), cell = floor(g), f = fract(g);
          float win = step(0.18, f.x) * step(f.x, 0.82) * step(0.28, f.y) * step(f.y, 0.78);
          float h = hash(cell + seed * 17.0);
          float lit = step(h, uLit * (lm > 0.5 ? 0.85 : 0.5));
          vec3 warm = mix(vec3(1.0, 0.76, 0.42), vec3(0.78, 0.88, 1.0), step(0.62, hash(cell.yx + seed)));
          col = mix(col, col * 0.62 + vec3(0.04, 0.06, 0.09), win * 0.55 * (1.0 - uNight));
          col += win * lit * warm * (0.85 + 0.35 * hash(cell * 1.7)) * uNight;
        }
        if (lm > 0.5) col += vec3(0.25, 0.5, 0.95) * smoothstep(420.0, 640.0, vY) * uNight * 0.9;
        col = mix(col, vec3(1.0, 0.36, 0.12) * (0.45 + 0.35 * sky), uGuess * guessed * 0.85); // shows by day and by night
        gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogNear, uFogFar, vFogDepth)), 1.0);
      }`,
  });
  const flat = (day, night, glow = 0) => new THREE.ShaderMaterial({
    uniforms: { ...U, uDay: { value: new THREE.Color(day) }, uNightC: { value: new THREE.Color(night) }, uGlow: { value: glow } },
    depthWrite: false,
    vertexShader: `${fogV} void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uDay, uNightC, uFog; uniform float uNight, uGlow, uFogNear, uFogFar; ${fogV}
      void main() { vec3 c = mix(uDay, uNightC + uGlow * vec3(1.0, 0.6, 0.28), uNight);
        gl_FragColor = vec4(mix(c, uFog, smoothstep(uFogNear, uFogFar, vFogDepth)), 1.0); }`,
  });
  return { U, building, flat };
}

const DAY = new THREE.Color('#9ec2e2'), DUSK = new THREE.Color('#d9825a'), NIGHT = new THREE.Color('#090c18');

/**
 * Draws one place file on `canvas`. Returns { setGuessed(on), replay(), dispose() }.
 * reduceMotion: open on the finished night view, no rise and no orbit. phone: pixel ratio capped at 1.5.
 * debug: render with preserveDrawingBuffer and expose window.__advance(dt) and window.__info().
 */
// onLost(): called when the GPU context is gone for good (lost, and not back within 3 s while the page is in view).
export function createScene(canvas, data, { reduceMotion = false, phone = false, debug = false, onLost = () => {} } = {}) {
  const LM = data.landmark;
  const FOCUS = LM?.spire?.at ?? LM?.top ?? LM?.at ?? [0, 0]; // the camera circles the landmark, not the searched point
  const lmH = LM?.spire?.to ?? LM?.h ?? 200; // frame the whole landmark, spire included
  const R = data.radius;

  const dpr = pixelRatio(window.devicePixelRatio, phone);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 2, preserveDrawingBuffer: debug });
  renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 5, 7000);
  const { U, building, flat } = materials();

  const meshes = [
    new THREE.Mesh(new THREE.CircleGeometry(R * 4, 96).rotateX(-Math.PI / 2), flat('#b9b4a8', '#0d0f16')),
    new THREE.Mesh(flatGeo(data.water), flat('#6f98b8', '#0a1426')),
    new THREE.Mesh(flatGeo(data.parks), flat('#8fae7c', '#0c1a12')),
    new THREE.Mesh(roadGeo(data.roads), flat('#8e8a82', '#151618', 0.13)),
  ];
  meshes.forEach((m, i) => { m.renderOrder = i; scene.add(m); });
  const B = buildingArrays(data);
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  bg.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
  bg.setAttribute('aDelay', new THREE.Float32BufferAttribute(B.delay, 1));
  bg.setAttribute('aInfo', new THREE.Float32BufferAttribute(B.info, 4));
  const buildings = new THREE.Mesh(bg, building);
  buildings.renderOrder = 10;
  scene.add(buildings);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true }));
  beacon.position.set(FOCUS[0], (LM?.spire ? LM.spire.to : LM?.h ?? 0) + 2, FOCUS[1]);
  beacon.renderOrder = 11;
  scene.add(beacon);
  meshes.push(buildings, beacon);

  // ---------------------------------------------------------------- time, sky, camera
  let t = initialTime(reduceMotion), user = reduceMotion, running = false, last = 0, raf = 0, lost = false, lostTimer = 0;
  const cam = introCamera(t, lmH);
  function place() {
    const ce = Math.cos(cam.el);
    camera.position.set(FOCUS[0] + cam.rad * ce * Math.sin(cam.az), cam.ty + cam.rad * Math.sin(cam.el), FOCUS[1] + cam.rad * ce * Math.cos(cam.az));
    camera.lookAt(FOCUS[0], cam.ty, FOCUS[1]);
  }
  function apply(time) {
    U.uT.value = time;
    const night = skyNight(time);
    U.uNight.value = night;
    U.uLit.value = windowsLit(time);
    const sky = night < 0.5 ? DAY.clone().lerp(DUSK, night * 2) : DUSK.clone().lerp(NIGHT, night * 2 - 1);
    scene.background = sky;
    U.uFog.value.copy(sky);
    U.uSunDir.value.set(0.45, 0.8 + (0.12 - 0.8) * night, 0.35).normalize();
    beacon.material.opacity = night * (0.35 + 0.65 * (reduceMotion || Math.sin(time * 3.2) > 0.2 ? 1 : 0));
    beacon.visible = time > 2.5;
    if (!user) Object.assign(cam, introCamera(time, lmH));
    place();
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = fov(w, h);
    camera.updateProjectionMatrix();
  }
  function render() {
    if (lost) return;
    apply(t);
    renderer.render(scene, camera);
  }
  function frame(now) {
    raf = 0;
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    t += dt;
    render();
    if (t > INTRO_END + 2) running = false; // the intro is over: from here the view is drawn on input only
    else raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || lost || document.hidden || reduceMotion || t > INTRO_END + 2) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  // one loop at most: a frame still queued from before a pause is cancelled, never left to run beside a new one
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  const redraw = () => { if (!running) render(); };

  // ---------------------------------------------------------------- input: drag to turn, wheel or pinch to zoom
  const ptrs = new Map();
  let pinch = 0;
  const on = [];
  const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); on.push([target, type, fn, opts]); };
  // The intro camera stops only when the visitor actually turns or zooms: a tap, or a touch the browser turns into a
  // page scroll (pointercancel, no move), leaves it running.
  listen(canvas, 'pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); });
  const up = (e) => { ptrs.delete(e.pointerId); pinch = 0; };
  listen(canvas, 'pointerup', up);
  listen(canvas, 'pointercancel', up);
  listen(canvas, 'pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    const [x0, y0] = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (e.clientX === x0 && e.clientY === y0) return;
    user = true;
    if (ptrs.size === 1) {
      cam.az -= (e.clientX - x0) * 0.005;
      cam.el = Math.min(Math.max(cam.el + (e.clientY - y0) * 0.004, 0.06), 1.45);
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) cam.rad = Math.min(Math.max(cam.rad * (pinch / d), 220), 2800);
      pinch = d;
    }
    redraw();
  });
  listen(canvas, 'wheel', (e) => {
    e.preventDefault();
    user = true;
    cam.rad = Math.min(Math.max(cam.rad * Math.exp(e.deltaY * 0.001), 220), 2800);
    redraw();
  }, { passive: false });
  // Two fingers belong to the 3D view (pinch), one finger can still scroll the page (touch-action: pan-y).
  const holdPinch = (e) => { if (e.touches.length > 1) e.preventDefault(); };
  listen(canvas, 'touchstart', holdPinch, { passive: false });
  listen(canvas, 'touchmove', holdPinch, { passive: false });
  // A lost GPU context (app switch, memory pressure): wait for it to come back, then draw again; if it is still gone
  // after 3 s in view, hand over to the plain page instead of leaving an empty box.
  const giveUp = () => { lostTimer = 0; if (lost && !document.hidden) onLost(); };
  const waitForRestore = () => { clearTimeout(lostTimer); lostTimer = setTimeout(giveUp, 3000); };
  listen(canvas, 'webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    stop();
    if (!document.hidden) waitForRestore();
  });
  listen(canvas, 'webglcontextrestored', () => {
    lost = false;
    clearTimeout(lostTimer);
    lostTimer = 0;
    render();
    start();
  });
  listen(document, 'visibilitychange', () => {
    if (document.hidden) {
      stop();
      clearTimeout(lostTimer);
      lostTimer = 0;
    } else if (lost) waitForRestore();
    else {
      render();
      start();
    }
  });
  listen(window, 'resize', () => { resize(); redraw(); });

  resize();
  render();
  start();

  if (debug) {
    window.__advance = (dt) => { t += dt; render(); return { t, user, cam: { ...cam } }; };
    window.__info = () => ({ t, drawCalls: renderer.info.render.calls, vertices: B.pos.length / 3, pixelRatio: renderer.getPixelRatio(), running });
  }

  return {
    setGuessed(onOff) { U.uGuess.value = onOff ? 1 : 0; redraw(); },
    replay() {
      t = initialTime(reduceMotion);
      user = reduceMotion;
      Object.assign(cam, introCamera(t, lmH));
      render();
      start();
    },
    dispose() {
      stop();
      clearTimeout(lostTimer);
      for (const [target, type, fn, opts] of on) target.removeEventListener(type, fn, opts);
      for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); }
      renderer.dispose();
    },
  };
}
