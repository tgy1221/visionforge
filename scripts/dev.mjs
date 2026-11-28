// Local development: recompiles Tailwind on every save (to assets/tailwind.css,
// git-ignored) and serves the repo at http://localhost:4000/visionforge/.
// Edit the HTML and refresh. For a production-identical preview: npm run preview.
import { spawn } from 'node:child_process';
import { serve } from './serve.mjs';

const tailwind = spawn(
  'node_modules/.bin/tailwindcss',
  ['-c', 'tailwind.config.js', '-i', 'src/tailwind.css', '-o', 'assets/tailwind.css', '--watch'],
  { stdio: ['pipe', 'inherit', 'inherit'] }, // keep stdin open or tailwind --watch exits
);
tailwind.on('exit', (code) => {
  console.error(`tailwind exited (${code})`);
  process.exit(code ?? 1);
});
process.on('SIGINT', () => {
  tailwind.kill();
  process.exit(0);
});
serve('.', 4000);
