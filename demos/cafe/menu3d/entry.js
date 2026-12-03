// Kopi Contoh menu in 3D — the light part that loads with the page (no three.js import here).
// It turns each dish name into a button and imports the 3D viewer, and with it three.js, only when the menu
// comes near the screen. Without WebGL or import maps, the viewer says so and the list stays a plain list.
import { itemIdFor } from './items.js';

const section = document.getElementById('menu');
const wrap = section?.querySelector('.menu3d');
const stage = section?.querySelector('.stage');
const box = document.getElementById('menu-viewer');
const note = document.getElementById('menu-viewer-note');
const caption = document.getElementById('menu-viewer-name');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The dishes in the list, matched to their models by name.
const dishes = [...(section?.querySelectorAll('.menu .item') ?? [])]
  .map((row) => {
    const b = row.querySelector('b');
    return { row, b, id: itemIdFor(b?.textContent ?? ''), name: b?.textContent.trim(), price: row.querySelector('.price')?.textContent.trim() };
  })
  .filter((d) => d.id);

let viewer = null;
let selected = dishes[0]?.id ?? null;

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

function say(text) {
  note.textContent = text;
  note.hidden = false;
}

function select(id) {
  selected = id;
  for (const d of dishes) {
    const on = d.id === id;
    d.row.classList.toggle('selected', on);
    d.button?.setAttribute('aria-pressed', String(on));
  }
  const d = dishes.find((x) => x.id === id);
  if (d) caption.textContent = `${d.name} · ${d.price}`;
  viewer?.show(id);
}

// Keep the sticky viewer just under the café's sticky banner, whatever its height on this screen.
function stickUnderBanner() {
  const banner = document.querySelector('.demo-banner');
  stage.style.setProperty('--stick', `${(banner?.offsetHeight ?? 0) + 12}px`);
}

async function load(gpu) {
  say('Loading the 3D menu…');
  try {
    const { createMenuViewer } = await import('./viewer.js');
    viewer = await createMenuViewer({
      box,
      gpu,
      reducedMotion,
      onReady: () => (note.hidden = true),
      onLost: () => say('3D paused. It comes back when the browser frees the graphics.'),
    });
    viewer.show(selected);
  } catch (err) {
    console.error(err);
    stage.classList.add('off');
    say("The 3D menu couldn't load here. Everything on the menu is listed alongside.");
  }
}

function start() {
  if (!wrap || !stage || !box || !note || !caption || !dishes.length) return;
  const gpu = window.HTMLScriptElement?.supports?.('importmap') && 'IntersectionObserver' in window ? probeWebGL() : null;
  if (!gpu) {
    stage.classList.add('off');
    say("3D isn't available on this browser. Everything on the menu is listed alongside.");
    return;
  }

  // Each name becomes a button with the same look; the whole row is clickable too.
  for (const d of dishes) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pick';
    button.textContent = d.b.textContent;
    button.setAttribute('aria-controls', 'menu-viewer');
    button.setAttribute('aria-pressed', 'false');
    d.b.textContent = '';
    d.b.append(button);
    d.button = button;
    d.row.addEventListener('click', () => select(d.id));
  }
  wrap.classList.add('live');
  select(selected);
  stickUnderBanner();
  window.addEventListener('resize', stickUnderBanner);

  // three.js and the models load only when the menu is about a screen away.
  const io = new IntersectionObserver(
    (seen) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      io.disconnect();
      load(gpu);
    },
    { rootMargin: '600px 0px' },
  );
  io.observe(stage);
}

start();
