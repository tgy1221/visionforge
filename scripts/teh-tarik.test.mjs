// Tests for the teh tarik pixel mini-game (demos/teh-tarik/): the rules module, and the page's demo rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { site } from '../site.config.mjs';

const rules = () => import('../demos/teh-tarik/rules.js');
const DT = 1 / 60;

// plays a round to the end with a simple controller: hold while pull < target
async function play(target, { rand = () => 0.99 } = {}) {
  const r = await rules();
  const s = r.newRound();
  r.press(s, true);
  for (let i = 0; i < 60 * 60 && s.phase !== 'done'; i++) {
    r.press(s, s.pull < target);
    r.step(s, DT, rand);
  }
  return s;
}

test('the pull rises while held and falls faster when let go, within 0..1', async () => {
  const { stepPull, RISE, FALL } = await rules();
  assert.equal(stepPull(0, true, 0.5), 0.5 * RISE);
  assert.equal(stepPull(0.9, false, 0.1), 0.9 - 0.1 * FALL);
  assert.equal(stepPull(0.95, true, 1), 1);
  assert.equal(stepPull(0.05, false, 1), 0);
  assert.ok(FALL > RISE);
});

test('foam comes from a high pull: best in the middle of the band, none when low or too high', async () => {
  const { foamQuality, BAND } = await rules();
  const mid = (BAND[0] + BAND[1]) / 2;
  assert.equal(foamQuality(mid), 1);
  assert.ok(foamQuality(BAND[0]) > 0.3 && foamQuality(BAND[0]) < 1);
  assert.equal(foamQuality(0.3), 0);
  assert.equal(foamQuality(1), 0);
});

test('nothing pours before the first press, or while the mug rests low', async () => {
  const r = await rules();
  const s = r.newRound();
  r.step(s, 1);
  assert.equal(s.tea, 1);
  r.press(s, true);
  assert.equal(s.phase, 'pour');
  r.press(s, false);
  r.step(s, 1);
  assert.equal(s.tea, 1, 'a pull under the flow threshold pours nothing');
});

test('a steady pull in the band makes good foam with no spill', async () => {
  const s = await play(0.7);
  assert.equal(s.phase, 'done');
  assert.equal(s.spill, 0);
  assert.ok(s.score >= 75, `score ${s.score}`);
  assert.equal(s.best, s.score);
});

test('pulling too high splashes, and splashes cost points', async () => {
  const steady = await play(0.7, { rand: () => 0 });
  const wild = await play(1.01, { rand: () => 0 });
  assert.ok(wild.spill > 0);
  assert.ok(wild.score < steady.score, `${wild.score} vs ${steady.score}`);
});

test('a low pull pours flat tea: no foam, score 0', async () => {
  const s = await play(0.3);
  assert.equal(s.phase, 'done');
  assert.equal(s.foam, 0);
  assert.equal(s.score, 0);
});

test('a press after the end starts a new round and keeps the best score', async () => {
  const r = await rules();
  const s = await play(0.7);
  const best = s.best;
  r.press(s, false);
  r.press(s, true);
  assert.equal(s.phase, 'pour');
  assert.equal(s.tea, 1);
  assert.equal(s.spill, 0);
  assert.equal(s.best, best);
});

test('the best score only goes up', async () => {
  const r = await rules();
  const s = r.newRound(90);
  s.phase = 'pour'; s.tea = 0.001; s.pull = 0.3; s.poured = 1; s.foam = 0;
  r.step(s, DT);
  assert.equal(s.phase, 'done');
  assert.equal(s.best, 90);
});

test('the status line tells the player what to do', async () => {
  const r = await rules();
  const s = r.newRound();
  assert.match(r.statusFor(s), /hold/i);
  s.phase = 'pour'; s.pull = 0.3;
  assert.match(r.statusFor(s), /higher/i);
  s.pull = 0.7;
  assert.match(r.statusFor(s), /foam/i);
  s.pull = 0.95;
  assert.match(r.statusFor(s), /splash/i);
  Object.assign(s, { phase: 'done', score: 82, spill: 2 });
  assert.match(r.statusFor(s), /82%/);
  assert.match(r.statusFor(s), /2 drops/);
});

test('the page carries the demo rules and the engine keeps its MIT licence', () => {
  const dir = 'demos/teh-tarik';
  const html = readFileSync(`${dir}/index.html`, 'utf8');
  assert.match(html, /<meta name="robots" content="noindex"/);
  assert.match(html, /a made-up business, not a real one/);
  assert.match(html, /href="\.\.\/\.\.\/"/);
  assert.match(html, /<script src="engine\.js"><\/script>\s*<script type="module" src="game\.js"><\/script>/);
  const licence = readFileSync(`${dir}/LICENSE-engine.txt`, 'utf8');
  assert.match(licence, /^MIT License/);
  assert.match(licence, /Copyright \(c\)/);
  assert.match(readFileSync(`${dir}/engine.js`, 'utf8').split('\n')[0], /LICENSE-engine\.txt/);
  assert.match(html, /href="LICENSE-engine\.txt"/, 'the page links the licence');
  assert.deepEqual(readdirSync(dir).filter((f) => /\.(mp3|ogg|wav|m4a)$/.test(f)), [], 'no music files: the original tracks are not licensed for reuse');
  assert.ok(site.unlisted.includes(`${dir}/index.html`));
  assert.deepEqual(site.labelled[`${dir}/index.html`], ['made-up business']);
  assert.ok(existsSync(`${dir}/rules.js`));
});

test('the stage fit lands the canvas on whole device pixels at every common pixel ratio', async () => {
  const { fitPixels } = await import('../demos/teh-tarik/fit.js');
  const bounds = { x0: 60, y0: 40, x1: 300, y1: 250 };
  for (const dpr of [1, 1.25, 1.5, 2, 2.625, 2.75, 3]) {
    for (const [w, h] of [[320, 480], [375, 739], [667, 343], [1280, 760], [333, 517]]) {
      const f = fitPixels({ w, h, dpr, bounds, W: 360, H: 280 });
      for (const [k, v] of Object.entries(f)) {
        assert.ok(Number.isFinite(v), `${k} at dpr ${dpr}, ${w}x${h}`);
        if (k !== 'scale') assert.ok(Math.abs(v * dpr - Math.round(v * dpr)) < 1e-6, `${k} = ${v} is not on a device pixel at dpr ${dpr}, ${w}x${h}`);
      }
      assert.ok(Math.abs(f.scale * dpr - Math.round(f.scale * dpr)) < 1e-9 && f.scale * dpr >= 1, 'whole device pixels per art pixel');
    }
  }
  const short = fitPixels({ w: 600, h: 90, dpr: 2, bounds, W: 360, H: 280 });
  assert.ok(short.scale > 0 && Number.isFinite(short.left), 'a very short stage still gets a positive scale');
});

test('the engine file names its copyright holder in its first line', () => {
  const dir = 'demos/teh-tarik';
  const holder = readFileSync(`${dir}/LICENSE-engine.txt`, 'utf8').split('\n').find((l) => l.startsWith('Copyright'));
  const first = readFileSync(`${dir}/engine.js`, 'utf8').split('\n')[0];
  assert.ok(first.includes(holder), 'engine.js line 1 carries the copyright line');
  assert.match(first, /MIT/);
  assert.match(first, /LICENSE-engine\.txt/);
});
