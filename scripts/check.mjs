// Verifies the built site in _site/ before it is deployed. Any error fails the
// pipeline; warnings are printed (and annotated in GitHub Actions) but pass.
//   npm run build && npm run check      (or: npm test)
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, normalize, posix } from 'node:path';
import { parse } from 'node-html-parser';
import { site, pageUrl, basePath } from '../site.config.mjs';
import { rasterImages, readPngInfo, SOURCE_KEY, sha256File } from './lib/png.mjs';
import { findForbidden, loadTerms } from './lib/forbidden.mjs';
import { findLegacy } from './lib/legacy.mjs';
import { findPhoneNumbers, tierOnePackages, adsPackages } from './lib/contact-rules.mjs';
import { videoProblems, overBudget } from './lib/media-rules.mjs';
import { emberTextOnPaper } from './lib/ember-text.mjs';
import { registrationProblems } from './lib/business-claims.mjs';

const OUT = '_site';
const errors = [];
const warnings = [];
const notes = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const warn = (file, msg) => warnings.push(`${file}: ${msg}`);

if (!existsSync(OUT)) {
  console.error(`${OUT}/ not found — run \`npm run build\` first`);
  process.exit(1);
}

const files = readdirSync(OUT, { recursive: true })
  .map((f) => f.split('\\').join('/'))
  .filter((f) => statSync(join(OUT, f)).isFile())
  .sort();
const fileSet = new Set(files);
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const siteHost = new URL(site.url).host;

// ---------------------------------------------------------------- published set
for (const f of ['index.html', 'physical-ai.html', '404.html', 'robots.txt', 'sitemap.xml', 'assets/tailwind.css', 'assets/og.png']) {
  if (!fileSet.has(f)) err(f, 'required file missing from build');
}
for (const f of files) {
  if (/\.(md|mjs|cjs|ts|json|lock|yml|yaml|env)$/i.test(f) || f.split('/').some((p) => p.startsWith('.')) || f.startsWith('outreach/')) {
    err(f, 'non-site file would be published — check site.config.mjs publish/exclude');
  }
}

// ---------------------------------------------------------------- parse pages
const pages = new Map(); // path -> { root, ids, base }
for (const f of htmlFiles) {
  const root = parse(readFileSync(join(OUT, f), 'utf8'), { comment: false });
  const ids = new Set();
  for (const el of root.querySelectorAll('[id]')) {
    const id = el.getAttribute('id');
    if (ids.has(id)) err(f, `duplicate id="${id}" (breaks #${id} links)`);
    ids.add(id);
  }
  for (const el of root.querySelectorAll('a[name]')) ids.add(el.getAttribute('name'));
  pages.set(f, { root, ids, base: root.querySelector('base')?.getAttribute('href') });
}

// One-page demos that route by hash (#/cart, #/owner, #/cafe/3): those hashes name screens, not element ids.
const HASH_ROUTED = new Set(['demos/shop/index.html', 'demos/growth/index.html']);

// Resolve a reference from page `from` to a path inside _site, or null if external.
function resolveRef(from, ref, base) {
  let url;
  try {
    url = new URL(ref, `https://${siteHost}${base ?? posix.join(basePath, from)}`);
  } catch {
    return { bad: `unparseable URL "${ref}"` };
  }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  // Other sites can share the host (e.g. tgy1221.github.io/ and its other project
  // pages), so anything outside the base path is external too.
  if (url.host !== siteHost || !url.pathname.startsWith(basePath)) return null;
  let path = decodeURIComponent(url.pathname.slice(basePath.length));
  if (path === '' || path.endsWith('/')) path += 'index.html';
  else if (!fileSet.has(path) && fileSet.has(`${path}/index.html`)) path += '/index.html';
  return { path: normalize(path), hash: url.hash.slice(1) };
}

// ---------------------------------------------------------------- per-page checks
const sitemapPages = new Set();
for (const [pattern] of site.sitemap) {
  const re = new RegExp(`^${pattern.replace(/\./g, '\\.').replace(/\*/g, '[^/]*')}$`);
  for (const f of htmlFiles) if (re.test(f)) sitemapPages.add(f);
}

const year = new Date().getFullYear();

const quarterEnd = (q, y) => new Date(y, q * 3, 0, 23, 59, 59);

for (const [f, { root, ids, base }] of pages) {
  const html = root.toString();
  const meta = (attr, name) => root.querySelector(`meta[${attr}="${name}"]`)?.getAttribute('content');

  if (/cdn\.tailwindcss\.com|tailwind\.config\s*=/.test(html)) {
    err(f, 'uses the Tailwind Play CDN — link assets/tailwind.css and put theme changes in tailwind.config.js');
  }
  if (!root.querySelector('html')?.getAttribute('lang')) err(f, '<html> has no lang attribute');
  if (!root.querySelector('title')?.text.trim()) err(f, 'missing <title>');

  // Links, assets, anchors.
  for (const el of root.querySelectorAll('[href], [src]')) {
    if (el.tagName === 'BASE') continue;
    for (const attr of ['href', 'src']) {
      const ref = el.getAttribute(attr);
      if (!ref || /^(mailto|tel|javascript|data):/i.test(ref)) continue;
      const r = resolveRef(f, ref, base);
      if (!r) continue;
      if (r.bad) { err(f, r.bad); continue; }
      if (!fileSet.has(r.path)) { err(f, `broken ${attr}="${ref}" (no ${r.path} in build)`); continue; }
      // "#/cart"-style hashes on hash-routed demos are screens, not element ids; everywhere else they are checked.
      if (r.hash && !(HASH_ROUTED.has(r.path) && r.hash.startsWith('/')) && pages.has(r.path) && !pages.get(r.path).ids.has(r.hash)) err(f, `broken anchor ${attr}="${ref}"`);
    }
  }
  if (root.querySelector('link[href$="tailwind.css"]') && root.querySelector('head > :last-child')?.getAttribute('href')?.endsWith('tailwind.css') !== true) {
    warn(f, 'tailwind.css is not the last element in <head>; page <style> rules may now override utilities');
  }

  // Images need alt text.
  for (const img of root.querySelectorAll('img')) if (!img.hasAttribute('alt')) err(f, `<img src="${img.getAttribute('src')}"> has no alt`);

  // Structured data must be valid JSON.
  for (const s of root.querySelectorAll('script[type="application/ld+json"]')) {
    try { JSON.parse(s.text); } catch (e) { err(f, `invalid JSON-LD: ${e.message}`); }
  }

  // SEO + share metadata on every page in the sitemap.
  if (sitemapPages.has(f)) {
    if (!meta('name', 'description')) err(f, 'missing meta description');
    const canonical = root.querySelector('link[rel="canonical"]')?.getAttribute('href');
    if (canonical !== pageUrl(f)) err(f, `canonical should be ${pageUrl(f)} (is ${canonical ?? 'missing'})`);
    if (meta('property', 'og:url') !== pageUrl(f)) err(f, `og:url should be ${pageUrl(f)} (is ${meta('property', 'og:url') ?? 'missing'})`);
    for (const p of ['og:title', 'og:description', 'og:type']) if (!meta('property', p)) err(f, `missing ${p}`);
    if (meta('name', 'twitter:card') !== 'summary_large_image') err(f, 'twitter:card should be summary_large_image');
    for (const [attr, name] of [['property', 'og:image'], ['name', 'twitter:image']]) {
      const img = meta(attr, name);
      if (!img) { err(f, `missing ${name}`); continue; }
      if (!/\.(png|jpe?g|webp)$/i.test(img)) err(f, `${name} must be PNG/JPEG/WebP — LinkedIn, X and Slack ignore SVG (${img})`);
      if (!img.startsWith(`${site.url}/`)) err(f, `${name} must be an absolute ${site.url}/ URL (${img})`);
    }
  }

  // Accessibility basics on every sitemap page.
  if (sitemapPages.has(f)) {
    const mainId = root.querySelector('main')?.getAttribute('id');
    const first = root.querySelector('body a');
    if (!mainId) err(f, '<main> needs an id for the skip link to target');
    else if (first?.getAttribute('href') !== `#${mainId}`) err(f, `first link should be a skip link to #${mainId}`);
    for (const nav of root.querySelectorAll('nav')) if (!nav.getAttribute('aria-label')) err(f, '<nav> has no aria-label');
    for (const sec of root.querySelectorAll('section')) {
      if (!sec.querySelector('h1, h2')) err(f, `<section> without an h1/h2: "${sec.text.trim().replace(/\s+/g, ' ').slice(0, 40)}"`);
    }
  }

  // Overclaims the page must not make.
  const bodyText = (root.querySelector('body')?.text ?? '').toLowerCase().replace(/\s+/g, ' ');
  for (const phrase of site.overclaims?.[f] ?? []) {
    if (bodyText.includes(phrase)) err(f, `overclaims: "${phrase}"`);
  }

  // Honesty labels the page must carry.
  for (const label of site.labelled[f] ?? []) {
    if (!(root.querySelector('body')?.text ?? '').includes(label)) err(f, `missing required label "${label}"`);
  }

  // Leftovers of the old design (fonts, colour classes, page styles, gradient text).
  // The embedded 3D demo is a standalone document with its own <style>; check its fonts only.
  // Demos are made-up client sites with their own styles: no legacy check, but never indexed.
  const isDemo = f.startsWith('demos/');
  if (!isDemo) for (const finding of findLegacy(html, { fontsOnly: f === 'assets/flag4d-demo.html' })) err(f, finding);
  // Ember is never text on paper (tokens.mjs): use the tag's own colour or ink there, and keep ember for borders and dots.
  if (!isDemo) for (const finding of emberTextOnPaper(root)) err(f, `ember text on paper (about 2.6:1): ${finding}`);
  if (isDemo && meta('name', 'robots') !== 'noindex') err(f, 'demo pages need <meta name="robots" content="noindex">');

  // Email only: no phone numbers or call links anywhere (Yuan, 2026-12-01).
  const phones = findPhoneNumbers(html);
  if (phones.length) err(f, `contains a phone number or call link (${phones.join(', ')})`);

  for (const msg of videoProblems(html)) err(f, msg);

  // Stale, time-sensitive copy (warning only — it's a content decision).
  const text = root.querySelector('body')?.text ?? '';
  for (const m of text.matchAll(/\bQ([1-4])\s+(20\d\d)\b/g)) {
    if (quarterEnd(+m[1], +m[2]) < new Date()) warn(f, `mentions "${m[0]}", which has already ended`);
  }
  for (const m of text.matchAll(/©\s*(20\d\d)/g)) if (+m[1] < year) warn(f, `copyright year ${m[1]} is out of date`);
}

// The small-business page repeats the home page's Tier 1 packages: names and prices must match.
// Registration claims: no claim without an SSM number; with one, every footer shows it.
{
  const claimPages = new Map([...pages].filter(([f]) => sitemapPages.has(f)).map(([f, { root }]) => [f, root.toString()]));
  for (const msg of registrationProblems(claimPages, site.business)) err('site', msg);
}

if (pages.has('index.html') && pages.has('small-business.html')) {
  const home = tierOnePackages(pages.get('index.html').root.toString());
  const sme = tierOnePackages(pages.get('small-business.html').root.toString());
  if (!home.length || !sme.length) err('small-business.html', 'Tier 1 packages (article[data-tier1]) missing on the home page or this page');
  else if (JSON.stringify(home) !== JSON.stringify(sme)) {
    err('small-business.html', `Tier 1 packages differ from the home page: home ${JSON.stringify(home)} vs this page ${JSON.stringify(sme)}`);
  }
}

// The home page shows three of the AI ads packages: each must exist on ai-ads.html with the same price.
if (pages.has('index.html') && pages.has('ai-ads.html')) {
  const home = adsPackages(pages.get('index.html').root.toString());
  const ads = adsPackages(pages.get('ai-ads.html').root.toString());
  if (!home.length) err('index.html', 'AI ads packages (article[data-ads]) missing on the home page');
  for (const c of home) {
    const match = ads.find((a) => a.name === c.name);
    if (!match) err('index.html', `AI ads package "${c.name}" is not on ai-ads.html`);
    else if (match.price !== c.price) err('index.html', `AI ads package "${c.name}" price differs: home ${c.price} vs ai-ads.html ${match.price}`);
  }
}

// 404 page is served at any URL depth, so it must anchor relative URLs with <base>.
if (pages.has('404.html') && pages.get('404.html').base !== basePath) {
  err('404.html', `needs <base href="${basePath}"> so its links work at any URL depth`);
}

// ---------------------------------------------------------------- sitemap + robots
if (fileSet.has('sitemap.xml')) {
  const xml = readFileSync(join(OUT, 'sitemap.xml'), 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const listed = new Set();
  for (const loc of locs) {
    const r = resolveRef('sitemap.xml', loc);
    if (!r || r.bad || !fileSet.has(r.path)) err('sitemap.xml', `lists ${loc}, which is not in the build`);
    else if (listed.has(r.path)) err('sitemap.xml', `lists ${loc} twice`);
    else listed.add(r.path);
  }
  for (const f of htmlFiles) {
    if (!listed.has(f) && !site.unlisted.includes(f)) err(f, 'page is not in the sitemap — add it to site.config.mjs `sitemap` or `unlisted`');
  }
}
if (fileSet.has('robots.txt')) {
  const robots = readFileSync(join(OUT, 'robots.txt'), 'utf8');
  if (!robots.includes(`Sitemap: ${site.url}/sitemap.xml`)) err('robots.txt', `should contain "Sitemap: ${site.url}/sitemap.xml"`);
}

// ---------------------------------------------------------------- forbidden words
// The list is kept out of this public repo (.forbidden-terms, git-ignored, or the
// FORBIDDEN_TERMS env var). Matched words are never printed in CI: its logs are public.
const terms = loadTerms();
if (!terms) {
  notes.push('forbidden-word scan skipped: no .forbidden-terms file or FORBIDDEN_TERMS env var');
} else {
  for (const f of files) {
    if (!/\.(html|js|mjs|css|svg|xml|txt|json)$/i.test(f)) continue;
    const hits = findForbidden(readFileSync(join(OUT, f), 'utf8'), terms, { markup: /\.(html|svg|xml)$/i.test(f) });
    if (hits.length) err(f, process.env.GITHUB_ACTIONS ? `contains ${hits.length} forbidden word(s)` : `contains forbidden word(s): ${hits.join(', ')}`);
  }
}

// ---------------------------------------------------------------- rendered images
for (const img of rasterImages) {
  if (!fileSet.has(img.out)) { err(img.out, 'missing — run `npm run render:images`'); continue; }
  const info = readPngInfo(readFileSync(join(OUT, img.out)));
  if (info.width !== img.width || info.height !== img.height) err(img.out, `is ${info.width}x${info.height}, expected ${img.width}x${img.height}`);
  if (info.text[SOURCE_KEY] !== sha256File(img.src)) err(img.out, `is stale — ${img.src} changed since it was rendered; run \`npm run render:images\``);
}

// ---------------------------------------------------------------- media budget
for (const msg of overBudget(files.map((path) => ({ path, size: statSync(join(OUT, path)).size })))) err(msg.split(' ')[0], msg);

// ---------------------------------------------------------------- report
const gha = !!process.env.GITHUB_ACTIONS;
for (const n of notes) console.log(gha ? `::notice::${n}` : `note     ${n}`);
for (const w of warnings) console.log(gha ? `::warning::${w}` : `warning  ${w}`);
for (const e of errors) console.log(gha ? `::error::${e}` : `error    ${e}`);
console.log(`\nchecked ${htmlFiles.length} pages, ${files.length} files: ${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
