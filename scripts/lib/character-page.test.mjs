// The Abang Tapi 3D character page (demos/character/): demo labels, one control per move and outfit, a poster when 3D
// can't run, pinned three.js, a link to the package without a price, and small own JS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { site } from '../../site.config.mjs';
import { MOVES, OUTFITS } from '../../demos/character/character.js';

const dir = 'demos/character';
const html = readFileSync(`${dir}/index.html`, 'utf8');
const root = parse(html);
const css = root.querySelector('style').text;
const text = root.querySelector('body').text.replace(/\s+/g, ' ');

test('is a labelled, unindexed demo', () => {
  assert.match(root.querySelector('.demo-banner').text, /a made-up business, not a real one/);
  assert.equal(root.querySelector('meta[name="robots"]').getAttribute('content'), 'noindex');
  assert.ok(site.unlisted.includes(`${dir}/index.html`));
  assert.deepEqual(site.labelled[`${dir}/index.html`], ['made-up business', 'no AI image tool']);
  assert.match(text, /no AI image tool/);
});

test('has one button per move and one radio per outfit, the first outfit checked', () => {
  const moves = root.querySelectorAll('button[data-move]');
  assert.deepEqual(moves.map((b) => b.getAttribute('data-move')), MOVES.map((m) => m.id));
  for (const b of moves) {
    assert.equal(b.getAttribute('aria-pressed'), 'false', 'a move button says whether its move is playing');
    assert.equal(b.getAttribute('type'), 'button');
  }
  const radios = root.querySelectorAll('input[name="outfit"]');
  assert.deepEqual(radios.map((r) => r.getAttribute('value')), OUTFITS.map((o) => o.id));
  assert.ok(radios[0].hasAttribute('checked'));
  assert.equal(radios.filter((r) => r.hasAttribute('checked')).length, 1);
});

test('the controls start disabled, with a reason, until the 3D view has drawn', () => {
  const controls = root.querySelector('fieldset#controls');
  assert.ok(controls?.hasAttribute('disabled'), 'one fieldset holds every control and starts disabled');
  for (const sel of ['button[data-move]', 'input[name="outfit"]', '#sticker']) {
    for (const el of root.querySelectorAll(sel)) assert.ok(controls.querySelectorAll(sel).includes(el), `${sel} sits inside #controls`);
  }
  assert.ok(root.querySelector('#controls-note'), 'a note says why the controls are off');
});

test('has a sticker button and a poster fallback', () => {
  const sticker = root.querySelector('button#sticker');
  assert.ok(sticker);
  assert.equal(sticker.getAttribute('type'), 'button');
  assert.ok(root.querySelector('#sticker-note[aria-live="polite"]'), 'saving the sticker is announced');
  const poster = root.querySelector('img#poster');
  assert.equal(poster.getAttribute('src'), 'poster.webp');
  assert.ok(poster.getAttribute('alt').length > 20);
  assert.equal(poster.getAttribute('width'), '640');
  assert.equal(poster.getAttribute('height'), '400');
  const canvas = root.querySelector('canvas');
  assert.equal(canvas.getAttribute('role'), 'img');
  assert.ok(canvas.getAttribute('aria-label').length > 20);
  assert.ok(root.querySelector('#view-note[role="status"]'));
  assert.match(html, /<noscript>/);
});

test('pins three.js 0.184.0 with SRI, in the import map and in a modulepreload for every module', () => {
  const map = JSON.parse(root.querySelector('script[type="importmap"]').text);
  for (const url of Object.values(map.imports)) assert.match(url, /^https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.184\.0\//);
  const cdn = Object.keys(map.integrity);
  for (const p of ['build/three.module.min.js', 'build/three.core.min.js', 'examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/utils/BufferGeometryUtils.js',
    'examples/jsm/utils/SkeletonUtils.js', 'examples/jsm/controls/OrbitControls.js', 'examples/jsm/environments/RoomEnvironment.js']) {
    assert.ok(cdn.includes(`https://cdn.jsdelivr.net/npm/three@0.184.0/${p}`), p);
  }
  for (const url of cdn) {
    assert.match(map.integrity[url], /^sha384-[A-Za-z0-9+/]{64}$/, url);
    const link = root.querySelectorAll('link[rel="modulepreload"]').find((l) => l.getAttribute('href') === url);
    assert.ok(link, `modulepreload for ${url}`);
    assert.equal(link.getAttribute('integrity'), map.integrity[url]);
    assert.equal(link.getAttribute('crossorigin'), 'anonymous');
  }
});

test('links to the package, not a price', () => {
  assert.ok(root.querySelector('a[href="../../ai-ads.html#packages"]'));
  assert.doesNotMatch(text, /RM\s?\d/);
  assert.match(html, /href="\.\.\/\.\.\/"/, 'a way back to the site');
});

test('buttons are big enough to tap', () => {
  const chip = css.match(/\.chip\s*\{([^}]*)\}/)?.[1] ?? '';
  const px = Number(chip.match(/min-height:\s*(\d+)px/)?.[1]);
  assert.ok(px >= 44, `.chip min-height ${px}`);
  for (const b of root.querySelectorAll('button[data-move], #sticker')) assert.match(b.getAttribute('class') ?? '', /\bchip\b|\bbtn\b/);
  for (const l of root.querySelectorAll('input[name="outfit"]')) assert.match(l.parentNode.getAttribute('class') ?? '', /\bchip\b/);
});

test('no contact but example.com', () => {
  for (const a of root.querySelectorAll('a[href^="mailto:"]')) assert.match(a.getAttribute('href'), /^mailto:hello@example\.com/);
});

test('own JS stays small, sets text only, and loads three.js only through view3d.js (and its look.js)', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
  const total = files.reduce((s, f) => s + statSync(`${dir}/${f}`).size, 0);
  assert.ok(total < 150 * 1024, `${total} bytes`);
  for (const f of files) {
    const src = readFileSync(`${dir}/${f}`, 'utf8');
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, f);
    // look.js is part of the 3D view: only view3d.js imports it
    if (f !== 'view3d.js' && f !== 'look.js') assert.doesNotMatch(src, /from ['"]three/, `${f} must work without three.js`);
    if (f !== 'view3d.js') assert.doesNotMatch(src, /from ['"]\.\/look\.js/, `${f} must not load the 3D look`);
  }
  const main = readFileSync(`${dir}/main.js`, 'utf8');
  assert.doesNotMatch(main, /^import[^\n]*from ['"]\.\/view3d\.js/m);
  assert.match(main, /import\(['"]\.\/view3d\.js['"]\)/, 'the 3D view loads with a dynamic import');
});

// every @media block whose query matches `re`, as { query, body }
const mediaBlocks = (re) => {
  const out = [];
  for (const m of css.matchAll(/@media([^{]+)\{/g)) {
    if (!re.test(m[1])) continue;
    let depth = 1, i = m.index + m[0].length;
    for (; depth && i < css.length; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
    out.push({ query: m[1], body: css.slice(m.index + m[0].length, i - 1) });
  }
  return out;
};

test('a phone on its side gets two columns, so he stays in view beside the moves', () => {
  const short = mediaBlocks(/max-height:\s*500px/).filter((b) => /min-width:\s*(\d+)px/.test(b.query));
  assert.ok(short.length, 'a rule for short, wide screens');
  const { query, body } = short[0];
  assert.ok(Number(query.match(/min-width:\s*(\d+)px/)[1]) <= 568, `starts by 568 px wide (a small phone on its side): ${query}`);
  assert.match(body, /\.layout\s*\{[^}]*grid-template-columns:\s*minmax\([^)]*\)\s+minmax\([^)]*\)/, 'two columns');
  const view = body.match(/#view\s*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(view, /position:\s*sticky/);
  assert.match(view, /height:\s*100dvh/, 'the view fills the screen height');
});

test('screen readers hear the poster, not the 3D view, until 3D is running', () => {
  assert.equal(root.querySelector('canvas#tapir-3d').getAttribute('aria-hidden'), 'true');
  const main = readFileSync(`${dir}/main.js`, 'utf8');
  assert.match(main, /removeAttribute\(['"]aria-hidden['"]\)/, 'main.js shows the canvas to screen readers once it draws');
});

test('the sticker also shows on the page, for browsers that ignore downloads', () => {
  const img = root.querySelector('img#sticker-preview');
  assert.ok(img, 'a picture of the sticker');
  assert.ok(img.hasAttribute('hidden'), 'hidden until a sticker is made');
  assert.ok(img.getAttribute('alt').length > 20);
  const ui = readFileSync(`${dir}/ui.js`, 'utf8');
  assert.doesNotMatch(ui, /Saved as/, 'never claims the file was saved: in-app browsers can drop the download');
});

test('a 3D model that never arrives gets its own note', () => {
  const script = root.querySelectorAll('script').find((s) => /__tapirNote/.test(s.text)).text;
  assert.match(script, /load:\s*["'][^"']*model[^"']*["']/);
  assert.match(readFileSync(`${dir}/view3d.js`, 'utf8'), /onError\([^)]*'load'\)/);
});

test('every own module is preloaded', () => {
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    assert.ok(root.querySelector(`link[rel="modulepreload"][href="${f}"]`), `no modulepreload for ${f}`);
  }
});

test('a shader a phone cannot compile falls back to plain materials', () => {
  const view = readFileSync(`${dir}/view3d.js`, 'utf8');
  assert.match(view, /renderer\.debug\.onShaderError\s*=/);
  assert.match(view, /onShaderError[\s\S]{0,200}\.plain\(\)/);
  // three.js prints nothing once the page handles the error, so the page logs the driver's own messages
  assert.match(view, /onShaderError\s*=\s*\(gl, program, vs, fs\)\s*=>[\s\S]{0,200}shaderReport\(gl, program, vs, fs\)/);
});

test('a sticker never catches him mid-blink', () => {
  const view = readFileSync(`${dir}/view3d.js`, 'utf8');
  const sticker = view.slice(view.indexOf('sticker() {'), view.indexOf('advance(dt)'));
  assert.match(sticker, /lids\.scale\.y\s*=\s*1;[\s\S]{0,300}renderer\.render\(scene, cam\)/, 'eyes open before the sticker is drawn');
  assert.match(sticker, /finally\s*\{[\s\S]*blink\(\)/, 'and back to where the blink was after');
});

test('the festive parts are built in the background, so the first outfit switch does not stall', () => {
  const view = readFileSync(`${dir}/view3d.js`, 'utf8');
  assert.match(view, /renderer\.compileAsync\(scene, camera\)/, 'every shader, hidden parts too');
  assert.match(view, /renderer\.initTexture\(/, 'and every texture sent to the GPU');
});

test('the fur and cloth patterns are drawn while the model downloads, not after it arrives', () => {
  const view = readFileSync(`${dir}/view3d.js`, 'utf8'), look = readFileSync(`${dir}/look.js`, 'utf8');
  assert.match(view, /Promise\.all\(\[[^\]]*loadAsync[^\]]*drawTiles\(/, 'the drawing starts with the download');
  assert.doesNotMatch(look, /(fur|weave|braid|velvet|peel|badge)Tile\(/, 'dressing him up only wraps tiles already drawn');
});

test('a Close up button, off at first, among the controls', () => {
  const b = root.querySelector('#controls button#closeup');
  assert.ok(b, 'no #closeup button inside #controls');
  assert.equal(b.getAttribute('type'), 'button');
  assert.equal(b.getAttribute('aria-pressed'), 'false');
  assert.equal(b.text.trim(), 'Close up');
});

test('the honest note says what is drawn by code and what is keyframed', () => {
  assert.match(text, /fur and cloth are drawn by the page in code/);
  assert.doesNotMatch(text, /eyes are drawn/, 'the eyes are cartoon eyes from the model again');
  assert.match(text, /moves are written as keyframes in that script/);
  assert.doesNotMatch(text, /by hand/, "the dance is generated by the script, so nothing says it was keyed by hand");
  assert.match(text, /no AI image tool/);
});
