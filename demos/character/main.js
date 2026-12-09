// Starts the character page: the controls first (ui.js, no three.js), then the 3D view through a dynamic import, so a
// phone without WebGL2, an old browser or a failed download still gets the poster and a reason.
// Test switches: ?3d=off shows the poster, ?quality=low|mid|high picks a tier, ?motion=reduce stops the intro wave and
// the idle breathing, ?debug puts window.__tapir on the page.
import { createControls } from './ui.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const view = $('#view');
let tapir = null;

const controls = createControls({
  onMove: (id) => tapir?.play(id),
  onOutfit: (id) => tapir?.setOutfit(id),
  onCloseUp: (on) => tapir?.setCloseUp(on),
  onSticker: () => (tapir ? tapir.sticker() : Promise.reject(new Error('no 3D view'))),
});

function probeWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = window.WebGL2RenderingContext && c.getContext('webgl2');
    if (!gl) return null;
    const info = { maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return info;
  } catch {
    return null;
  }
}

function to2d(kind, err) {
  if (err) console.warn('3D character:', err);
  tapir = null;
  window.__tapir3d = 'off';
  view.classList.remove('is-3d');
  $('#tapir-3d').setAttribute('aria-hidden', 'true');
  controls.setReady(false);
  controls.showMove('idle');
  window.__tapirNote?.(kind);
}

async function start3d() {
  const gpu = params.get('3d') === 'off' ? null : probeWebGL();
  if (!gpu || !window.HTMLScriptElement?.supports?.('importmap')) return to2d('none');
  const { createCharacterView } = await import('./view3d.js');
  const reduceMotion = params.get('motion') === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  tapir = createCharacterView({
    canvas: $('#tapir-3d'),
    gpu,
    reduceMotion,
    quality: params.get('quality'),
    onFirstFrame() {
      window.__tapir3d = 'on';
      view.classList.add('is-3d');
      $('#tapir-3d').removeAttribute('aria-hidden');
      $('#view-note').hidden = true;
      controls.setReady(true);
    },
    onMove: (id) => controls.showMove(id),
    onError: (err, kind = 'lost') => to2d(kind, err),
  });
  tapir.setOutfit(controls.state.outfit);
}

start3d().catch((err) => to2d('none', err));

// for checking in a browser: the current move and outfit, the 3D view's tier and frame count, a way to step
// time, and the sticker without saving it
if (params.has('debug')) {
  window.__tapir = {
    get state() { return { ...controls.state, ready: !$('#controls').disabled }; },
    get stats() { return tapir?.stats ?? null; },
    advance: (dt) => tapir?.advance(dt),
    sticker: () => tapir?.sticker(),
  };
}
