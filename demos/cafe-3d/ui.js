// Kopi Contoh in 3D — the page around the scene: mood pills, the Explore buttons, the sound and film
// buttons, the hint and the card. Everything the 3D view does can also be done from here.

export function initUI({ onMood, onSound, onHotspot, onClose, onFilm }) {
  const $ = (s) => document.querySelector(s);
  const pills = [...document.querySelectorAll('[data-mood]')];
  const card = $('#card');
  const body = $('#card-body');
  const hint = $('#hint');
  const sound = $('#sound');
  const film = $('#film');
  let returnTo = null;
  let openId = null;

  pills.forEach((b) => b.addEventListener('click', () => onMood(b.dataset.mood)));
  document.querySelectorAll('[data-hotspot]').forEach((b) =>
    b.addEventListener('click', () => {
      returnTo = b;
      onHotspot(b.dataset.hotspot, b);
    }),
  );
  sound.addEventListener('click', () => onSound());
  film?.addEventListener('click', () => onFilm());
  card.querySelector('.close').addEventListener('click', () => onClose());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') onClose();
  });

  return {
    setMood(id) {
      document.body.dataset.mood = id;
      pills.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mood === id)));
    },
    setSound(on) {
      sound.setAttribute('aria-pressed', String(on)); // the pressed look and state say on/off; the label stays
    },
    // A polite note for screen readers when something happens without a card (the kopi pull).
    announce(text) {
      const s = $('#status');
      s.textContent = '';
      setTimeout(() => (s.textContent = text), 50);
    },
    setFilm(on) {
      document.body.classList.toggle('filming', on);
      if (film) film.setAttribute('aria-pressed', String(on));
    },
    showCard(id, html, from) {
      openId = id;
      if (from) returnTo = from;
      else if (!returnTo) returnTo = document.activeElement;
      body.innerHTML = html;
      card.setAttribute('aria-labelledby', 'card-title');
      card.hidden = false;
      card.setAttribute('tabindex', '-1');
      card.focus({ preventScroll: true });
    },
    hideCard() {
      if (card.hidden) return;
      card.hidden = true;
      openId = null;
      const back = returnTo;
      returnTo = null;
      if (back && document.contains(back) && typeof back.focus === 'function') back.focus({ preventScroll: true });
    },
    get openCard() {
      return openId;
    },
    hideHint() {
      hint.classList.add('gone');
    },
  };
}
