// CSS text-transform: uppercase corrupts some text: σ becomes Σ (a different
// symbol), μ becomes a Latin-looking Μ, dB becomes DB. Finds such text inside
// the uppercase components unless a nearer element sets normal-case.
import { parse } from 'node-html-parser';

const UPPERCASED = ['mono-label', 'headline', 'tag', 'section-index', 'readout', 'btn', 'bar-links', 'uppercase'];
const HAZARD = /[α-ωµ]|\b(?:dB|kg|ms)\b/g;

function uppercased(node) {
  for (let n = node.parentNode; n && n.classList; n = n.parentNode) {
    const classes = n.classList.value;
    if (classes.includes('normal-case')) return false;
    if (classes.some((c) => UPPERCASED.includes(c))) return true;
  }
  return false;
}

export function findCaseHazards(html) {
  const found = [];
  (function walk(node) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        const text = child.text.replace(/\s+/g, ' ').trim();
        const hits = text.match(HAZARD);
        if (hits && uppercased(child)) for (const h of hits) found.push(`${h} in "${text}"`);
      } else if (child.nodeType === 1 && !['SCRIPT', 'STYLE'].includes(child.tagName)) walk(child);
    }
  })(parse(html));
  return found;
}
