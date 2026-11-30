// Shared page behaviour for every Vision Forge page:
// reveal-on-scroll, top-bar state, mobile menu, word-by-word statements and
// section progress lines. Helpers in ./site-core.js. No globals.
import { splitWords, litCount, statementProgress, sectionProgress, onFirstScreen } from './site-core.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- Reveal on scroll: [data-reveal] gets .is-in once, as it comes into view.
// (A bottom margin rather than a visibility ratio, so very tall blocks still reveal.)
const reveal = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-in');
      reveal.unobserve(e.target);
    }
  },
  { rootMargin: '0px 0px -12% 0px' },
);
document.querySelectorAll('[data-reveal]').forEach((el) => {
  // Whatever is on screen at load (the hero's buttons sit in the bottom strip the
  // margin excludes) reveals at once instead of waiting for a scroll.
  const r = el.getBoundingClientRect();
  if (onFirstScreen(r.top, r.bottom, innerHeight)) el.classList.add('is-in');
  else reveal.observe(el);
});

// ---- Top bar: solid once the page has scrolled (CSS keeps "over-hero" bars clear until then).
const bar = document.querySelector('[data-bar]');
if (bar) {
  const setSolid = () => bar.classList.toggle('is-solid', scrollY > 8);
  setSolid();
  addEventListener('scroll', setSolid, { passive: true });
}

// ---- Mobile menu.
const menuButton = document.querySelector('.bar-menu-btn');
const menu = menuButton && document.getElementById(menuButton.getAttribute('aria-controls'));
if (menu) {
  const setMenu = (open, { restoreFocus = true } = {}) => {
    menu.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('menu-open', open);
    // Keep keyboard focus inside the menu while it covers the page.
    for (const el of document.body.children) if (!el.contains(menu)) el.inert = open;
    if (open) menu.querySelector('a')?.focus();
    else if (restoreFocus) menuButton.focus();
  };
  menuButton.addEventListener('click', () => setMenu(menu.hidden));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) setMenu(false);
  });
  // A menu link does its own navigation; just get the menu out of the way.
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a')) setMenu(false, { restoreFocus: false });
  });
  matchMedia('(min-width: 1024px)').addEventListener('change', (e) => {
    if (e.matches && !menu.hidden) setMenu(false, { restoreFocus: false });
  });
}

// ---- Statements: one <span> per word, lit progressively as the paragraph scrolls past.
// Statement paragraphs are plain text by design (inline markup would be flattened).
const statements = [...document.querySelectorAll('[data-statement]')].map((el) => {
  const words = splitWords(el.textContent);
  el.textContent = '';
  words.forEach((word, i) => {
    const span = document.createElement('span');
    span.textContent = word;
    el.append(span);
    if (i < words.length - 1) el.append(' ');
  });
  return { el, spans: [...el.querySelectorAll('span')] };
});
const progressBlocks = [...document.querySelectorAll('[data-progress]')];

if (reduced) {
  for (const { spans } of statements) spans.forEach((s) => s.classList.add('is-lit'));
  for (const el of progressBlocks) el.style.setProperty('--progress', '1');
} else if (statements.length || progressBlocks.length) {
  let ticking = false;
  const paint = () => {
    ticking = false;
    const vh = innerHeight;
    for (const { el, spans } of statements) {
      const r = el.getBoundingClientRect();
      const lit = litCount(statementProgress(r.top, r.height, vh), spans.length);
      spans.forEach((s, i) => s.classList.toggle('is-lit', i < lit));
    }
    for (const el of progressBlocks) {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--progress', String(sectionProgress(r.top, r.height, vh)));
    }
  };
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(paint);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  paint();
}
