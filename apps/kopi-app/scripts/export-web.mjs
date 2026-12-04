// Build the web version and copy it to the site: demos/app/expo/ (run `npm run export:web` here after any change).
import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceHash } from '../../../scripts/lib/app-source-hash.mjs';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(app, 'dist');
const target = join(app, '../../demos/app/expo');

rmSync(dist, { recursive: true, force: true });
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'dist'], { cwd: app, stdio: 'inherit' });

// The site publishes no .json or source maps.
for (const f of readdirSync(dist, { recursive: true })) {
  if (/\.(json|map)$/.test(String(f))) rmSync(join(dist, String(f)));
}
const index = join(dist, 'index.html');
const html = readFileSync(index, 'utf8');
if (!html.includes('</head>')) throw new Error('index.html has no </head>');
writeFileSync(index, html.replace('</head>', `<meta name="source-hash" content="${sourceHash(app)}" /></head>`));

rmSync(target, { recursive: true, force: true });
cpSync(dist, target, { recursive: true });
rmSync(dist, { recursive: true, force: true });
console.log(`Exported to ${target}`);
