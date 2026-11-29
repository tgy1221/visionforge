// Guard against words that must never reach this public repo or the site:
// unpublished research codenames and other companies' brands.
//
// The list itself is NOT in the repo. It is read from the FORBIDDEN_TERMS
// environment variable (comma- or newline-separated) or from the git-ignored
// file .forbidden-terms (one word per line, # comments allowed).
import { existsSync, readFileSync } from 'node:fs';

export function parseTerms(text) {
  return text
    .split(/[\n,]/)
    .map((line) => line.replace(/#.*/, '').trim().toLowerCase())
    .filter(Boolean);
}

/** @returns {string[] | null} the terms, or null when no list is available */
export function loadTerms({ env = process.env, file = '.forbidden-terms' } = {}) {
  if (env.FORBIDDEN_TERMS) return parseTerms(env.FORBIDDEN_TERMS);
  if (existsSync(file)) return parseTerms(readFileSync(file, 'utf8'));
  return null;
}

// Words shorter than this must match a token (or 2–3 joined tokens) exactly;
// longer ones also match with a suffix glued on ("…v2", "…s", "…2026").
const MIN_PREFIX_LEN = 5;

function scan(text, terms, found) {
  const tokens = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  for (let i = 0; i < tokens.length; i++) {
    let run = '';
    for (let k = 0; k < 3 && i + k < tokens.length; k++) {
      run += tokens[i + k];
      for (const term of terms) {
        if (run === term || (term.length >= MIN_PREFIX_LEN && run.startsWith(term))) found.add(term);
      }
    }
  }
}

/**
 * Terms that occur in `text`, also when split by spaces, punctuation, soft hyphens
 * or (with `markup: true`) tags and <wbr>. Attribute values are scanned too.
 * @returns {string[]}
 */
export function findForbidden(text, terms, { markup = false } = {}) {
  const found = new Set();
  const clean = text.replace(/­/g, '');
  scan(clean, terms, found);
  if (markup) {
    const stripped = clean
      .replace(/&shy;|&#173;|&#xad;/gi, '')
      .replace(/<wbr\s*\/?>/gi, '')
      .replace(/<[^>]*>/g, '');
    scan(stripped, terms, found);
  }
  return [...found];
}
