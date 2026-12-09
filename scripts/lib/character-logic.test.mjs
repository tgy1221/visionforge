// The character page's plain logic (no DOM, no three.js): which move plays after a tap, and turning the sticker
// canvas into a PNG blob on browsers with and without canvas.toBlob.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextMove, springFor, SPRING_CHAINS } from '../../demos/character/character.js';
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
