// Motion rules: transitions and animations belong inside
// @media (prefers-reduced-motion: no-preference) blocks only.

/** Split a stylesheet into the bodies of every no-preference media block and the rest. */
export function splitNoPreference(text) {
  const opener = /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{/g;
  let inside = '';
  let outside = '';
  let last = 0;
  for (let m; (m = opener.exec(text)); ) {
    let depth = 1;
    let i = opener.lastIndex;
    for (; i < text.length && depth; i++) depth += text[i] === '{' ? 1 : text[i] === '}' ? -1 : 0;
    outside += text.slice(last, m.index);
    inside += text.slice(opener.lastIndex, i - 1);
    last = opener.lastIndex = i;
  }
  return { noPref: inside, outside: outside + text.slice(last) };
}
