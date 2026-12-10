// The character page's controls (demos/character/ui.js) on a small stand-in for the page: the Close up toggle shows as
// off once the 3D view has stopped, so it never claims a zoom the poster can't have.
import { test } from 'node:test';
import assert from 'node:assert/strict';

function el(attrs = {}) {
  const a = { ...attrs }, on = {};
  return {
    dataset: {}, hidden: false, disabled: false, textContent: '', checked: false, value: '',
    getAttribute: (k) => a[k] ?? null,
    setAttribute: (k, v) => { a[k] = String(v); },
    removeAttribute: (k) => { delete a[k]; },
    addEventListener: (type, fn) => { (on[type] ??= []).push(fn); },
    fire: (type) => (on[type] ?? []).forEach((fn) => fn({})),
  };
}

function fakePage() {
  const ids = { controls: el(), sticker: el(), 'sticker-note': el(), 'sticker-preview': el(), closeup: el({ 'aria-pressed': 'false' }), 'controls-note': el() };
  const moves = ['wave', 'dance', 'bow'].map((m) => Object.assign(el({ 'aria-pressed': 'false' }), { dataset: { move: m } }));
  const radios = ['everyday', 'cny', 'raya'].map((v, i) => Object.assign(el(), { value: v, checked: i === 0 }));
  return {
    ids,
    document: {
      querySelector: (s) => ids[s.replace(/^#/, '')] ?? null,
      querySelectorAll: (s) => (s.startsWith('button[data-move]') ? moves : s.startsWith('input[name="outfit"]') ? radios : []),
    },
  };
}

test('Close up shows as off once the 3D view stops', async () => {
  const saved = globalThis.document, page = fakePage();
  globalThis.document = page.document;
  try {
    const { createControls } = await import('../../demos/character/ui.js');
    const asked = [];
    const controls = createControls({ onMove() {}, onOutfit() {}, onSticker: async () => new Blob([]), onCloseUp: (on) => asked.push(on) });
    controls.setReady(true);
    page.ids.closeup.fire('click');
    assert.equal(page.ids.closeup.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(asked, [true]);
    controls.setReady(false); // what main.js does when 3D stops and the poster comes back
    assert.equal(page.ids.closeup.getAttribute('aria-pressed'), 'false');
  } finally {
    globalThis.document = saved;
  }
});
