// Kopi Contoh in 3D — light and the three moods. One sun with shadows, a hemisphere light, a soft
// environment for reflections, a gradient sky, fog, the shop's lamps, and the props that change with
// the mood. Moods crossfade over 1.2 s; the last one asked for always wins.
import * as THREE from 'three';
import { MOODS } from './data.js';
import { lerpMood } from './mood-math.js';

const FADE = 1.2;
const STORE = 'kopi-contoh-3d-mood';
// Full-strength values the presets scale (lights in candela-ish units, glows as emissive intensity).
const BASE = { interior: 10, fill: 7, spill: 7, lantern: 5, lanternGlow: 1.8, streetLamp: 45, lampGlow: 2.4, bulb: 3 };

export function savedMood() {
  try {
    const id = localStorage.getItem(STORE);
    return id && MOODS[id] ? id : null;
  } catch {
    return null;
  }
}

function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 top;
      uniform vec3 horizon;
      uniform vec3 ground;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = mix(horizon, top, smoothstep(0.0, 0.55, h));
        c = mix(c, ground, smoothstep(0.0, -0.35, h));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), mat);
  sky.name = 'sky';
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}

export function createMoodController({ scene, renderer, shop, mats, quality, initial = 'dusk' }) {
  const centre = new THREE.Vector3(-1.5, 0, -2);
  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 80 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.target.position.copy(centre);
  // A soft cool fill from the back right, so the side away from the sun keeps its shape.
  const fill = new THREE.DirectionalLight('#9fb4e6', 0);
  fill.position.set(14, 9, -10);
  const sky = makeSky();
  scene.add(hemi, sun, sun.target, fill, sky);
  scene.fog = new THREE.Fog();
  scene.background = null;
  // Reflections come from this mood's own sky (puddles mirror a purple dusk, a blue morning), with a
  // warm glow low on one side for the lit shop. Rebuilt when a mood settles.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = makeSky();
  const envGlow = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), new THREE.MeshBasicMaterial({ color: '#ffb46a' }));
  envGlow.position.set(0, 4, -60);
  envScene.add(envSky, envGlow);
  let envFor = null;
  let envTarget = null;
  const makeEnvironment = (p = envFor) => {
    if (!p) return;
    envFor = p;
    const u = envSky.material.uniforms;
    u.top.value.set(p.sky.top);
    u.horizon.value.set(p.sky.horizon);
    u.ground.value.set(p.fog.color);
    envGlow.material.color.set(p.interior.color).multiplyScalar(0.25 * p.interior.intensity * (1 - Math.min(1, p.sun.intensity / 3)));
    // Keep the render target: disposing only its texture frees nothing on the GPU.
    const next = pmrem.fromScene(envScene, 0.04);
    scene.environment = next.texture;
    envTarget?.dispose();
    envTarget = next;
  };
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const L = shop.lights;
  const glowMats = { lantern: mats.lantern, lampGlow: mats.lampGlow };
  const bulbs = shop.furniture.lamps.bulbs.material;
  const listeners = new Set();

  const apply = (p) => {
    const sk = sky.material.uniforms;
    sk.top.value.set(p.sky.top);
    sk.horizon.value.set(p.sky.horizon);
    sk.ground.value.set(p.fog.color);
    scene.fog.color.set(p.fog.color);
    scene.fog.near = p.fog.near;
    scene.fog.far = p.fog.far;
    sun.color.set(p.sun.color);
    sun.intensity = p.sun.intensity;
    sun.position.set(...p.sun.position).add(centre);
    hemi.color.set(p.hemi.sky);
    hemi.groundColor.set(p.hemi.ground);
    hemi.intensity = p.hemi.intensity;
    fill.color.set(p.hemi.sky);
    fill.intensity = 0.15 + p.hemi.intensity * 0.45;
    scene.environmentIntensity = 0.35 + p.hemi.intensity * 0.4;
    L.interior.color.set(p.interior.color);
    L.interior.intensity = BASE.interior * p.interior.intensity;
    L.spill.color.set(p.interior.color);
    L.spill.intensity = BASE.spill * p.interior.intensity * (0.35 + 0.65 * p.interior.fill);
    L.interiorFill.color.set(p.interior.color);
    L.interiorFill.intensity = BASE.fill * p.interior.intensity * p.interior.fill;
    bulbs.emissiveIntensity = BASE.bulb * Math.max(p.interior.intensity, 0.15);
    L.lantern.intensity = BASE.lantern * p.lantern;
    glowMats.lantern.emissiveIntensity = BASE.lanternGlow * Math.max(p.lantern, 0.08);
    L.streetLamp.intensity = BASE.streetLamp * p.streetLamp;
    glowMats.lampGlow.emissiveIntensity = BASE.lampGlow * p.streetLamp;
    renderer.toneMappingExposure = p.exposure;
    // Wet surfaces get smoother; the puddle shader (effects) does the rest.
    mats.asphalt.roughness = 1 - 0.62 * p.wetness;
    mats.walkway.roughness = 1 - 0.35 * p.wetness;
    mats.roof.roughness = 1 - 0.62 * p.wetness;
    mats.roof.envMapIntensity = 1 + 0.8 * p.wetness;
    mats.concrete.roughness = 0.9 - 0.4 * p.wetness;
  };

  let current = MOODS[initial] ? initial : 'dusk';
  let shown = MOODS[current]; // the preset on screen right now (may be mid-blend)
  let fade = null; // { from, to, id, t, resolve }
  let props = null;
  let shadowPending = true;

  const setProps = (p) => {
    const key = JSON.stringify(p.props);
    if (key === props) return;
    props = key;
    shop.setProps(p.props);
    shop.tapir.setPose(p.props.chairsUp ? 'wipe' : 'idle');
  };

  const finish = () => {
    shadowPending = true;
    makeEnvironment(MOODS[current]);
    listeners.forEach((fn) => fn(MOODS[current], current));
  };

  apply(shown);
  setProps(shown);
  makeEnvironment(shown);

  return {
    sun,
    hemi,
    fill,
    sky,
    get current() {
      return current;
    },
    get shown() {
      return shown;
    },
    // After a lost WebGL context: the environment lived only on the GPU.
    rebuildEnvironment: makeEnvironment,
    subscribe(fn) {
      listeners.add(fn);
      fn(MOODS[current], current);
      return () => listeners.delete(fn);
    },
    set(id, { instant = false } = {}) {
      if (!MOODS[id]) return Promise.resolve();
      if (fade) {
        fade.resolve();
        fade = null;
      }
      current = id;
      try {
        localStorage.setItem(STORE, id);
      } catch {
        /* private mode: the choice just isn't remembered */
      }
      if (instant) {
        shown = MOODS[id];
        apply(shown);
        setProps(shown);
        finish();
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        fade = { from: shown, to: MOODS[id], id, t: 0, resolve };
      });
    },
    update(dt) {
      if (fade) {
        fade.t = Math.min(1, fade.t + dt / FADE);
        const k = fade.t * fade.t * (3 - 2 * fade.t);
        shown = lerpMood(fade.from, fade.to, k);
        apply(shown);
        setProps(shown);
        if (fade.t >= 1) {
          shown = fade.to;
          const done = fade.resolve;
          fade = null;
          finish();
          done();
        }
      }
      // Redraw shadows once, after the fade and after the chairs have settled.
      if (shadowPending && !fade && shop.furniture.settled) {
        renderer.shadowMap.needsUpdate = true;
        shadowPending = false;
      }
    },
  };
}
