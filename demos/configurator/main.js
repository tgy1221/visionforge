// Starts the mug configurator: the form and the drawn mug first (ui.js, no three.js), then the 3D mug through a dynamic
// import, so a phone without WebGL2, an old browser or a failed download still gets a working form and a drawing.
// Test switches: ?3d=off shows the drawing, ?quality=low|mid|high picks a tier, ?motion=reduce stops the idle turn.
import { createForm } from './ui.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const view = $('#view');
let mug3d = null;
const form = createForm({ onChange: (state) => mug3d?.update(state) });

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
  if (err) console.warn('3D mug:', err);
  mug3d = null;
  window.__mug3d = 'off';
  view.classList.remove('is-3d');
  window.__mugNote?.(kind);
}

async function start3d() {
  const gpu = params.get('3d') === 'off' ? null : probeWebGL();
  if (!gpu || !window.HTMLScriptElement?.supports?.('importmap')) return to2d('none');
  const { createMugView } = await import('./view3d.js');
  const reduceMotion = params.get('motion') === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  mug3d = createMugView({
    canvas: $('#mug-3d'),
    gpu,
    reduceMotion,
    quality: params.get('quality'),
    onFirstFrame() {
      window.__mug3d = 'on';
      view.classList.add('is-3d');
      $('#view-note').hidden = true;
    },
    onError: (err) => to2d('lost', err),
  });
  mug3d.update(form.state);
}

start3d().catch((err) => to2d('none', err));

// for checking in a browser: the current choices and the 3D view's tier and frame count
window.__mug = {
  get state() { return form.state; },
  get stats() { return mug3d?.stats ?? null; },
};
