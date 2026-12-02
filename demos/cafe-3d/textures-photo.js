// Kopi Contoh in 3D — CC0 photo textures, layered over the code-drawn ones after the first frame.
// Colour photos crossfade in over 0.6 s; normal maps (surface relief) ease in. What must stay original
// or follow the mood stays drawn by code: the floor tiles, the painted dado and flaking paint, grime,
// puddles and the wet sheen. If a file fails, its code texture simply stays.
import * as THREE from 'three';
import { PHOTO_TEXTURES } from './data.js';

const FADE = 0.6;

// Blend a second colour texture into a material's map, controlled by a uniform (so the fade costs no
// recompile). Chains onto any shader patch the material already has (the wet road has one).
function addPhotoBlend(mat) {
  if (mat.userData.photo) return mat.userData.photo;
  const u = { photoMap: { value: null }, photoMix: { value: 0 }, photoRepeat: { value: new THREE.Vector2(1, 1) } };
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D photoMap;\nuniform float photoMix;\nuniform vec2 photoRepeat;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = mix(texture2D(map, vMapUv), texture2D(photoMap, vMapUv * photoRepeat), photoMix);
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      );
  };
  mat.customProgramCacheKey = () => `${prevKey ? prevKey.call(mat) : ''}|photo`;
  mat.needsUpdate = true;
  mat.userData.photo = u;
  return u;
}

const animate = (seconds, fn) =>
  new Promise((resolve) => {
    const t0 = performance.now();
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / (seconds * 1000));
      fn(k * k * (3 - 2 * k));
      if (k < 1) requestAnimationFrame(tick);
      else resolve();
    };
    tick();
  });

// tex: the code textures (for their spans in metres); scene: to find every material using them.
export async function loadPhotoTextures({ quality, scene, tex, renderer, base = 'textures/' }) {
  const size = quality.photo === 'high' ? 'high' : 'low';
  const loader = new THREE.TextureLoader();
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const materialsWhere = (test) => {
    const out = new Set();
    scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) if (test(m)) out.add(m);
    });
    return [...out];
  };
  const load = async (entry, kind) => {
    const px = entry.sizes[size];
    const url = `${base}${entry.id}-${kind}-${px}.webp`;
    try {
      const t = await loader.loadAsync(url);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
      if (kind === 'color') t.colorSpace = THREE.SRGBColorSpace;
      return t;
    } catch {
      console.warn(`Photo texture not loaded, keeping the code one: ${url}`);
      return null;
    }
  };

  await Promise.all(
    PHOTO_TEXTURES.map(async (entry) => {
      const code = tex[entry.code];
      const ratio = new THREE.Vector2(code.metres[0] / entry.metres[0], code.metres[1] / entry.metres[1]);
      const [color, normal] = await Promise.all([entry.maps.includes('color') ? load(entry, 'color') : null, entry.maps.includes('normal') ? load(entry, 'normal') : null]);
      const fades = [];
      // The photo goes on every material drawing this code texture (tinted ones included); a normal-only
      // photo goes on the materials the entry names.
      const users = materialsWhere((m) => m.map === code.map);
      const normalUsers = entry.normalOn ? materialsWhere((m) => entry.normalOn.includes(m.name)) : users;
      if (color) {
        color.repeat.copy(ratio);
        const blends = users.map(addPhotoBlend);
        blends.forEach((u) => {
          u.photoMap.value = color;
          u.photoRepeat.value.copy(ratio);
        });
        fades.push(
          animate(FADE, (k) => blends.forEach((u) => (u.photoMix.value = k))).then(() => {
            // Swap the photo in as the map itself, then let the code texture go.
            users.forEach((m) => (m.map = color));
            blends.forEach((u) => (u.photoMix.value = 0));
            code.map.dispose();
          }),
        );
      }
      if (normal) {
        normal.repeat.copy(ratio);
        const strength = entry.normalStrength ?? 1;
        normalUsers.forEach((m) => {
          m.normalMap = normal;
          m.normalScale.set(0, 0);
          m.needsUpdate = true;
        });
        fades.push(animate(FADE, (k) => normalUsers.forEach((m) => m.normalScale.set(k * strength, k * strength))));
      }
      await Promise.all(fades);
    }),
  );
}
