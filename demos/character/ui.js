// The character page's controls (no three.js): move buttons, the Close up toggle, outfit radios and the sticker button. They live in one
// fieldset that main.js switches on once the 3D view has drawn.
import { STICKER } from './character.js';

const $ = (s) => document.querySelector(s);

function download(url, name) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
}

export function createControls({ onMove, onOutfit, onSticker, onCloseUp = () => {} }) {
  const fieldset = $('#controls');
  const moves = [...document.querySelectorAll('button[data-move]')];
  const radios = [...document.querySelectorAll('input[name="outfit"]')];
  const sticker = $('#sticker');
  const stickerNote = $('#sticker-note');
  const preview = $('#sticker-preview');
  let shown = null; // the sticker's object URL, kept while it is on the page
  // a browser may bring back the last choice on Back, so read it rather than assume the first
  const state = { move: 'idle', outfit: (radios.find((r) => r.checked) ?? radios[0]).value };

  for (const b of moves) b.addEventListener('click', () => onMove(b.dataset.move));
  const closeup = $('#closeup');
  closeup.addEventListener('click', () => {
    const on = closeup.getAttribute('aria-pressed') !== 'true';
    closeup.setAttribute('aria-pressed', String(on));
    onCloseUp(on);
  });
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
      const url = URL.createObjectURL(await onSticker());
      download(url, STICKER.name);
      // some browsers (in-app ones in social apps) drop downloads, so it also shows here to press and hold
      preview.src = url;
      preview.hidden = false;
      if (shown) URL.revokeObjectURL(shown);
      shown = url;
      stickerNote.textContent = `Your sticker is ready (${STICKER.name}). If it did not download, press and hold it, or right-click it, to save it.`;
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
      if (!ready) closeup.setAttribute('aria-pressed', 'false'); // the poster has no Close up
    },
  };
}
