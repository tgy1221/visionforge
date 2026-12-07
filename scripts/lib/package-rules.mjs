// Package cards may appear on any page, but each must be a copy of the source page's card (same name, same price).

/**
 * @param {{file: string, html: string}[]} pages every page to check, source page included
 * @param {string} sourceFile the page that owns the cards (small-business.html or ai-ads.html)
 * @param {(html: string) => {name: string, price: string}[]} select tierOnePackages or adsPackages
 * @returns {string[]} one message per bad card, plus one if the source has no cards
 */
export function packageSubsetProblems(pages, sourceFile, select) {
  const source = pages.find((p) => p.file === sourceFile);
  const owned = source ? select(source.html) : [];
  if (!owned.length) return [`${sourceFile}: no package cards found, so other pages' cards cannot be checked`];
  const out = [];
  for (const { file, html } of pages) {
    if (file === sourceFile) continue;
    for (const c of select(html)) {
      const match = owned.find((o) => o.name === c.name);
      if (!match) out.push(`${file}: package "${c.name}" is not on ${sourceFile}`);
      else if (match.price !== c.price) out.push(`${file}: package "${c.name}" price differs: ${c.price} here vs ${match.price} on ${sourceFile}`);
    }
  }
  return out;
}
