// Abang Tapi, Kopi Contoh's tapir barista, built from simple rounded shapes.
// Group origin is between his feet; he faces +z and stands about 1.75 m tall.
// His hands rest on two steel mugs on the counter (top at about y = 0.97, just in front of him).
import * as THREE from 'three';

const BLACK = '#0d0d10';
const WHITE = '#ece7dd';
const APRON = '#2d5a3d';
const STEEL = '#c9ccd1';
const KOPI = '#a8693a'; // milky kopi: reads against both his black fur and the white band
const FROTH = '#d8b088';

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function apronTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = APRON;
  g.fillRect(0, 0, 512, 256);
  // Woven cloth: faint horizontal and vertical threads.
  g.globalAlpha = 0.07;
  g.fillStyle = '#000';
  for (let y = 0; y < 256; y += 3) g.fillRect(0, y, 512, 1);
  g.fillStyle = '#fff';
  for (let x = 0; x < 512; x += 4) g.fillRect(x, 0, 1, 256);
  g.globalAlpha = 1;
  // Stitched hem.
  g.strokeStyle = 'rgba(246,239,228,0.55)';
  g.setLineDash([7, 6]);
  g.lineWidth = 2;
  g.strokeRect(10, 10, 492, 236);
  g.setLineDash([]);
  // A plain cup icon, centred.
  g.strokeStyle = '#f6efe4';
  g.lineWidth = 7;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(222, 92);
  g.lineTo(230, 160);
  g.quadraticCurveTo(256, 172, 282, 160);
  g.lineTo(290, 92);
  g.closePath();
  g.stroke();
  g.beginPath();
  g.arc(296, 120, 14, -Math.PI / 2, Math.PI / 2);
  g.stroke();
  g.beginPath();
  g.moveTo(244, 80);
  g.quadraticCurveTo(236, 68, 246, 58);
  g.moveTo(266, 80);
  g.quadraticCurveTo(258, 68, 268, 58);
  g.lineWidth = 5;
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function mug(steel) {
  const group = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.052, 0), new THREE.Vector2(0.056, 0.006),
    new THREE.Vector2(0.06, 0.11), new THREE.Vector2(0.064, 0.118), new THREE.Vector2(0.058, 0.118),
    new THREE.Vector2(0.054, 0.012), new THREE.Vector2(0, 0.012),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), steel);
  body.castShadow = true;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 8, 20, Math.PI), steel);
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.062, 0.06, 0);
  group.add(body, handle);
  group.userData.lip = new THREE.Vector3(-0.058, 0.118, 0.01);
  return group;
}

/**
 * @returns {{ group: THREE.Group, update(dt:number, t:number):void, pull():Promise<void>, setPose(p:'idle'|'wipe'):void }}
 */
export function createTapir() {
  const group = new THREE.Group();
  group.name = 'abang-tapi';

  const black = new THREE.MeshPhysicalMaterial({ color: BLACK, roughness: 0.85, envMapIntensity: 0.4, sheen: 0.08, sheenRoughness: 0.7, sheenColor: '#2c3040' });
  const white = new THREE.MeshPhysicalMaterial({ color: WHITE, roughness: 0.75, sheen: 0.4, sheenRoughness: 0.6, sheenColor: '#ffffff' });
  const furBody = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.4, sheen: 0.08, sheenRoughness: 0.7, sheenColor: '#353a4a' });
  const apron = new THREE.MeshStandardMaterial({ map: apronTexture(), roughness: 0.92, side: THREE.DoubleSide });
  const apronPlain = new THREE.MeshStandardMaterial({ color: APRON, roughness: 0.92 });
  const steel = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 1, roughness: 0.28 });
  const nose = new THREE.MeshStandardMaterial({ color: '#3a3a42', roughness: 0.45 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.15 });
  const shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const kopi = new THREE.MeshStandardMaterial({ color: KOPI, roughness: 0.18, transparent: true, opacity: 0.92 });

  // A faint cool rim on the black fur, so his outline reads against a dark wall.
  for (const m of [black, furBody]) {
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.22, 0.28, 0.4) * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0) * 0.4;`,
      );
    };
    m.customProgramCacheKey = () => 'tapir-rim';
  }

  const shadowed = (m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Body: an egg, black at the hips and shoulders with a white band around the middle (vertex colours).
  const bodyGeo = new THREE.SphereGeometry(1, 48, 72);
  const sx = 0.33, sy = 0.46, sz = 0.29, cy = 0.98;
  const colors = [];
  const cb = new THREE.Color(BLACK), cw = new THREE.Color(WHITE), tmp = new THREE.Color();
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) * sy + cy;
    const w = smooth(0.95, 0.975, y) * (1 - smooth(1.15, 1.175, y)); // a band, black above and below
    tmp.copy(cb).lerp(cw, w);
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const body = shadowed(new THREE.Mesh(bodyGeo, furBody));
  body.scale.set(sx, sy, sz);
  body.position.y = cy;
  const torso = new THREE.Group();
  torso.add(body);
  group.add(torso);

  // Short tail.
  const tail = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), black));
  tail.position.set(0, 0.72, -0.27);
  torso.add(tail);

  // Legs and feet.
  for (const x of [-0.15, 0.15]) {
    const leg = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 6, 14), black));
    leg.position.set(x, 0.3, 0);
    const foot = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), nose));
    foot.scale.set(1, 0.42, 1.25);
    foot.position.set(x, 0.04, 0.03);
    group.add(leg, foot);
  }

  // Half-apron: a skirt panel round the front, a waistband and a bow at the back.
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.37, 0.5, 40, 1, true, -1.05, 2.1), apron);
  skirt.scale.z = 0.78;
  skirt.position.y = 0.71;
  skirt.castShadow = true;
  // Waistband round the front only (it ties at the sides).
  const band = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.336, 0.018, 8, 48, Math.PI), apronPlain));
  band.rotation.x = Math.PI / 2;
  band.scale.y = 0.88;
  band.position.y = 0.94;
  const bow = new THREE.Group();
  for (const s of [-1, 1]) {
    const loop = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 14), apronPlain));
    loop.position.set(s * 0.035, 0, 0);
    loop.rotation.y = Math.PI / 2;
    loop.scale.set(1, 0.7, 1);
    bow.add(loop);
  }
  bow.position.set(0.33, 0.93, 0);
  bow.rotation.y = Math.PI / 2;
  torso.add(skirt, band, bow);

  // Head.
  const head = new THREE.Group();
  head.position.set(0, 1.5, 0.06);
  head.rotation.x = 0.08;
  torso.add(head);
  const skull = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.22, 36, 28), black));
  skull.scale.set(0.86, 0.82, 1.34); // long and low, not a ball
  head.add(skull);
  // A long muzzle that runs into the tapir's soft, drooping snout.
  const muzzle = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.13, 28, 20), black));
  muzzle.scale.set(0.88, 0.82, 1.45);
  muzzle.position.set(0, -0.06, 0.2);
  head.add(muzzle);
  const snoutCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, -0.04, 0.29), new THREE.Vector3(0, -0.03, 0.42), new THREE.Vector3(0, -0.13, 0.46));
  const SEG = 20, RAD = 16;
  const snoutGeo = new THREE.TubeGeometry(snoutCurve, SEG, 1, RAD, false);
  const sp = snoutGeo.attributes.position;
  const c = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    snoutCurve.getPointAt(i / SEG, c);
    const r = THREE.MathUtils.lerp(0.078, 0.052, i / SEG);
    for (let j = 0; j <= RAD; j++) {
      const k = i * (RAD + 1) + j;
      q.fromBufferAttribute(sp, k).sub(c).multiplyScalar(r).add(c);
      sp.setXYZ(k, q.x, q.y, q.z);
    }
  }
  snoutGeo.computeVertexNormals();
  head.add(shadowed(new THREE.Mesh(snoutGeo, black)));
  const tip = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), nose));
  tip.scale.set(1, 1, 0.8);
  tip.position.set(0, -0.132, 0.46);
  head.add(tip);
  for (const s of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), eyeMat);
    nostril.position.set(s * 0.018, -0.162, 0.472);
    head.add(nostril);
  }
  // Smile under the snout.
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 20, Math.PI * 0.6), nose);
  smile.rotation.set(0.5, 0, Math.PI + Math.PI * 0.2);
  smile.position.set(0, -0.15, 0.3);
  head.add(smile);

  // Eyes with highlights (blink = squash).
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 0.112, 0.05, 0.17);
    eye.rotation.y = s * 0.55;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 16), eyeMat);
    ball.scale.set(1, 1.15, 0.55);
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), shine);
    hi.position.set(s * -0.01, 0.018, 0.022);
    const hi2 = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), shine);
    hi2.position.set(s * 0.01, -0.014, 0.022);
    eye.add(ball, hi, hi2);
    head.add(eye);
    eyes.push(eye);
  }
  // Round ears with the white rims Malayan tapirs have.
  const ears = [];
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(s * 0.14, 0.1, -0.16); // set back on the sides of the head
    ear.rotation.set(-0.25, 0, -s * 0.6);
    const inner = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 12), black));
    inner.scale.set(0.85, 1.2, 0.35);
    inner.position.y = 0.05;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.0065, 6, 24), white);
    rim.scale.set(0.85, 1.2, 1);
    rim.position.set(0, 0.05, 0.012);
    ear.add(inner, rim);
    head.add(ear);
    ears.push(ear);
  }

  // Arms: a pivot at each shoulder; hands rest on the mugs.
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.31, 1.3, 0.02);
    const upper = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.26, 6, 14), black));
    upper.position.y = -0.2;
    upper.scale.set(1, 1, 0.92);
    const hand = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), black));
    hand.position.y = -0.42;
    hand.scale.set(1, 0.9, 1);
    pivot.add(upper, hand);
    torso.add(pivot);
    arms.push({ pivot, hand, side: s });
  }

  // Two steel mugs and a wiping cloth. The high mug pours; froth rises in the low one as it fills.
  const mugs = [mug(steel), mug(steel)];
  mugs.forEach((m) => group.add(m));
  const [high, low] = mugs;
  const froth = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: FROTH, roughness: 0.9 }));
  froth.visible = false;
  low.add(froth);
  const setFill = (k) => {
    froth.visible = k > 0.02;
    froth.position.y = 0.015 + 0.09 * k;
  };
  const cloth = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.12), new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 1 })));
  cloth.visible = false;
  group.add(cloth);

  // The stream of kopi between the mugs, rebuilt while pouring.
  const stream = new THREE.Mesh(new THREE.BufferGeometry(), kopi);
  stream.visible = false;
  stream.frustumCulled = false;
  group.add(stream);

  // Poses: arm angles [x, z] per side (left = side −1, right = side +1).
  const REST = { l: [-0.82, 0.12], r: [-0.82, -0.12] };
  // Pouring: the left hand lifts its mug high, the right brings the other across under it. The pull
  // happens on the side the kopi camera looks from, so the stream falls in front of his white band
  // instead of behind his snout.
  const POUR = { l: [-2.8, -0.35], r: [-1.05, -0.9] };
  const setArms = (a, b, k) => {
    arms[0].pivot.rotation.set(THREE.MathUtils.lerp(a.l[0], b.l[0], k), 0, THREE.MathUtils.lerp(a.l[1], b.l[1], k));
    arms[1].pivot.rotation.set(THREE.MathUtils.lerp(a.r[0], b.r[0], k), 0, THREE.MathUtils.lerp(a.r[1], b.r[1], k));
  };
  setArms(REST, REST, 0);

  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const handPos = (arm, out) => {
    arm.hand.getWorldPosition(out);
    return group.worldToLocal(out);
  };
  // Mugs sit under the hands; while pouring, the top mug turns its lip inward and tips toward the lower one.
  const placeMugs = (tilt) => {
    group.updateWorldMatrix(true, true);
    for (let i = 0; i < 2; i++) {
      handPos(arms[i], v);
      mugs[i].position.set(v.x, v.y - 0.16, v.z + 0.02);
      mugs[i].rotation.set(0, 0, 0);
    }
    high.rotation.set(tilt * 0.25, tilt * Math.PI, tilt * 1.15);
    // The low mug is held by its handle while it's poured into, so its open top shows.
    low.position.x -= 0.1 * tilt;
    low.position.y += 0.06 * tilt;
  };

  let streamGeo = null;
  const buildStream = (amount) => {
    if (streamGeo) streamGeo.dispose();
    streamGeo = null;
    if (amount <= 0.01) {
      stream.visible = false;
      return;
    }
    high.updateWorldMatrix(true, false);
    const from = group.worldToLocal(high.localToWorld(v.copy(high.userData.lip)));
    const to = v2.copy(low.position).add(new THREE.Vector3(0, 0.11, 0));
    const mid = new THREE.Vector3(THREE.MathUtils.lerp(from.x, to.x, 0.5), THREE.MathUtils.lerp(from.y, to.y, 0.3), THREE.MathUtils.lerp(from.z, to.z, 0.5) + 0.12);
    const curve = new THREE.QuadraticBezierCurve3(from.clone(), mid, to.clone());
    streamGeo = new THREE.TubeGeometry(curve, 28, 0.02, 8, false);
    const total = streamGeo.index ? streamGeo.index.count : streamGeo.attributes.position.count;
    streamGeo.setDrawRange(0, Math.floor(total * amount));
    stream.geometry = streamGeo;
    stream.visible = true;
  };

  let pose = 'idle';
  let pulling = null;
  let pullT = 0;
  const PULL_SECONDS = 3.2;
  let blinkIn = 2 + Math.random() * 3;
  let blinkT = -1;
  let twitchIn = 4 + Math.random() * 5;
  let twitchT = -1;
  let twitchEar = 0;

  function update(dt, t) {
    // Breathing.
    torso.scale.y = 1 + Math.sin(t * 1.6) * 0.008;
    torso.position.y = -0.004 + Math.sin(t * 1.6) * 0.004;

    // Blink every few seconds.
    blinkIn -= dt;
    if (blinkIn <= 0 && blinkT < 0) blinkT = 0;
    if (blinkT >= 0) {
      blinkT += dt;
      const k = blinkT < 0.07 ? 1 - blinkT / 0.07 : Math.min(1, (blinkT - 0.07) / 0.08);
      eyes.forEach((e) => (e.scale.y = Math.max(0.08, k)));
      if (blinkT > 0.15) {
        blinkT = -1;
        blinkIn = 3 + Math.random() * 3;
        eyes.forEach((e) => (e.scale.y = 1));
      }
    }
    // Ear twitch now and then.
    twitchIn -= dt;
    if (twitchIn <= 0 && twitchT < 0) {
      twitchT = 0;
      twitchEar = Math.random() < 0.5 ? 0 : 1;
    }
    if (twitchT >= 0) {
      twitchT += dt;
      const s = ears[twitchEar].position.x > 0 ? 1 : -1;
      ears[twitchEar].rotation.z = -s * 0.6 - s * Math.sin(Math.min(1, twitchT / 0.3) * Math.PI) * 0.3;
      if (twitchT > 0.3) {
        twitchT = -1;
        twitchIn = 4 + Math.random() * 6;
      }
    }

    if (pulling) {
      pullT += dt;
      const p = pullT;
      let k;
      if (p < 0.5) k = ease(p / 0.5);
      else if (p < 2.6) k = 1;
      else k = 1 - ease(Math.min(1, (p - 2.6) / 0.5));
      setArms(REST, POUR, k);
      // Pull the top mug up and down while pouring.
      if (p > 0.5 && p < 2.6) arms[0].pivot.rotation.x += Math.sin((p - 0.5) * 6) * 0.09;
      head.rotation.x = p > 0.4 && p < 2.6 ? 0.18 : 0;
      head.rotation.y = 0;
      placeMugs(k);
      const flow = smooth(0.55, 0.8, p) * (1 - smooth(2.3, 2.55, p));
      buildStream(flow);
      setFill(smooth(0.75, 2.45, p));
      // Small proud nod at the end.
      if (p > 2.6) head.rotation.x = Math.sin(Math.min(1, (p - 2.6) / 0.5) * Math.PI) * 0.22;
      if (p >= PULL_SECONDS) {
        head.rotation.x = 0;
        buildStream(0);
        const done = pulling;
        pulling = null;
        settlePose();
        done.resolve();
      }
      return;
    }

    if (pose === 'wipe') {
      setArms(REST, REST, 0);
      arms[1].pivot.rotation.x = -0.9 + Math.sin(t * 3) * 0.08;
      arms[1].pivot.rotation.z = -0.3 + Math.cos(t * 3) * 0.12;
      group.updateWorldMatrix(true, true);
      handPos(arms[1], v);
      cloth.position.set(v.x, v.y - 0.075, v.z);
      head.rotation.x = 0.2;
    } else {
      head.rotation.x = Math.sin(t * 0.7) * 0.03;
      head.rotation.y = Math.sin(t * 0.37) * 0.08;
    }
  }

  function pull() {
    if (pulling) return pulling.promise;
    let resolve;
    const promise = new Promise((r) => (resolve = r));
    pulling = { promise, resolve };
    pullT = 0;
    cloth.visible = false;
    setFill(0);
    return promise;
  }

  // Arms, mugs and cloth for the current pose (wipe: the cloth is in hand, the mugs moved clear).
  function settlePose() {
    cloth.visible = pose === 'wipe';
    setArms(REST, REST, 0);
    placeMugs(0);
    if (pose === 'wipe') mugs[1].position.x -= 0.1;
  }

  function setPose(p) {
    pose = p === 'wipe' ? 'wipe' : 'idle';
    if (!pulling) settlePose(); // mid-pull, the pull settles into the new pose when it ends
  }

  placeMugs(0);
  return { group, update, pull, setPose };
}
