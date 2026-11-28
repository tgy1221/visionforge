// Minimal PNG helpers: read size + tEXt chunks, and insert a tEXt chunk.
// Used to stamp rendered images with the hash of their source SVG so the
// check step can tell when a PNG is stale.
import { crc32 } from 'node:zlib';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function readPngInfo(buf) {
  if (!buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG');
  const info = { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), text: {} };
  for (let off = 8; off < buf.length; ) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('latin1', off + 4, off + 8);
    if (type === 'tEXt') {
      const data = buf.subarray(off + 8, off + 8 + len);
      const nul = data.indexOf(0);
      info.text[data.toString('latin1', 0, nul)] = data.toString('latin1', nul + 1);
    }
    if (type === 'IEND') break;
    off += 12 + len;
  }
  return info;
}

export function addPngText(buf, key, value) {
  const data = Buffer.from(`${key}\0${value}`, 'latin1');
  const typeAndData = Buffer.concat([Buffer.from('tEXt', 'latin1'), data]);
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  typeAndData.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(typeAndData) >>> 0, 8 + data.length);
  const ihdrEnd = 8 + 12 + buf.readUInt32BE(8); // signature + IHDR chunk
  return Buffer.concat([buf.subarray(0, ihdrEnd), chunk, buf.subarray(ihdrEnd)]);
}

export const SOURCE_KEY = 'vf:source-sha256';
export const sha256File = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

// Raster images generated from SVG sources by `npm run render:images`.
// Social networks (LinkedIn, X, Facebook, Slack) ignore SVG og:image, and iOS
// ignores SVG apple-touch-icon, so these PNGs are what actually gets shown.
export const rasterImages = [
  { src: 'assets/og.svg', out: 'assets/og.png', width: 1200, height: 630 },
  // iOS masks the corners itself, so the touch icon is rendered full-bleed.
  { src: 'assets/favicon.svg', out: 'assets/apple-touch-icon.png', width: 180, height: 180, fullBleed: true },
];
