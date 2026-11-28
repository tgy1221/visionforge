// Builds the deployable site into _site/:
//   1. copies only the allow-listed public files (site.config.mjs `publish`)
//   2. compiles Tailwind (tailwind.config.js) to _site/assets/tailwind.css
//   3. generates sitemap.xml with <lastmod> from each page's last git commit
// The GitHub Actions workflow uploads _site/ as the Pages artifact, so nothing
// outside the allow-list (outreach notes, docs, scripts) is ever published.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { site, pageUrl } from '../site.config.mjs';

const OUT = '_site';
const t0 = Date.now();

// 1. Copy allow-listed files.
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
const excluded = new Set(site.exclude);
for (const entry of site.publish) {
  if (!existsSync(entry)) throw new Error(`publish entry not found: ${entry}`);
  cpSync(entry, join(OUT, entry), {
    recursive: true,
    filter: (src) => {
      const rel = relative('.', src);
      const name = rel.split('/').pop();
      return !excluded.has(rel) && !name.startsWith('.');
    },
  });
}

// 2. Compile Tailwind.
execFileSync(
  'node_modules/.bin/tailwindcss',
  ['-c', 'tailwind.config.js', '-i', 'src/tailwind.css', '-o', join(OUT, 'assets/tailwind.css'), '--minify'],
  { stdio: ['ignore', 'ignore', 'pipe'] },
);

// 3. Sitemap.
const today = new Date().toISOString().slice(0, 10);
const lastCommitDate = (file) => {
  try {
    const dirty = execFileSync('git', ['status', '--porcelain', '--', file], { encoding: 'utf8' }).trim();
    if (dirty) return today;
    return execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { encoding: 'utf8' }).trim() || today;
  } catch {
    return today;
  }
};

const expand = (pattern) => {
  if (!pattern.includes('*')) return [pattern];
  const dir = pattern.slice(0, pattern.lastIndexOf('/'));
  const re = new RegExp(`^${pattern.slice(dir.length + 1).replace(/\./g, '\\.').replace(/\*/g, '[^/]*')}$`);
  return readdirSync(dir).filter((f) => re.test(f)).map((f) => `${dir}/${f}`).sort();
};
const seen = new Set();
const urls = [];
for (const [pattern, changefreq, priority] of site.sitemap) {
  for (const path of expand(pattern)) {
    if (seen.has(path) || !statSync(path).isFile()) continue;
    seen.add(path);
    urls.push(
      `  <url>\n    <loc>${pageUrl(path)}</loc>\n    <lastmod>${lastCommitDate(path)}</lastmod>\n` +
        `    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
    );
  }
}
writeFileSync(
  join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
);

const count = (dir) => readdirSync(dir, { recursive: true }).filter((f) => statSync(join(dir, f)).isFile()).length;
console.log(`built ${OUT}/: ${count(OUT)} files, ${urls.length} sitemap URLs (${Date.now() - t0} ms)`);
