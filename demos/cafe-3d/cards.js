// The cards that slide up for the menu and the opening hours (no three.js import, unit-tested).

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function menuCardHTML(menu) {
  const lines = menu
    .map((m) => `<div class="line"><span><b>${esc(m.name)}</b><small>${esc(m.note)}</small></span><span class="price">${esc(m.price)}</span></div>`)
    .join('');
  return `<h2 id="card-title">Menu</h2><div class="lines">${lines}</div><p class="note">Same menu and prices as the café site. A made-up café: nothing is for sale.</p>`;
}

export function hoursCardHTML(hours) {
  const lines = hours.map((h) => `<div class="line"><span>${esc(h.days)}</span><b>${esc(h.time)}</b></div>`).join('');
  return `<h2 id="card-title">Opening hours</h2><div class="lines">${lines}</div><p class="note">Same hours as the café site.</p>`;
}
