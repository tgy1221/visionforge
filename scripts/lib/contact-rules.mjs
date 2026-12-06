// Rules for how the site may be contacted (Yuan, 2026-12-01: email only, no phone
// number anywhere) and for keeping the Tier 1 packages identical across pages.
import { parse } from 'node-html-parser';

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
const CALL_LINK = /^(?:tel:|sms:|https?:\/\/(?:wa\.me|api\.whatsapp\.com)\/)/i;
// Malaysian mobile numbers: +60 / 60 / 0, then 1x, then 7–8 digits, with optional spaces or dashes.
const PHONE = /(?<![\d+])(?:\+?60[\s-]?|0)1\d[\s-]?\d{3,4}[\s-]?\d{4}(?!\d)/g;
const clean = (s) => s.replace(/\s+/g, ' ').trim();

/** Call links and phone numbers in a page's visible text and hrefs, in document order. */
export function findPhoneNumbers(html) {
  const found = [];
  (function walk(node) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        for (const m of child.text.matchAll(PHONE)) found.push(m[0]);
      } else if (child.nodeType === 1 && !SKIP.has(child.tagName)) {
        const href = child.getAttribute('href');
        if (href && CALL_LINK.test(href)) found.push(href);
        walk(child);
      }
    }
  })(parse(html));
  return found;
}

// Package cards: name from the card's h3 or h4, price from its first .headline.
const packageCards = (html, selector) =>
  parse(html)
    .querySelectorAll(selector)
    .map((card) => ({ name: clean(card.querySelector('h3, h4')?.text ?? ''), price: clean(card.querySelector('.headline')?.text ?? '') }));

/** The Tier 1 packages on a page: every article[data-tier1], name from its h3 or h4, price from its first .headline. */
export const tierOnePackages = (html) => packageCards(html, 'article[data-tier1]');

/** The AI video ads packages on a page: every article[data-ads], name from its h3 or h4, price from its first .headline. */
export const adsPackages = (html) => packageCards(html, 'article[data-ads]');
