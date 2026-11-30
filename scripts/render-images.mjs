// Renders SVG sources to PNG with resvg (no browser), using the real web fonts
// (Archivo regular + expanded, JetBrains Mono; downloaded once into .cache/fonts/).
// Run after editing assets/og.svg or assets/favicon.svg:
//   npm run render:images            # re-renders only images whose SVG changed
//   npm run render:images -- --force # re-renders everything
// The PNGs are committed; CI only verifies they match their SVG sources.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { rasterImages, addPngText, readPngInfo, SOURCE_KEY, sha256File } from './lib/png.mjs';

// A plain (non-browser) client gets static per-weight TTFs, which resvg needs.
// Archivo comes as two static instances: 500 at normal width, 800 expanded (wdth 125).
const FONT_CSS =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100,500;125,800&family=JetBrains+Mono:wght@400;500';
const FONT_FACES = 4;
const FONT_DIR = '.cache/fonts';
const force = process.argv.includes('--force');

async function fontFiles() {
  mkdirSync(FONT_DIR, { recursive: true });
  const css = await (await fetch(FONT_CSS)).text();
  const faces = [...css.matchAll(/font-family:\s*'([^']+)';[\s\S]*?font-weight:\s*(\d+);[\s\S]*?src:\s*url\(([^)]+\.ttf)\)/g)];
  if (faces.length !== FONT_FACES) throw new Error(`expected ${FONT_FACES} font faces from Google Fonts, got ${faces.length}`);
  const files = [];
  for (const [, family, weight, url] of faces) {
    const file = join(FONT_DIR, `${family.replace(/\s+/g, '')}-${weight}.ttf`);
    if (!existsSync(file)) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`font download failed (${res.status}): ${url}`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    }
    files.push(file);
  }
  return files;
}

const stale = rasterImages.filter(
  (img) => force || !existsSync(img.out) || readPngInfo(readFileSync(img.out)).text[SOURCE_KEY] !== sha256File(img.src),
);
if (!stale.length) {
  console.log('all rendered images are up to date (use --force to re-render)');
  process.exit(0);
}

const fonts = await fontFiles();
for (const img of stale) {
  let svg = readFileSync(img.src, 'utf8');
  // iOS masks the corners itself, so drop the rounding on the background rect.
  if (img.fullBleed) svg = svg.replace(/(<rect\b[^>]*?)\s+rx="[^"]*"/, '$1');
  const rendered = new Resvg(svg, {
    fitTo: { mode: 'width', value: img.width },
    font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Archivo' },
  }).render();
  if (rendered.width !== img.width || rendered.height !== img.height) {
    throw new Error(`${img.src} rendered at ${rendered.width}x${rendered.height}, expected ${img.width}x${img.height}`);
  }
  const png = rendered.asPng();
  writeFileSync(img.out, addPngText(png, SOURCE_KEY, sha256File(img.src)));
  console.log(`rendered ${img.src} -> ${img.out} (${img.width}x${img.height}, ${(png.length / 1024).toFixed(0)} KB)`);
}
