// "Hide tags" toggle in the demo banner: hides the "Package: ..." tags on the page.

const KEY = 'vf-demo-tags';

export function initTags() {
  const btn = document.querySelector('.tags-toggle');
  if (!btn) return;
  const root = document.documentElement;
  const set = (hidden) => {
    root.classList.toggle('no-tags', hidden);
    btn.setAttribute('aria-pressed', String(hidden));
    btn.textContent = hidden ? 'Show tags' : 'Hide tags';
  };
  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {}
  set(saved === 'off');
  btn.addEventListener('click', () => {
    const hidden = !root.classList.contains('no-tags');
    set(hidden);
    try {
      if (hidden) localStorage.setItem(KEY, 'off');
      else localStorage.removeItem(KEY);
    } catch {}
  });
}
