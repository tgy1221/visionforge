// Wires the districts page: which place, the panel text, the switcher, the buttons, and the 3D scene.
// Runs only where the head script found WebGL2 and import maps (html.has-3d); otherwise the plain page stays.
// three.js is loaded (through scene.js) only on that path.
import { pickPlace, statsLine, landmarkLine, sceneLabel, showSwitcher, switcherLinks, loadPlace } from './place.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const say = (msg) => { $('status').textContent = msg; };

async function loadPlaces() {
  try {
    const res = await fetch('places.json');
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()).places;
  } catch {
    throw new Error("Couldn't load the list of places");
  }
}

function fillSwitcher(places, current) {
  const nav = $('places');
  if (!showSwitcher(places)) {
    nav.hidden = true;
    return;
  }
  const list = nav.querySelector('ul');
  for (const link of switcherLinks(places, current)) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = link.href;
    a.textContent = link.text;
    if (link.current) a.setAttribute('aria-current', 'page');
    li.append(a);
    list.append(li);
  }
}

async function main() {
  if (!root.classList.contains('has-3d')) return;
  const q = new URLSearchParams(location.search);
  const places = await loadPlaces();
  const place = pickPlace(places, location.search);
  $('place-title').textContent = `${place.title}: the district at night`;
  $('c').setAttribute('aria-label', sceneLabel(place));
  fillSwitcher(places, place);

  const data = await loadPlace(fetch, place);
  $('place-stats').textContent = statsLine(data);
  $('place-landmark').textContent = landmarkLine(place, data);

  const { createScene } = await import('./scene.js');
  if (!root.classList.contains('has-3d')) return; // the head script gave up while we were loading
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches || q.get('motion') === 'reduce';
  const phone = matchMedia('(pointer: coarse)').matches;
  const onLost = () => {
    say('The 3D view stopped. Here is a picture instead; reload the page to try again.');
    window.__noScene?.('lost');
  };
  const view = createScene($('c'), data, { reduceMotion, phone, debug: q.has('debug'), onLost });
  window.__scene3d = 'on';
  $('scene').classList.add('ready');

  const guessed = $('guessed');
  guessed.addEventListener('click', () => {
    const on = guessed.getAttribute('aria-pressed') !== 'true';
    guessed.setAttribute('aria-pressed', String(on));
    view.setGuessed(on);
    say(on ? `${data.counts.guessed.toLocaleString('en-US')} buildings with a guessed height are shown in orange.` : 'Guessed heights hidden.');
  });
  $('replay').addEventListener('click', () => {
    view.replay();
    say(reduceMotion ? 'Back to the starting view.' : 'Replaying from the flat map.');
  });
  say(`Loaded: ${place.title}.`);
}

main().catch((err) => {
  say(err.message);
  window.__noScene?.('load', err);
});
