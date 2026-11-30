// Lists text that a page had in git (default: main) but no longer has.
//   node scripts/copy-diff.mjs index.html [ref]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { missingText } from './lib/copy-diff.mjs';

const [path, ref = 'main'] = process.argv.slice(2);
if (!path) {
  console.error('usage: node scripts/copy-diff.mjs <page.html> [git ref, default main]');
  process.exit(2);
}
const before = execFileSync('git', ['show', `${ref}:${path}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const missing = missingText(before, readFileSync(path, 'utf8'));
if (!missing.length) console.log('copy-diff: no missing text');
for (const chunk of missing) console.log(chunk);
