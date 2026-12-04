// One hash over the Kopi Contoh app's source, so a test can tell when its committed web export is stale.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIRS = ['app', 'lib', 'components'];
const FILES = ['app.json', 'public/index.html'];

/** sha256 (hex) over the sorted relative paths and contents of the app's source files. */
export function sourceHash(appDir) {
  const files = [...FILES.filter((f) => existsSync(join(appDir, f)))];
  for (const d of DIRS) {
    if (!existsSync(join(appDir, d))) continue;
    for (const f of readdirSync(join(appDir, d), { recursive: true })) {
      const rel = `${d}/${String(f).split('\\').join('/')}`;
      if (statSync(join(appDir, rel)).isFile()) files.push(rel);
    }
  }
  const h = createHash('sha256');
  for (const rel of files.sort()) h.update(`${rel}\0`).update(readFileSync(join(appDir, rel))).update('\0');
  return h.digest('hex');
}
