// Renders SVG sources to PNG with headless Chrome so text uses the real web
// fonts (Manrope / Inter). Run after editing assets/og.svg or assets/favicon.svg:
//   npm run render:images
// Needs Google Chrome installed locally (uses playwright-core's `chrome` channel).
// The PNGs are committed; CI only verifies they match their SVG sources.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { rasterImages, addPngText, SOURCE_KEY, sha256File } from './lib/png.mjs';

const FONTS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Manrope:wght@500;600;700;800&family=JetBrains+Mono:wght@400;500&display=block';
const REQUIRED_FONTS = ['800 20px Manrope', '700 20px Manrope', '400 20px Inter', '500 20px Inter', '400 20px "JetBrains Mono"'];

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const img of rasterImages) {
    const svg = readFileSync(img.src, 'utf8').replace(/<\?xml[^>]*\?>\s*/, '');
    const page = await browser.newPage({ viewport: { width: img.width, height: img.height }, deviceScaleFactor: 1 });
    // Fetch fonts through Node rather than Chrome's network stack, which some
    // sandboxes block.
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, async (route) => {
      const res = await fetch(route.request().url(), { headers: { 'user-agent': route.request().headers()['user-agent'] } });
      const headers = Object.fromEntries([...res.headers].filter(([k]) => !['content-encoding', 'content-length'].includes(k)));
      await route.fulfill({ status: res.status, headers, body: Buffer.from(await res.arrayBuffer()) });
    });
    await page.setContent(
      `<!doctype html><html><head><link rel="stylesheet" href="${FONTS}">
       <style>html,body{margin:0;background:transparent}svg{display:block;width:${img.width}px;height:${img.height}px}</style>
       </head><body>${svg}</body></html>`,
      { waitUntil: 'networkidle' },
    );
    if (img.fullBleed) await page.evaluate(() => document.querySelector('svg > rect')?.setAttribute('rx', '0'));
    await page.evaluate(async (fonts) => {
      await Promise.all(fonts.map((f) => document.fonts.load(f)));
      await document.fonts.ready;
    }, REQUIRED_FONTS);
    const missing = await page.evaluate((fonts) => fonts.filter((f) => !document.fonts.check(f)), REQUIRED_FONTS);
    const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').length);
    if (loaded === 0 || missing.length) {
      throw new Error(`web fonts did not load (${missing.join(', ') || 'none loaded'}) — refusing to render ${img.out} with fallback fonts`);
    }
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: img.width, height: img.height }, omitBackground: !img.fullBleed });
    writeFileSync(img.out, addPngText(png, SOURCE_KEY, sha256File(img.src)));
    console.log(`rendered ${img.src} -> ${img.out} (${img.width}x${img.height}, ${(png.length / 1024).toFixed(0)} KB)`);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.close();
  }
} finally {
  await browser.close();
}
