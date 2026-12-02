// Wires the AI video ads demo page: the language and screen switches, the opening loops,
// choose-the-ending and the 3D cup. Which file each switch loads is decided in ads.js.
import { episode, ending, shouldAutoplay } from './ads.js';

// Captions language and label for each episode language.
const CAPTIONS = {
  bm: { srclang: 'ms', label: 'Bahasa Melayu' },
  zh: { srclang: 'zh', label: '中文' },
  en: { srclang: 'en', label: 'English' },
};

/**
 * Point a <video> at another clip and leave it paused. A clip with a captions track plays
 * with sound; a clip without one (the mall cut, captions burned in) is muted. `name`, when
 * given, becomes the player's aria-label; otherwise the current label is kept.
 */
export function setClip(video, { video: src, track }, { srclang = 'en', label = 'English', name } = {}) {
  video.pause();
  if (name) video.setAttribute('aria-label', name);
  for (const old of video.querySelectorAll('track')) old.remove();
  const silent = !track;
  video.muted = silent;
  video.toggleAttribute('muted', silent);
  video.setAttribute('src', src);
  let added = null;
  if (track) {
    added = video.ownerDocument.createElement('track');
    for (const [k, v] of Object.entries({ kind: 'captions', src: track, srclang, label, default: '' })) added.setAttribute(k, v);
    video.append(added);
  }
  video.load();
  if (added) added.track.mode = 'showing';
}

/** Mark the button whose data-<name> equals value as pressed, and the others as not. */
export function press(buttons, name, value) {
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.getAttribute(`data-${name}`) === value));
}

// ---- Page wiring (browser only; importing this file elsewhere does nothing) ----
if (typeof document !== 'undefined') {
  const motionOK = shouldAutoplay(window.matchMedia.bind(window));
  const all = (sel) => [...document.querySelectorAll(sel)];
  const labelOf = (buttons, name, value) => buttons.find((b) => b.dataset[name] === value).textContent.trim();

  // Episode 1: language and screen switches swap the clip and its captions, paused.
  const player = document.getElementById('ep1-player');
  const langs = all('[data-lang]');
  const screens = all('[data-screen]');
  const now = document.getElementById('ep1-now');
  const pick = { lang: 'en', screen: 'phone' };
  const choose = (name, value) => {
    if (pick[name] === value) return;
    pick[name] = value;
    const shown = `${labelOf(langs, 'lang', pick.lang)} · ${labelOf(screens, 'screen', pick.screen)}`;
    setClip(player, episode(pick.lang, pick.screen), { ...CAPTIONS[pick.lang], name: `Episode 1: The Long Pour, ${shown}` });
    press(langs, 'lang', pick.lang);
    press(screens, 'screen', pick.screen);
    now.textContent = `Showing: ${shown}`;
  };
  for (const b of langs) b.addEventListener('click', () => choose('lang', b.dataset.lang));
  for (const b of screens) b.addEventListener('click', () => choose('screen', b.dataset.screen));

  // Opening loops: silent; they start by themselves only when motion is welcome and they are
  // on screen. Otherwise they show their poster until tapped. A loop the viewer paused stays paused.
  const loops = all('[data-opening]').map((fig) => {
    const video = fig.querySelector('video');
    const button = fig.querySelector('button');
    const name = fig.querySelector('.opening-name').textContent.trim();
    const sync = () => {
      const verb = video.paused ? 'Play' : 'Pause';
      button.textContent = verb;
      button.setAttribute('aria-label', `${verb} ${name}`);
    };
    const toggle = () => {
      if (video.paused) {
        delete video.dataset.stopped;
        video.play().catch(sync);
      } else {
        video.dataset.stopped = '';
        video.pause();
      }
    };
    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    button.addEventListener('click', toggle);
    video.addEventListener('click', toggle);
    return video;
  });
  if (motionOK && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) target.pause();
          else if (!('stopped' in target.dataset)) target.play().catch(() => {});
        }
      },
      { threshold: 0.5 },
    );
    for (const v of loops) io.observe(v);
  }

  // One voice at a time: starting a clip with sound pauses any other clip with sound.
  document.addEventListener(
    'play',
    (e) => {
      if (e.target.muted) return;
      for (const v of all('video')) if (v !== e.target && !v.muted && !v.paused) v.pause();
    },
    true,
  );

  // Choose the ending: each button loads and plays its own ending.
  const endPlayer = document.getElementById('ending-player');
  const endButtons = all('[data-ending]');
  const outcomes = all('[data-outcome]');
  for (const b of endButtons) {
    b.addEventListener('click', () => {
      const choice = b.dataset.ending;
      setClip(endPlayer, ending(choice), { name: `Ending: ${b.textContent.trim()}` });
      press(endButtons, 'ending', choice);
      for (const o of outcomes) o.hidden = o.dataset.outcome !== choice;
      endPlayer.play().catch(() => {});
    });
  }

  // The cup turns by itself only when motion is welcome; it can always be spun by hand.
  const cup = document.querySelector('model-viewer');
  if (cup && motionOK) cup.setAttribute('auto-rotate', '');
}
