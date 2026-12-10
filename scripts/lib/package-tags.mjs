// Rules for the "Package: <name>" tags on the demo pages.
import { parse } from 'node-html-parser';

export const CUSTOM_TAG = 'Custom feature, priced before we start';

/** Names a tag may carry: the price-list names on small-business.html, "3D menu", the custom tag. */
export function allowedTags(readFile) {
  const root = parse(readFile('small-business.html'));
  const names = root.querySelectorAll('[data-price-list] dt').map((d) => d.text.trim());
  return new Set([...names, '3D menu', CUSTOM_TAG]);
}

/** Problems in every `.pkg` of the page: unknown name, a price, or a link. */
export function tagProblems(html, allowed) {
  const problems = [];
  for (const p of parse(html).querySelectorAll('.pkg')) {
    const text = p.text.replace(/\s+/g, ' ').trim();
    const m = text.match(/^Package: (.+)$/);
    if (!m || !allowed.has(m[1])) problems.push(`unknown package tag: "${text}"`);
    if (/\bRM\s?\d/.test(text)) problems.push(`price in package tag: "${text}"`);
    if (p.querySelector('a')) problems.push(`link in package tag: "${text}"`);
  }
  return problems;
}
