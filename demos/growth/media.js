// Video and 3D helpers for the growth demo. Nothing runs at import time (node tests import this file):
// DOM work happens only inside the functions, and three.js is imported only when chapter 3 first opens.

/** Pauses every video under `root`. One that throws (already gone, never loaded) does not stop the rest. */
export function stopAllVideos(root) {
  for (const v of root?.querySelectorAll?.('video') ?? []) {
    try {
      v.pause();
    } catch {
      // nothing to pause
    }
  }
}

/** Plays a video muted and inline. Resolves true if it plays, false if the browser said no; never rejects. */
export function playMuted(video) {
  if (!video) return Promise.resolve(false);
  try {
    video.muted = true; // the property, not the attribute, is what lets a page start a video by itself
    video.setAttribute('playsinline', '');
    return Promise.resolve(video.play()).then(() => true, () => false);
  } catch {
    return Promise.resolve(false);
  }
}

/**
 * The play button over a muted loop: a real button that plays or pauses it and says which it will do.
 * It carries data-video, so pausing the story leaves this video to the button.
 */
export function videoToggle(video) {
  const doc = video.ownerDocument;
  const icon = doc.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  const label = doc.createElement('span');
  const button = doc.createElement('button');
  button.setAttribute('type', 'button');
  button.setAttribute('class', 'vid-btn');
  button.setAttribute('data-video', '');
  button.append(icon, label);
  const sync = () => {
    icon.textContent = video.paused ? '▶' : '❚❚';
    label.textContent = video.paused ? 'Play video' : 'Pause video';
  };
  button.addEventListener('click', () => (video.paused ? playMuted(video).then(sync) : video.pause()));
  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  sync();
  return button;
}

/** Points a video at another cut, left paused: native controls, its poster, sound and one captions track. */
export function showCut(video, { src, poster, captions, srclang, label }) {
  video.pause();
  for (const old of video.querySelectorAll('source, track')) old.remove();
  video.setAttribute('src', src);
  video.setAttribute('poster', poster);
  video.setAttribute('controls', '');
  video.removeAttribute('loop');
  video.removeAttribute('muted');
  video.muted = false; // it has sound now, so it carries captions
  const track = video.ownerDocument.createElement('track');
  for (const [k, v] of Object.entries({ kind: 'captions', src: captions, srclang, label, default: '' })) track.setAttribute(k, v);
  video.append(track);
  video.load();
  if (track.track) track.track.mode = 'showing';
}

// ---------------------------------------------------------------- the 3D menu
const NOTES = {
  loading: 'Loading the 3D menu…',
  ready: 'Tap a dish on the menu to see it in 3D. Drag to turn it.',
  lost: '3D paused. It comes back when the browser frees the graphics.',
  none: "3D isn't available on this browser, so the menu is a list.",
  failed: "The 3D menu couldn't load here, so the menu is a list.",
};

/** The same check as the café's menu (demos/cafe/menu3d/entry.js): WebGL2, import maps and the observers. */
function probeWebGL() {
  if (!window.HTMLScriptElement?.supports?.('importmap') || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return null;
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

let menu = null; // one viewer for the page's life: { holder, promise }
/** A CDN that never answers (no error either) gives up after this long: the list and the photo come back. */
const LOAD_MS = 8000;

/**
 * Puts the 3D menu into `box` (chapter 3's empty .menu3d). The first call probes WebGL2 and loads the café's
 * viewer and three.js; later calls move the same viewer into the new box, so leaving chapter 3 keeps it.
 * Resolves to the viewer ({ show(id) }) or null: without WebGL2, on a load error or after LOAD_MS without an
 * answer, the box keeps a one-line note and box[data-state="off"] shows the menu photo again.
 * A viewer made while chapter 3 is off screen starts at 1×1; its ResizeObserver on `view` sizes it once the
 * holder is back in a box (demos/cafe/menu3d/viewer.js).
 */
export function loadMenu3d(box, { reducedMotion = false } = {}) {
  if (!menu) menu = startMenu3d(reducedMotion);
  if (menu.holder.parentNode !== box) {
    box.replaceChildren(menu.holder);
    box.dataset.state = menu.state;
  }
  return menu.promise;
}

function startMenu3d(reducedMotion) {
  const view = document.createElement('div');
  view.className = 'menu3d-view';
  const note = document.createElement('p');
  note.className = 'menu3d-note';
  note.setAttribute('aria-live', 'polite');
  const holder = document.createElement('div');
  holder.className = 'menu3d-holder';
  holder.append(view, note);
  const m = { holder, state: 'loading', promise: null };
  const set = (state, text) => {
    m.state = state;
    note.textContent = text;
    view.hidden = state === 'off';
    if (holder.parentNode) holder.parentNode.dataset.state = state;
  };
  const gpu = probeWebGL();
  if (!gpu) {
    set('off', NOTES.none);
    m.promise = Promise.resolve(null);
    return m;
  }
  set('loading', NOTES.loading);
  let done = false;
  let timer = 0;
  const load = import('../cafe/menu3d/viewer.js').then(({ createMenuViewer }) => (done ? null : createMenuViewer({
    box: view,
    gpu,
    reducedMotion,
    onReady: () => set('ready', NOTES.ready),
    onLost: () => set('lost', NOTES.lost),
  })));
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => {
      done = true;
      reject(new Error(`The 3D menu did not load in ${LOAD_MS / 1000} s`));
    }, LOAD_MS);
  });
  m.promise = Promise.race([load, late])
    .catch((err) => {
      console.error(err);
      view.replaceChildren();
      set('off', NOTES.failed);
      return null;
    })
    .finally(() => {
      done = true; // a viewer module that arrives after giving up never makes a viewer
      clearTimeout(timer);
    });
  return m;
}
