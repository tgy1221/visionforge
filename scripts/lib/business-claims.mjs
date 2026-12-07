// Registration claims (trust fixes, 2026-12-06): while the business has no SSM number, no page may
// say it is registered; once it has one, every footer and the key pages must show it.
import { parse } from 'node-html-parser';

// "Are you registered with SSM?" is a question, not a claim, so it is let through.
const NULL_STATE = [
  /operating as a sole proprietorship/i,
  /(?<!are you )registered with SSM/i,
  /\bSSM no\b/i,
  /Confidential Client/i,
];
const NEEDS_TEXT = new Set(['privacy.html', 'small-business.html']);
const clean = (s) => s.replace(/\s+/g, ' ').trim();

/**
 * Problems with how pages state the business registration.
 * @param {Map<string, string>} pages path -> html
 * @param {{ name: string, ssm: string|null }} business
 * @returns {string[]}
 */
export function registrationProblems(pages, business) {
  const out = [];
  for (const [path, html] of pages) {
    if (!business.ssm) {
      for (const re of NULL_STATE) {
        const m = html.match(re);
        if (m) out.push(`${path}: claims registration while no SSM number is set ("${m[0]}")`);
      }
      continue;
    }
    const want = `${business.name} (SSM ${business.ssm})`;
    const root = parse(html);
    const footer = clean(root.querySelector('footer')?.text ?? '');
    if (path !== 'privacy.html' && !footer.includes(want)) out.push(`${path}: footer must show "${want}"`);
    if (NEEDS_TEXT.has(path) && !clean(root.text).includes(want)) out.push(`${path}: must show "${want}"`);
  }
  return out;
}
