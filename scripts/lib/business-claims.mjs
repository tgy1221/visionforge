// Registration claims (trust fixes, 2026-12-06): while the business has no SSM number, no page may
// say it is registered; once it has one, every footer and the key pages must show it.
import { parse } from 'node-html-parser';

// "Are you registered with SSM?" is a question, not a claim, so it is let through.
const NULL_STATE = [
  /operating as a sole\s+proprietorship/i,
  /(?<!are\s+you\s)registered\s+with\s+SSM/i,
  /\bSSM\s+no\b/i,
  /Confidential\s+Client/i,
  /registered\s+business/i,
  /registered\s+company/i,
  /registered\s+Sdn\s+Bhd/i,
  /SSM-registered/i,
];
const QUESTION = 'Are you registered with SSM?';
const NEEDS_TEXT = new Set(['privacy.html', 'small-business.html']);
const clean = (s) => s.replace(/\s+/g, ' ').trim();

// The answers to the SSM question: the visible <details> and the JSON-LD FAQPage acceptedAnswer.
function faqAnswers(html) {
  const out = [];
  const root = parse(html);
  for (const d of root.querySelectorAll('details')) {
    if (clean(d.querySelector('summary')?.text ?? '') !== QUESTION) continue;
    d.querySelector('summary').remove();
    out.push(['visible', clean(d.text)]);
  }
  for (const sc of parse(html).querySelectorAll('script[type="application/ld+json"]')) {
    let data;
    try { data = JSON.parse(sc.text); } catch { continue; }
    const walk = (n) => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (!n || typeof n !== 'object') return;
      if (n.name === QUESTION && n.acceptedAnswer?.text) out.push(['JSON-LD', clean(n.acceptedAnswer.text)]);
      Object.values(n).forEach(walk);
    };
    walk(data);
  }
  return out;
}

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
      const flat = clean(html);
      for (const re of NULL_STATE) {
        const m = flat.match(re);
        if (m) out.push(`${path}: claims registration while no SSM number is set ("${m[0]}")`);
      }
      continue;
    }
    const want = `${business.name} (SSM ${business.ssm})`;
    const root = parse(html);
    const footer = clean(root.querySelector('footer')?.text ?? '');
    if (path !== 'privacy.html' && !footer.includes(want)) out.push(`${path}: footer must show "${want}"`);
    if (NEEDS_TEXT.has(path)) {
      root.querySelectorAll('footer').forEach((f) => f.remove());
      if (!clean(root.text).includes(want)) out.push(`${path}: must show "${want}" in the page text, not only the footer`);
    }
    if (html.includes(QUESTION)) {
      const answers = faqAnswers(html);
      if (!answers.length) out.push(`${path}: FAQ "${QUESTION}" found but no answer could be read`);
      for (const [where, text] of answers) {
        if (!text.includes(want)) out.push(`${path}: FAQ answer (${where}) must say "${want}"`);
        if (/Not yet\. We register Vision Forge with SSM/.test(text)) out.push(`${path}: FAQ answer (${where}) still says "Not yet"`);
      }
    }
  }
  return out;
}
