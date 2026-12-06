// The Viewfinder rule (tokens.mjs): ember is the one accent and never text on paper (about 2.6:1 on #ECE9E2).
// Ember text is fine on ink, also on an ink panel inside a paper section; ember dots, borders and fills are fine
// anywhere. The surface an element sits on is the nearest one set on it or an ancestor.
const PAPER = new Set(['surface-paper', 'bg-paper']);
const INK = new Set(['surface-ink', 'surface-ink-2', 'bg-ink', 'bg-ink-2']);
const EMBER_TEXT = /^text-ember(\/\d+)?$/;

const classes = (el) => (el.getAttribute?.('class') ?? '').split(/\s+/).filter(Boolean);

/** 'paper', 'ink', or null when no surface is set on the element or above it. */
function surfaceOf(el) {
  for (let n = el; n && n.getAttribute; n = n.parentNode) {
    const cls = classes(n);
    if (cls.some((c) => PAPER.has(c))) return 'paper';
    if (cls.some((c) => INK.has(c))) return 'ink';
  }
  return null;
}

/**
 * Elements with ember text on a paper surface, in a parsed page (node-html-parser root).
 * @returns {string[]} one line per element, e.g. `<span> "Best value · introductory"`
 */
export function emberTextOnPaper(root) {
  return root.querySelectorAll('[class]')
    .filter((el) => classes(el).some((c) => EMBER_TEXT.test(c)) && surfaceOf(el) === 'paper')
    .map((el) => `<${el.tagName.toLowerCase()}> "${el.text.replace(/\s+/g, ' ').trim().slice(0, 40)}"`);
}
