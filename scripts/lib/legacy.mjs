// Finds leftovers of the pre-Viewfinder design in a page, so a half-migrated
// page can't ship: old fonts (Archivo and JetBrains Mono left in the 2026-12-06 font refresh), old colour classes (Tailwind drops unknown
// classes silently), page <style> blocks and gradient text.
const OLD_FONTS = ['Manrope', 'Newsreader', 'Archivo', 'JetBrains Mono'];
const OLD_COLOUR = new RegExp(
  '^(?:[\\w-]+:)*(?:bg|text|border|from|via|to|ring|shadow|fill|stroke|decoration|outline|divide|placeholder)-' +
    '(?:ink-\\d{2,}|accent-\\d+|amber-\\d+|slate-\\d+|emerald-\\d+)(?:/\\d+)?$',
);

export function findLegacy(html, { fontsOnly = false } = {}) {
  const found = [];
  const add = (msg) => found.includes(msg) || found.push(msg);

  for (const m of html.matchAll(/family=([A-Za-z+]+)/g)) {
    const family = m[1].replace(/\+/g, ' ');
    if (OLD_FONTS.includes(family)) add(`loads old font ${family}`);
  }
  for (const m of html.matchAll(/font-family\s*:\s*([^;}"]+)/gi)) {
    for (const font of OLD_FONTS) if (new RegExp(`\\b${font}\\b`).test(m[1])) add(`uses old font ${font} in font-family`);
  }
  if (fontsOnly) return found;

  for (const m of html.matchAll(/\bclass="([^"]*)"/g)) {
    for (const token of m[1].split(/\s+/)) if (OLD_COLOUR.test(token)) add(`old colour class ${token}`);
  }
  if (/<style[\s>]/i.test(html)) add('has a <style> block');
  if (/background-clip\s*:\s*text/i.test(html)) add('gradient text (background-clip: text)');
  return found;
}
