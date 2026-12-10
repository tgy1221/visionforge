// The character page's plain logic (no DOM, no three.js): which move plays after a tap, and turning the sticker
// canvas into a PNG blob on browsers with and without canvas.toBlob.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextMove, springFor, SPRING_CHAINS, FUR_SHELLS, furLength, framing, shaderReport } from '../../demos/character/character.js';
import { canvasToBlob } from '../../demos/character/sticker.js';

test('a tap starts that move', () => {
  assert.equal(nextMove('idle', 'wave'), 'wave');
  assert.equal(nextMove('idle', 'dance'), 'dance');
  assert.equal(nextMove('wave', 'bow'), 'bow', 'another move cuts in');
  assert.equal(nextMove('dance', 'wave'), 'wave', 'any other button ends the dance');
});

test('tapping the move that is playing: a one-off carries on, the dance stops', () => {
  assert.equal(nextMove('wave', 'wave'), null, 'rapid taps on Wave do not restart it');
  assert.equal(nextMove('bow', 'bow'), null);
  assert.equal(nextMove('dance', 'dance'), 'idle');
});

test('an unknown move changes nothing', () => {
  assert.equal(nextMove('idle', 'jump'), null);
  assert.equal(nextMove('idle', 'idle'), null, 'idle is not a button');
  assert.equal(nextMove('wave', undefined), null);
});

test('every spring bone has settings, with a tip length for its last bone', () => {
  for (const chain of SPRING_CHAINS) {
    const s = springFor(chain[0]);
    assert.ok(s, chain[0]);
    assert.ok(s.tip > 0.03 && s.tip < 0.3, `${chain[0]} tip ${s.tip}`);
    assert.ok(s.stiffness > 0 && s.stiffness < 1);
    assert.ok(s.damping > 0 && s.damping < 1);
    assert.equal(s.gravity.length, 3);
  }
  assert.equal(springFor('head'), null);
});

const PNG_BYTES = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const dataUrl = `data:image/png;base64,${Buffer.from(PNG_BYTES).toString('base64')}`;
const bytes = async (blob) => new Uint8Array(await blob.arrayBuffer());

test('the sticker uses canvas.toBlob where it exists', async () => {
  const blob = new Blob([PNG_BYTES], { type: 'image/png' });
  let type;
  const canvas = { toBlob: (cb, t) => { type = t; cb(blob); }, toDataURL: () => assert.fail('not needed') };
  assert.equal(await canvasToBlob(canvas), blob);
  assert.equal(type, 'image/png');
});

test('without canvas.toBlob, or when it gives nothing, the sticker comes from toDataURL', async () => {
  for (const canvas of [{ toDataURL: () => dataUrl }, { toBlob: (cb) => cb(null), toDataURL: () => dataUrl }]) {
    const blob = await canvasToBlob(canvas);
    assert.equal(blob.type, 'image/png');
    assert.deepEqual(await bytes(blob), PNG_BYTES);
  }
});

test('a canvas that cannot be read (a tainted or lost one) rejects instead of saving an empty file', async () => {
  await assert.rejects(canvasToBlob({ toDataURL: () => { throw new Error('SecurityError'); } }));
  await assert.rejects(canvasToBlob({ toDataURL: () => 'data:,' }), /empty/);
});

test('fur shells: 3 layers on the low tier, 6 on mid, 12 on high', () => {
  assert.deepEqual(FUR_SHELLS, { low: 3, mid: 6, high: 12 });
});

// fur length over the body, in the model's rest pose (y up, facing +z): none over the eyes, short under the apron
const EYES_AT = [[0.105, 1.345, 0.27], [-0.105, 1.345, 0.27]];
const R = 0.032;
const APRON = { min: [-0.36, 0.3, -0.34], max: [0.36, 0.65, 0.36] };
const fur = (p) => furLength(p, EYES_AT, R, APRON);

test('no fur over the eyes, short fur under the apron, full fur elsewhere (from 1.8 eye radii)', () => {
  assert.equal(fur(EYES_AT[0]), 0);
  assert.equal(fur([0.105 + 1.05 * R, 1.345, 0.27]), 0, 'just round the eye');
  assert.equal(fur([0.105 + 1.8 * R, 1.345, 0.27]), 1, 'full fur from 1.8 eye radii, so there is no bald ring');
  assert.ok(Math.abs(fur([0, 0.475, 0.33]) - 0.35) < 1e-9, 'apron front');
  assert.equal(fur([0, 1.3, -0.2]), 1, 'back of the head');
  assert.equal(fur([0, 0.475, -0.33]), 1, 'his back, behind the apron');
  assert.equal(fur([0, 1.0, 0.3]), 1, 'chest above the apron');
});

test('fur length changes smoothly (no jump over 0.5 between points 5 mm apart)', () => {
  const walk = (from, dir, n) => {
    let prev = fur(from);
    for (let i = 1; i <= n; i++) {
      const now = fur(from.map((v, k) => v + dir[k] * 0.005 * i));
      assert.ok(Math.abs(now - prev) <= 0.5, `jump ${prev} → ${now} at step ${i} from ${from}`);
      prev = now;
    }
  };
  walk(EYES_AT[0], [1, 0, 0], 40);
  walk([0, 0.2, 0.3], [0, 1, 0], 120);
  walk([0, 0.475, -0.3], [0, 0, 1], 120);
  walk([-0.5, 0.475, 0.3], [1, 0, 0], 200);
});

test('framing: Close up is nearer, and the full view still fits all of him as before', () => {
  const t = Math.tan(15 * Math.PI / 180); // half of the 30° field of view
  for (const aspect of [0.4, 0.78, 1, 2]) {
    const full = framing(false, aspect), close = framing(true, aspect);
    assert.ok(close.distance < full.distance, `aspect ${aspect}: close ${close.distance} vs full ${full.distance}`);
    assert.ok(full.distance * t >= 0.95, 'his whole height fits');
    assert.ok(full.distance * t * aspect >= 0.62, 'his raised arms fit');
    assert.ok(Math.abs(full.distance - (Math.max(0.95 / t, 0.62 / (t * aspect)) + 0.3)) < 1e-9, 'the default view is unchanged');
    assert.ok(close.distance * t >= 0.5, 'Close up shows head and chest');
  }
  assert.deepEqual(framing(false, 1).target, [0, 0.8, 0]);
  assert.deepEqual(framing(true, 1).target, [0, 1.05, 0.05]);
});

test("a shader the GPU cannot build is reported with the driver's own messages", () => {
  const logs = new Map([['P', 'link failed\n'], ['V', ''], ['F', "ERROR: 0:12: 'triH' : undeclared identifier\n"]]);
  const gl = { getProgramInfoLog: (p) => logs.get(p), getShaderInfoLog: (s) => logs.get(s) };
  const r = shaderReport(gl, 'P', 'V', 'F');
  assert.match(r, /program: link failed/);
  assert.match(r, /fragment shader: ERROR: 0:12: 'triH' : undeclared identifier/);
  assert.doesNotMatch(r, /vertex shader/, 'an empty log is left out');
  const quiet = { getProgramInfoLog: () => null, getShaderInfoLog: () => null };
  assert.match(shaderReport(quiet, 'P', 'V', 'F'), /no message from the driver/);
});
