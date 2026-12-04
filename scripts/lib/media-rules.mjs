// Rules for <video> elements and media file sizes (keeps pages light on mobile data).
import { parse } from 'node-html-parser';

export const MEDIA_BUDGET = {
  perFile: { '.mp4': 4 * 2 ** 20, '.webp': 150 * 2 ** 10, '.glb': 3 * 2 ** 20, '.bin': 2 * 2 ** 20 },
  folders: { 'demos/ads/': 40 * 2 ** 20 },
};

const mb = (n) => `${(n / 2 ** 20).toFixed(2)} MB`;

/** One message per broken <video>. */
export function videoProblems(html) {
  const out = [];
  for (const v of parse(html).querySelectorAll('video')) {
    const name = v.getAttribute('src') ?? v.querySelector('source')?.getAttribute('src') ?? '(no src)';
    const bad = [];
    if (!v.hasAttribute('playsinline')) bad.push('missing playsinline');
    if (!['none', 'metadata'].includes(v.getAttribute('preload'))) bad.push('preload must be "none" or "metadata"');
    const muted = v.hasAttribute('muted');
    if (v.hasAttribute('autoplay') && !muted) bad.push('autoplay without muted');
    if (!muted && !v.querySelector('track[kind="captions"]')) bad.push('no captions track');
    if (bad.length) out.push(`<video ${name}>: ${bad.join('; ')}`);
  }
  return out;
}

/** Messages for files over their per-type limit and folders over their total. Paths are _site-relative. */
export function overBudget(files) {
  const out = [];
  for (const { path, size } of files) {
    const limit = MEDIA_BUDGET.perFile[path.slice(path.lastIndexOf('.')).toLowerCase()];
    if (limit !== undefined && size > limit) out.push(`${path} is ${mb(size)}, over its ${mb(limit)} limit`);
  }
  for (const [folder, limit] of Object.entries(MEDIA_BUDGET.folders)) {
    const total = files.filter((f) => f.path.startsWith(folder)).reduce((s, f) => s + f.size, 0);
    if (total > limit) out.push(`${folder} totals ${mb(total)}, over its ${mb(limit)} limit`);
  }
  return out;
}
