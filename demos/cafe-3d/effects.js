// Kopi Contoh in 3D — what makes it feel alive: rain, ripples in the puddles, lights smeared on the wet
// road, steam from the cups, dust in the morning sun, a motorbike passing at dusk and night, and the soft
// rings that mark the tap spots. Most of it runs on the GPU: one draw call each.
import * as THREE from 'three';
import { FLOOR } from './building.js';

const rnd = (() => {
  let a = 12345;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();

function glowTexture(stretch = 1) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = Math.round(64 * stretch);
  const g = c.getContext('2d');
  g.translate(32, c.height / 2);
  g.scale(1, stretch);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(-32, -32, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A long, broken streak of light, as a lamp smears on wet tarmac.
function streakTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 255;
    const along = Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.15)), 0.7) * (1 - v * 0.55);
    const wobble = Math.sin(y * 0.21) * 2 + Math.sin(y * 0.057) * 3;
    const broken = 0.55 + 0.45 * Math.abs(Math.sin(y * 0.13 + Math.sin(y * 0.031) * 2));
    for (let x = 0; x < 64; x++) {
      const d = (x - 32 - wobble) / 9;
      const a = Math.exp(-d * d) * along * broken;
      const i = (y * 64 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.min(255, a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 30, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,230,180,0)');
  grad.addColorStop(0.55, 'rgba(255,230,180,0.95)');
  grad.addColorStop(0.7, 'rgba(255,200,120,0.5)');
  grad.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(255,240,210,0.9)';
  g.beginPath();
  g.arc(64, 64, 9, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- rain: falling streaks drawn as lines, animated in the vertex shader ----------

function makeRain(count) {
  const drop = new Float32Array(count * 2 * 4);
  const end = new Float32Array(count * 2);
  const pos = new Float32Array(count * 2 * 3);
  for (let i = 0; i < count; i++) {
    const x = -10 + rnd() * 20;
    const z = -9.5 + rnd() * 19.2;
    const y0 = rnd() * 15;
    const speed = 9 + rnd() * 3;
    for (let e = 0; e < 2; e++) {
      drop.set([x, z, y0, speed], (i * 2 + e) * 4);
      end[i * 2 + e] = e;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aDrop', new THREE.BufferAttribute(drop, 4));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color('#c9d6ee') } },
    vertexShader: /* glsl */ `
      attribute vec4 aDrop;
      attribute float aEnd;
      uniform float uTime;
      varying float vEnd;
      void main() {
        float y = mod(aDrop.z - uTime * aDrop.w, 15.0) - 0.4;
        vec3 p = vec3(aDrop.x + y * 0.06, y, aDrop.y);
        p += aEnd * vec3(0.04, 0.55, 0.0);
        // Rain stops on the roof (and never falls inside the shop or under the five-foot way).
        bool overRoof = aDrop.x > -9.6 && aDrop.x < 3.4 && aDrop.y > -8.75 && aDrop.y < 2.35;
        float roofY = 9.32 - abs(aDrop.y + 3.2) * 0.4452;
        if ((overRoof && y < roofY) || y < 0.0) p.y = -100.0;
        vEnd = aEnd;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vEnd;
      void main() {
        gl_FragColor = vec4(uColor, uOpacity * mix(0.55, 0.0, vEnd));
        #include <colorspace_fragment>
      }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.name = 'rain';
  return lines;
}

// ---------- soft particles: steam over the cups and dust in the morning light ----------

function makeParticles({ bases, perBase, kind }) {
  const n = bases.length * perBase;
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  let i = 0;
  for (const b of bases) {
    for (let k = 0; k < perBase; k++) {
      pos.set([b.x, b.y, b.z], i * 3);
      seed[i] = k / perBase + rnd() * 0.15;
      i++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const steam = kind === 'steam';
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: steam ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uScale: { value: 600 }, uColor: { value: new THREE.Color(steam ? '#f4f1ea' : '#ffe2a8') } },
    vertexShader: steam
      ? /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uScale;
      varying float vA;
      void main() {
        float ph = fract(uTime * 0.28 + aSeed);
        vec3 p = position + vec3(sin(ph * 5.0 + aSeed * 30.0) * 0.025, ph * 0.32, cos(ph * 4.0 + aSeed * 20.0) * 0.02);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (0.04 + ph * 0.12) * uScale / -mv.z;
        vA = sin(ph * 3.14159) * (1.0 - ph * 0.4);
        gl_Position = projectionMatrix * mv;
      }`
      : /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uScale;
      varying float vA;
      void main() {
        float t = uTime * 0.05 + aSeed * 17.0;
        vec3 p = position + vec3(sin(t * 1.3) * 0.4, sin(t * 0.7 + aSeed * 9.0) * 0.3, cos(t * 1.1) * 0.4);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 0.025 * uScale / -mv.z;
        vA = 0.5 + 0.5 * sin(uTime * 0.8 + aSeed * 40.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vA;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        p.x += sin(p.y * 9.0 + vA * 6.0) * 0.08;
        float d = length(p * vec2(${steam ? '2.4' : '1.0'}, 1.0));
        float a = smoothstep(0.5, 0.0, d) * vA * uOpacity;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

// ---------- puddles on the road: smooth, darker water with rain ripples (patches the asphalt shader) ----------

function wetRoad(material) {
  const u = { uTime: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 } };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldR;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldR = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldR;\nuniform float uTime;\nuniform float uWet;\nuniform float uRain;\nfloat gPud = 0.0;')
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        gPud = texture2D(roughnessMap, vRoughnessMapUv).b * uWet;
        roughnessFactor = mix(roughnessFactor, 0.035, gPud);
        diffuseColor.rgb *= 1.0 - 0.18 * gPud;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (gPud > 0.01 && uRain > 0.01) {
          vec2 q = vWorldR.xz * 2.2;
          vec2 cell = floor(q);
          vec2 f = fract(q) - 0.5;
          float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          vec2 c = (vec2(h, fract(h * 7.13)) - 0.5) * 0.5;
          float t = fract(uTime * 0.85 + h);
          vec2 d = f - c;
          float r = length(d);
          float ring = exp(-pow((r - t * 0.45) * 28.0, 2.0)) * (1.0 - t);
          vec3 nw = vec3(d.x, 0.0, d.y) / max(r, 1e-3) * ring * 0.9;
          normal = normalize(normal + (viewMatrix * vec4(nw, 0.0)).xyz * gPud * uRain);
        }`,
      );
  };
  material.customProgramCacheKey = () => 'wet-road';
  material.needsUpdate = true;
  return u;
}

export function createEffects({ quality, shop, mats, onBike = () => {} }) {
  const group = new THREE.Group();
  group.name = 'effects';

  const rain = makeRain(quality.rainDrops);
  group.add(rain);

  const steam = makeParticles({ bases: shop.furniture.cups.map((o) => o.position), perBase: 4, kind: 'steam' });
  group.add(steam);
  const dustBases = [];
  for (let i = 0; i < 160; i++) dustBases.push(new THREE.Vector3(-2.8 + rnd() * 5.6, FLOOR + 0.4 + rnd() * 3, -6 + rnd() * 7.6));
  const dust = makeParticles({ bases: dustBases, perBase: 1, kind: 'dust' });
  group.add(dust);

  const road = wetRoad(mats.asphalt);

  // Wet reflections: soft streaks on the ground under each light, stretched toward the viewer.
  const glow = glowTexture(1);
  const streak = streakTexture();
  const reflections = [];
  const addReflection = ({ x, y, z, color, width, length, light }) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: streak, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }),
    );
    m.renderOrder = 2;
    group.add(m);
    const r = { mesh: m, at: new THREE.Vector3(x, y, z), width, length, light, strength: 1 };
    reflections.push(r);
    return r;
  };
  const L = shop.lights;
  addReflection({ x: L.streetLamp.position.x, y: 0.012, z: L.streetLamp.position.z, color: '#ffb35c', width: 0.9, length: 9, light: L.streetLamp });
  addReflection({ x: L.lantern.position.x, y: FLOOR + 0.012, z: L.lantern.position.z + 0.2, color: '#ff5a2a', width: 0.45, length: 3.2, light: L.lantern });
  const shopGlow = addReflection({ x: -1.1, y: 0.014, z: 2.7, color: '#ffb46a', width: 1.6, length: 7, light: L.interior });
  const shopGlow2 = addReflection({ x: 1.3, y: 0.014, z: 2.7, color: '#ffb46a', width: 1.3, length: 6, light: L.interior });

  // A motorbike passing along the front road at dusk and night: headlight, beam, light and reflection.
  const bike = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.7 });
  bike.add(
    new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.28).translate(0, 0.55, 0), dark),
    new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 6, 16).translate(0.55, 0.28, 0), dark),
    new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 6, 16).translate(-0.55, 0.28, 0), dark),
    new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 4, 8).translate(-0.1, 1.15, 0), dark),
    new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8).translate(-0.02, 1.62, 0), dark),
  );
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8).translate(0.74, 0.78, 0), new THREE.MeshBasicMaterial({ color: '#fff6dc' }));
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 4.5, 20, 1, true).rotateZ(Math.PI / 2).translate(3.0, 0.55, 0),
    new THREE.MeshBasicMaterial({ color: '#fff1cc', transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  bike.add(head, beam);
  bike.visible = false;
  group.add(bike);
  const bikeGlow = addReflection({ x: 0, y: 0.013, z: 4.6, color: '#fff0cc', width: 1.0, length: 4, light: null });
  bikeGlow.strength = 0;
  let bikeT = -1;
  let bikeDir = 1;
  let nextBike = 6 + rnd() * 8;

  // Pulsing rings over the tap spots until the first tap.
  const ringTex = ringTexture();
  const rings = shop.hitTargets.map((h) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false }));
    s.position.copy(h.userData.ringAt || h.position);
    s.renderOrder = 10;
    s.userData.id = h.userData.id;
    group.add(s);
    return s;
  });
  let ringsOn = true;

  const halos = [];
  const addHalo = (pos, color, size, strength, k) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(pos);
    s.scale.setScalar(size);
    s.renderOrder = 3;
    group.add(s);
    halos.push({ sprite: s, strength, k });
  };
  addHalo(L.streetLamp.position.clone().add(new THREE.Vector3(0, 0.2, 0)), '#ffcf8a', 2.2, 0.9, (m) => m.streetLamp);
  addHalo(L.lantern.position, '#ff6a3a', 1.1, 0.8, (m) => m.lantern * (1 - Math.min(1, m.sun.intensity / 3)));
  for (const p of shop.furniture.lamps.positions) addHalo(p.clone().add(new THREE.Vector3(0, -0.05, 0)), '#ffd49a', 0.7, 0.55, (m) => m.interior.intensity * (1 - Math.min(1, m.sun.intensity / 3)));
  // Light through the slats of one closed shutter upstairs (someone is home).
  const slats = document.createElement('canvas');
  slats.width = 64;
  slats.height = 128;
  const sg = slats.getContext('2d');
  for (let y = 0; y < 128; y += 8) {
    const grad = sg.createLinearGradient(0, y, 0, y + 8);
    grad.addColorStop(0, 'rgba(255,200,130,0)');
    grad.addColorStop(0.7, 'rgba(255,200,130,0.9)');
    grad.addColorStop(1, 'rgba(255,200,130,0)');
    sg.fillStyle = grad;
    sg.fillRect(6, y, 52, 8);
  }
  const slatTex = new THREE.CanvasTexture(slats);
  slatTex.colorSpace = THREE.SRGBColorSpace;
  const windowGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 1.9),
    new THREE.MeshBasicMaterial({ map: slatTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }),
  );
  windowGlow.position.set(-1.9, 5.45, 1.695);
  group.add(windowGlow);

  let rainK = 0;
  let mood = null;
  let ringScale = 1;
  const cam = new THREE.Vector3();
  const dir = new THREE.Vector3();

  return {
    group,
    rings,
    hideRings() {
      ringsOn = false;
      rings.forEach((r) => (r.visible = false));
    },
    setViewport(heightPx, fovDeg, aspect = 1.5) {
      ringScale = Math.min(1, Math.max(0.55, aspect / 1.3)); // rings are sized by screen height; keep them small on tall phones
      const s = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
      steam.material.uniforms.uScale.value = s;
      dust.material.uniforms.uScale.value = s;
    },
    setMood(preset) {
      mood = preset;
    },
    update(dt, t, camera) {
      if (!mood) return;
      // Rain eases in and out instead of popping.
      rainK += ((mood.rain ? 1 : 0) - rainK) * Math.min(1, dt * 2.5);
      rain.visible = rainK > 0.01;
      rain.material.uniforms.uTime.value = t;
      rain.material.uniforms.uOpacity.value = rainK * 0.7;
      road.uTime.value = t;
      road.uWet.value = mood.wetness;
      road.uRain.value = rainK;
      steam.material.uniforms.uTime.value = t;
      steam.material.uniforms.uOpacity.value = 0.5 + 0.2 * (1 - mood.sun.intensity / 3.2);
      dust.material.uniforms.uTime.value = t;
      const dustK = mood.props.dust ? Math.min(1, mood.sun.intensity / 3) : 0;
      dust.material.uniforms.uOpacity.value = dustK * 0.8;
      dust.visible = dustK > 0.01;

      // Motorbike: dusk and night only, every 12–25 s.
      const dark = mood.streetLamp > 0.4;
      if (bikeT < 0) {
        nextBike -= dt;
        if (nextBike <= 0 && dark) {
          bikeT = 0;
          bikeDir = rnd() < 0.5 ? 1 : -1;
          bike.visible = true;
          onBike();
        } else if (nextBike <= 0) nextBike = 12 + rnd() * 13;
      }
      if (bikeT >= 0) {
        bikeT += dt / 4.2;
        const x = bikeDir * (-11.5 + 23 * bikeT);
        bike.position.set(x, 0, bikeDir > 0 ? 4.4 : 7.6);
        bike.rotation.y = bikeDir > 0 ? 0 : Math.PI;
        const fade = Math.min(1, bikeT * 6, (1 - bikeT) * 6);
        bikeGlow.at.set(x + bikeDir * 1.6, 0.013, bike.position.z);
        bikeGlow.strength = fade;
        if (bikeT >= 1) {
          bikeT = -1;
          bike.visible = false;
          bikeGlow.strength = 0;
          nextBike = 12 + rnd() * 13;
        }
      }

      // Reflections lie along the line from the light to the camera.
      camera.getWorldPosition(cam);
      for (const r of reflections) {
        const k = r.light ? Math.min(1.5, r.light.intensity / (r.light === L.interior ? 13 : r.light === L.lantern ? 6 : 45)) : r.strength;
        r.mesh.material.opacity = mood.wetness * k * (r === shopGlow || r === shopGlow2 ? 0.8 : 1.1);
        r.mesh.visible = r.mesh.material.opacity > 0.01;
        if (!r.mesh.visible) continue;
        dir.set(cam.x - r.at.x, 0, cam.z - r.at.z).normalize();
        r.mesh.position.copy(r.at).addScaledVector(dir, r.length * 0.45);
        r.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        r.mesh.scale.set(r.width, 1, r.length);
      }

      // Soft halos round the lamps (a cheap stand-in for bloom) and the lit window upstairs.
      for (const h of halos) {
        const k = h.k(mood);
        h.sprite.material.opacity = Math.min(1, k) * h.strength;
        h.sprite.visible = k > 0.02;
      }
      windowGlow.material.opacity = Math.max(0, Math.min(1, 1.25 - mood.hemi.intensity / 0.45));
      windowGlow.visible = windowGlow.material.opacity > 0.01;

      if (ringsOn) {
        const s = (0.03 + Math.sin(t * 2.4) * 0.005) * ringScale;
        rings.forEach((r, i) => {
          r.scale.setScalar(s + i * 0.0);
          r.material.opacity = 0.65 + Math.sin(t * 2.4 + i) * 0.25;
        });
      }
    },
  };
}
