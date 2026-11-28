// Tiny static server that mounts a folder at the site's base path
// (/visionforge/), the way GitHub Pages serves it, with the custom 404 page.
//   node scripts/serve.mjs [dir=_site] [port=4001]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import { basePath } from '../site.config.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json',
};

export function serve(dir, port) {
  const send = async (res, status, file) => {
    res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(await readFile(file));
  };
  return createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (!pathname.startsWith(basePath)) {
      res.writeHead(302, { location: basePath });
      return res.end();
    }
    const rel = normalize(decodeURIComponent(pathname.slice(basePath.length)));
    let file = join(dir, rel.startsWith('..') ? '__forbidden__' : rel);
    try {
      if ((await stat(file)).isDirectory()) {
        if (!pathname.endsWith('/')) {
          res.writeHead(301, { location: `${pathname}/` });
          return res.end();
        }
        file = join(file, 'index.html');
      }
      await send(res, 200, file);
    } catch {
      try {
        await send(res, 404, join(dir, '404.html'));
      } catch {
        res.writeHead(404).end('not found');
      }
    }
  }).listen(port, () => console.log(`serving ${dir}/ at http://localhost:${port}${basePath}`));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  serve(process.argv[2] ?? '_site', Number(process.argv[3] ?? 4001));
}
