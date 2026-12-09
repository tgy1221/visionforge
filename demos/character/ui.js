// The character page's controls (no three.js): move buttons, outfit radios and the sticker button. They live in one
// fieldset that main.js switches on once the 3D view has drawn.
import { STICKER } from './character.js';

const $ = (s) => document.querySelector(s);

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function createControls({ onMove, onOutfit, onSticker }) {
  const fieldset = $('#controls');
  const moves = [...document.querySelectorAll('button[data-move]')];
  const radios = [...document.querySelectorAll('input[name="outfit"]')];
  const sticker = $('#sticker');
  const stickerNote = $('#sticker-note');
  // a browser may bring back the last choice on Back, so read it rather than assume the first
  const state = { move: 'idle', outfit: (radios.find((r) => r.checked) ?? radios[0]).value };

  for (const b of moves) b.addEventListener('click', () => onMove(b.dataset.move));
  for (const r of radios) {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      state.outfit = r.value;
      onOutfit(r.value);
    });
  }

  let busy = false;
  sticker.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    sticker.setAttribute('aria-busy', 'true');
    stickerNote.textContent = 'Making your sticker…';
    try {
      save(await onSticker(), STICKER.name);
      stickerNote.textContent = `Saved as ${STICKER.name}.`;
    } catch (err) {
      console.warn('sticker:', err);
      stickerNote.textContent = "Sorry, the sticker couldn't be made on this browser.";
    } finally {
      busy = false;
      sticker.removeAttribute('aria-busy');
    }
  });

  return {
    state,
    // the button of the move that is playing shows as pressed; none while he idles
    showMove(id) {
      state.move = id;
      for (const b of moves) b.setAttribute('aria-pressed', String(b.dataset.move === id));
    },
    setReady(ready) {
      fieldset.disabled = !ready;
      $('#controls-note').hidden = ready;
    },
  };
}
