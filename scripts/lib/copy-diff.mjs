// Finds text that was on the old version of a page but is missing from the new
// one, so a markup rebuild can't silently drop a price, a metric or a sentence.
// Compares visible text only: markup, whitespace and entities don't matter;
// letter case does (uppercase looks must come from CSS, not from retyping).
import { parse } from 'node-html-parser';

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const letters = (s) => (s.match(/\p{L}/gu) ?? []).length;

function textChunks(html) {
  const root = parse(html);
  const body = root.querySelector('body') ?? root;
  const out = [];
  (function walk(node) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        const t = norm(child.text);
        if (t) out.push(t);
      } else if (child.nodeType === 1 && !SKIP.has(child.tagName)) walk(child);
    }
  })(body);
  return out;
}

export function missingText(oldHtml, newHtml) {
  const haystack = norm(textChunks(newHtml).join(' '));
  const missing = [];
  for (const chunk of textChunks(oldHtml)) {
    if (letters(chunk) < 3 || haystack.includes(chunk) || missing.includes(chunk)) continue;
    missing.push(chunk);
  }
  return missing;
}
