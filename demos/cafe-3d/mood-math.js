// Blending between two mood presets (no three.js import, unit-tested).

const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const lerp = (a, b, t) => (1 - t) * a + t * b; // exact at t = 0 and t = 1

// Mix two '#rrggbb' colours; t = 0 gives a, t = 1 gives b.
export function mixHex(a, b, t) {
  const ch = (h, i) => parseInt(h.slice(i, i + 2), 16);
  let out = '#';
  for (const i of [1, 3, 5]) out += Math.round(lerp(ch(a, i), ch(b, i), t)).toString(16).padStart(2, '0');
  return t === 0 ? a : t === 1 ? b : out;
}

// Blend two presets: numbers and number arrays lerp, colours mix, nested objects blend key by key.
// Booleans, other strings and the `props` object switch over at t ≥ 0.5.
export function lerpMood(a, b, t) {
  const out = {};
  for (const key of Object.keys(a)) {
    const x = a[key];
    const y = b[key];
    if (key === 'props') out[key] = t >= 0.5 ? { ...y } : { ...x };
    else if (typeof x === 'number') out[key] = lerp(x, y, t);
    else if (isHex(x)) out[key] = mixHex(x, y, t);
    else if (Array.isArray(x)) out[key] = x.map((v, i) => lerp(v, y[i], t));
    else if (x && typeof x === 'object') out[key] = lerpMood(x, y, t);
    else out[key] = t >= 0.5 ? y : x;
  }
  return out;
}
