// Abang Tapi's look, drawn by the page: fur with a velvet sheen and fur shells for a soft outline, a cotton apron with a
// stitched café badge and hems, gold braid, a velvet songkok, dimpled oranges, and eyes with an iris and a wet clear
// coat. The textures come from textures.js (drawn in a canvas at load) and are wrapped on from three sides in the
// model's rest pose, so nothing needs unwrapping and they move with him. Also the key and rim lights, which turn with
// the camera so the rim stays behind him.
import * as THREE from 'three';
import { rng, furTile, weaveTile, badgeTile, braidTile, velvetTile, peelTile, irisStrip } from './textures.js';
import { EYES, furLength } from './character.js';

const SHELL_LEN = 0.012; // the outermost fur layer, in metres from the skin
const EAR_FUR = 0.5;     // ears are thin: shorter fur
const DEG = Math.PI / 180;
const name = (n) => THREE.PropertyBinding.sanitizeNodeName(n);

function tex(canvas, { srgb = false, clamp = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- shader pieces
const WRAP = /* glsl */ `
uniform sampler2D uTex; uniform float uScale; uniform float uBump; uniform vec2 uTint;
varying vec3 vTriPos; varying vec3 vTriNrm;
float triHeight() {
  vec3 n = normalize(vTriNrm);
  vec3 w = pow(abs(n), vec3(4.0));
  w /= (w.x + w.y + w.z);
  vec3 p = vTriPos * uScale;
  return texture2D(uTex, p.zy).r * w.x + texture2D(uTex, p.xz).r * w.y + texture2D(uTex, p.xy).r * w.z;
}
vec3 triPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float fd) {
  vec3 sx = normalize(dFdx(surf_pos)), sy = normalize(dFdy(surf_pos));
  vec3 r1 = cross(sy, surf_norm), r2 = cross(surf_norm, sx);
  float det = dot(sx, r1) * fd;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surf_norm - grad);
}
`;
const DECOR = /* glsl */ `
uniform sampler2D uLogo; uniform vec4 uLogoRect; uniform vec3 uLogoColor; uniform vec3 uHem; uniform vec3 uHemColor;
`;
const COLOR = /* glsl */ `
  float triH = triHeight();
  diffuseColor.rgb *= mix(uTint.x, uTint.y, triH);
`;
const BADGE_AND_HEMS = /* glsl */ `
  if (uLogoRect.z > 0.0) {
    // sampled everywhere and masked (not inside a branch), so its edges and the bump's derivatives stay clean
    vec2 luv = (vTriPos.xy - uLogoRect.xy) / uLogoRect.zw * 0.5 + 0.5;
    vec2 inside = step(vec2(0.0), luv) * step(luv, vec2(1.0));
    float la = texture2D(uLogo, clamp(luv, 0.0, 1.0)).a * inside.x * inside.y * step(0.35, normalize(vTriNrm).z);
    diffuseColor.rgb = mix(diffuseColor.rgb, uLogoColor * mix(0.85, 1.05, triH), la);
    triH += la * 0.7;
  }
  if (uHem.z > 0.0) {
    float dash = step(0.42, fract(atan(vTriPos.x, vTriPos.z) * 42.0));
    float st = (1.0 - smoothstep(0.0014, 0.003, abs(vTriPos.y - uHem.x))) + (1.0 - smoothstep(0.0014, 0.003, abs(vTriPos.y - uHem.y)));
    st = clamp(st, 0.0, 1.0) * dash;
    diffuseColor.rgb = mix(diffuseColor.rgb, uHemColor, st);
    triH += st * 0.6;
  }
`;
const BUMP = 'normal = triPerturb(-vViewPosition, normal, vec2(dFdx(triH), dFdy(triH)) * uBump, faceDirection);';
const VARYINGS = 'varying vec3 vTriPos;\nvarying vec3 vTriNrm;\n';
const SET_VARYINGS = '#include <begin_vertex>\n\tvTriPos = position;\n\tvTriNrm = normal;';

// a material with the three-sided texture: colour variation and bump, plus the apron's badge and hems if asked
function wrapped(mat, o) {
  const decor = !!(o.logo || o.hem);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uTex: { value: o.tex }, uScale: { value: o.scale }, uBump: { value: o.bump }, uTint: { value: new THREE.Vector2(...o.tint) },
    });
    if (decor) {
      Object.assign(sh.uniforms, {
        uLogo: { value: o.logoTex }, uLogoRect: { value: new THREE.Vector4(...(o.logo ?? [0, 0, 0, 0])) },
        uLogoColor: { value: new THREE.Color('#f1e2c2') },
        uHem: { value: new THREE.Vector3(...(o.hem ? [...o.hem, 1] : [0, 0, 0])) }, uHemColor: { value: new THREE.Color('#e9d9b4') },
      });
    }
    sh.vertexShader = VARYINGS + sh.vertexShader.replace('#include <begin_vertex>', SET_VARYINGS);
    sh.fragmentShader = WRAP + (decor ? DECOR : '') + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR + (decor ? BADGE_AND_HEMS : ''))
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\t' + BUMP);
  };
  mat.customProgramCacheKey = () => o.key;
  return mat;
}

// One fur layer: the skin pushed out along its (skinned) normal, sagging a little, keeping only strand pixels. With
// MSAA the strands' edges are softened by alpha-to-coverage; the blending keeps the canvas alpha opaque over his body
// and soft at his outline (for the see-through sticker).
function shell(o, layer, msaa) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  mat.alphaToCoverage = msaa;
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.ZeroFactor;
  mat.blendSrcAlpha = THREE.OneFactor;
  mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uTex: { value: o.tex }, uScale: { value: o.scale }, uBump: { value: 0 }, uTint: { value: new THREE.Vector2(...o.tint) },
      uLen: { value: SHELL_LEN }, uLayer: { value: layer },
    });
    sh.vertexShader = 'attribute float furLen;\nuniform float uLen;\nuniform float uLayer;\nvarying float vFur;\n' + VARYINGS +
      sh.vertexShader
        .replace('#include <begin_vertex>', SET_VARYINGS + '\n\tvFur = furLen;')
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n\tfloat reach = uLen * furLen * uLayer;\n' +
          '\ttransformed += normalize(objectNormal) * reach - vec3(0.0, 0.3 * reach * uLayer, 0.0);');
    sh.fragmentShader = 'uniform float uLayer;\nvarying float vFur;\n' + WRAP + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (vFur < 0.1) discard;
  float triH = triHeight();
  float edge = 0.25 + 0.6 * uLayer;
  float strand = smoothstep(edge - 0.04, edge + 0.04, triH);
  diffuseColor.rgb *= mix(uTint.x, uTint.y, triH) * (0.85 + 0.35 * uLayer);
  #ifdef ALPHA_TO_COVERAGE
    if (strand < 0.01) discard;
    diffuseColor.a = strand;
  #else
    if (strand < 0.5) discard;
    diffuseColor.a = 1.0;
  #endif`);
  };
  mat.customProgramCacheKey = () => `fur-shell-${msaa}`;
  return mat;
}

// the eyes: the iris strip in the eyeball's own UVs, a darker band under the upper lid, and a wet clear coat
function eyeMaterial(iris, centreY, radius) {
  const mat = new THREE.MeshPhysicalMaterial({ map: iris, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uEyeY: { value: centreY }, uEyeR: { value: radius } });
    sh.vertexShader = 'varying vec3 vEyePos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvEyePos = position;');
    sh.fragmentShader = 'uniform float uEyeY;\nuniform float uEyeR;\nvarying vec3 vEyePos;\n' + sh.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n\tdiffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.3, 0.62, (vEyePos.y - uEyeY) / uEyeR);');
  };
  mat.customProgramCacheKey = () => 'eye';
  return mat;
}

const boxOf = (mesh) => new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position);

// the eyes' centres and radius, from the eyeball geometry (one sphere on each side of x = 0)
function eyesOf(mesh) {
  const pos = mesh.geometry.attributes.position, sides = [new THREE.Box3(), new THREE.Box3()], v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) sides[v.fromBufferAttribute(pos, i).x > 0 ? 0 : 1].expandByPoint(v);
  return { centres: sides.map((b) => b.getCenter(new THREE.Vector3()).toArray()), radius: sides[0].getSize(v).x / 2 };
}

function addFurLength(mesh, scale, eyes, apron) {
  const pos = mesh.geometry.attributes.position, out = new Float32Array(pos.count), p = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i);
    out[i] = scale * furLength(p, eyes.centres, eyes.radius, apron);
  }
  mesh.geometry.setAttribute('furLen', new THREE.BufferAttribute(out, 1));
}

/**
 * Dress the loaded model. `shells`: fur layers (0 for none); `msaa`: whether the canvas has multisampling.
 * Returns setOutfit({ apron, trim }) to colour the apron (and its strings) and the trim, and plain() to put back the
 * model's own materials (for a phone whose GPU can't compile these shaders).
 */
export function dressUp(model, { shells, msaa }) {
  const rand = rng(1221);
  const T = {
    fur: tex(furTile(rand)), weave: tex(weaveTile(rand)), braid: tex(braidTile(rand)), velvet: tex(velvetTile(rand)),
    peel: tex(peelTile(rand)), badge: tex(badgeTile(), { clamp: true }), iris: tex(irisStrip(rand), { srgb: true }),
  };
  T.iris.wrapT = THREE.ClampToEdgeWrapping;
  T.iris.flipY = EYES.frontV === 1; // canvas row 0 (the pupil) must land on the front pole's v

  const get = (n) => model.getObjectByName(name(n));
  const apronMesh = get('apron'), eyesMesh = get('eyes');
  const apronBox = boxOf(apronMesh), eyes = eyesOf(eyesMesh);
  const apronBounds = { min: apronBox.min.toArray(), max: apronBox.max.toArray() };

  const FUR = { key: 'fur', tex: T.fur, scale: 2.6, bump: 1.3, tint: [0.66, 1.04] };
  const furMat = () => wrapped(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.95, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color('#8e8880') }), FUR);
  const cy = (apronBox.min.y + apronBox.max.y) / 2;
  const apron = wrapped(new THREE.MeshPhysicalMaterial({ color: '#2f6b45', roughness: 0.9, sheen: 0.6, sheenRoughness: 0.55, sheenColor: new THREE.Color('#86b593') }),
    { key: 'apron-badge', tex: T.weave, scale: 21, bump: 0.9, tint: [0.78, 1.08], logoTex: T.badge, logo: [0, cy, 0.105, 0.105], hem: [apronBox.max.y - 0.02, apronBox.min.y + 0.02] });
  const strings = wrapped(new THREE.MeshPhysicalMaterial({ color: '#2f6b45', roughness: 0.9, sheen: 0.6, sheenRoughness: 0.55, sheenColor: new THREE.Color('#86b593') }),
    { key: 'apron', tex: T.weave, scale: 21, bump: 0.9, tint: [0.78, 1.08] });
  const trim = wrapped(new THREE.MeshPhysicalMaterial({ color: '#e2b23c', roughness: 0.35, metalness: 0.55 }),
    { key: 'braid', tex: T.braid, scale: 34, bump: 1.0, tint: [0.8, 1.1] });
  const velvet = wrapped(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.8, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#6a6470') }),
    { key: 'velvet', tex: T.velvet, scale: 40, bump: 0.5, tint: [0.9, 1.08] });
  const peel = wrapped(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45 }),
    { key: 'peel', tex: T.peel, scale: 30, bump: 0.6, tint: [0.92, 1.04] });

  const own = new Map(); // mesh -> its material from the model file
  const extra = [];      // fur shells
  const dress = (n, mat) => {
    const m = get(n);
    if (!m) return null;
    own.set(m, m.material);
    m.material = mat;
    return m;
  };
  const fuzz = (mesh, scale) => {
    if (!mesh || !shells) return;
    addFurLength(mesh, scale, eyes, apronBounds);
    for (let i = 0; i < shells; i++) {
      const s = new THREE.SkinnedMesh(mesh.geometry, shell(FUR, (i + 1) / shells, msaa));
      s.bind(mesh.skeleton, mesh.bindMatrix);
      s.frustumCulled = false;
      s.renderOrder = i + 1; // after the skin, inner layers first
      mesh.add(s);           // same place as the skin
      extra.push(s);
    }
  };

  fuzz(dress('body', furMat()), 1);
  for (const side of ['L', 'R']) fuzz(dress(`ear_shape.${side}`, furMat()), EAR_FUR);
  dress('eyelids', furMat());
  dress('eyes', eyeMaterial(T.iris, eyes.centres[0][1], eyes.radius));
  dress('apron', apron);
  dress('strings', strings);
  dress('trim', trim);
  dress('songkok', velvet);
  for (const side of ['L', 'R']) dress(`orange.${side}`, peel);

  let colours = { apron: '#2f6b45', trim: '#e2b23c' };
  return {
    setOutfit({ apron: a, trim: t }) {
      colours = { apron: a ?? colours.apron, trim: t ?? colours.trim };
      for (const m of [apron, strings, own.get(apronMesh)]) m?.color.set(colours.apron);
      for (const m of [trim, own.get(get('trim'))]) m?.color.set(colours.trim);
    },
    plain() {
      for (const [mesh, mat] of own) mesh.material = mat;
      for (const s of extra) s.visible = false;
    },
  };
}

// a warm key light from the front right and a cool rim from behind left, turned with the camera's azimuth
export function addLights(scene) {
  const rig = new THREE.Group();
  const key = new THREE.DirectionalLight('#fff1dc', 1.3);
  key.position.set(2, 3, 3);
  const rim = new THREE.DirectionalLight('#eef2ff', 1.5);
  rim.position.set(-2.5, 2.2, -3);
  rig.add(key, rim);
  scene.add(rig);
  const home = 22 * DEG; // the default view's azimuth, where the lights sit as placed above
  return { follow: (azimuth) => { rig.rotation.y = azimuth - home; } };
}
