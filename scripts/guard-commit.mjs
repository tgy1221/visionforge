// Git hook entry point: blocks commits that would put a forbidden word (see
// scripts/lib/forbidden.mjs) into this public repo — in the staged changes,
// staged file names, or the commit message.
//   node scripts/guard-commit.mjs staged        (pre-commit)
//   node scripts/guard-commit.mjs msg <file>    (commit-msg)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { findForbidden, loadTerms } from './lib/forbidden.mjs';

const [mode, file] = process.argv.slice(2);
const terms = loadTerms();
if (!terms) {
  console.error('guard: no .forbidden-terms file — forbidden-word check skipped');
  process.exit(0);
}

let text;
if (mode === 'staged') {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const added = git('diff', '--cached', '-U0', '--no-color', '--no-ext-diff')
    .split('\n')
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
    .join('\n');
  text = `${git('diff', '--cached', '--name-only')}\n${added}`;
} else if (mode === 'msg') {
  text = readFileSync(file, 'utf8').replace(/^#.*$/gm, '');
} else {
  console.error('usage: guard-commit.mjs staged | msg <file>');
  process.exit(2);
}

const hits = findForbidden(text, terms, { markup: true });
if (hits.length) {
  console.error(`guard: commit blocked — ${mode === 'msg' ? 'commit message' : 'staged changes'} contain forbidden word(s): ${hits.join(', ')}`);
  console.error('guard: the repo is public; remove them (list: .forbidden-terms).');
  process.exit(1);
}
