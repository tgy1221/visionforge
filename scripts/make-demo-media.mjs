// Writes placeholder media for demos/ads/ (only files that are missing).
// Real AI clips replace these file-for-file later; delete a file to regenerate it.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { MEDIA } from '../demos/ads/ads.js';
import { latheGlb } from './lib/glb.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'demos', 'ads');
const FFMPEG = process.env.FFMPEG || (existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg');
const COLOR = 'color=c=0x141416:s=720x1280:d=3:r=24';

// [radius, y] in metres: ~8 cm tall, flared rim, solid base, thin wall.
const CUP = [[0, 0], [0.026, 0], [0.028, 0.003], [0.036, 0.04], [0.045, 0.08], [0.043, 0.08], [0.035, 0.042], [0.026, 0.008], [0, 0.008]];

function ffmpeg(args) {
  const r = spawnSync(FFMPEG, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${args.join(' ')}`);
}

const written = [];
for (const rel of MEDIA) {
  const file = join(root, rel);
  if (existsSync(file)) continue;
  mkdirSync(dirname(file), { recursive: true });
  if (rel.endsWith('.mp4')) {
    const silent = !/mall|open-|preview/.test(rel);
    ffmpeg([
      '-f', 'lavfi', '-i', COLOR,
      ...(silent ? ['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-c:a', 'aac', '-b:a', '24k', '-shortest'] : []),
      '-c:v', 'libx264', '-crf', '35', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-t', '3', file,
    ]);
  } else if (rel.endsWith('.webp')) {
    ffmpeg(['-f', 'lavfi', '-i', COLOR, '-frames:v', '1', '-c:v', 'libwebp', file]);
  } else if (rel.endsWith('.vtt')) {
    writeFileSync(file, 'WEBVTT\n\n00:00.000 --> 00:03.000\nPlaceholder — real clip coming\n');
  } else if (rel.endsWith('.glb')) {
    writeFileSync(file, latheGlb({ profile: CUP, segments: 32, color: [0.95, 0.92, 0.86, 1] }));
  }
  written.push(rel);
}
console.log(written.length ? `wrote ${written.length} files:\n${written.join('\n')}` : 'nothing to write');
