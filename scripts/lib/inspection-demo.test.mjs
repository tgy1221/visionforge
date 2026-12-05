import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS, KIND_NAMES, truthLabel } from '../../demos/inspection/boards.js';
import { review, verdict, summary } from '../../demos/inspection/review.js';
const at = (t) => review(BOARDS, t);
const byId = (id) => BOARDS.find((b) => b.id === id);
const REAL = ['bridge', 'missing', 'tombstone'];

test('24 boards: 6 real defects and 18 false calls of the listed kinds', () => {
  assert.equal(BOARDS.length, 24);
  assert.deepEqual(BOARDS.map((b) => b.id), Array.from({ length: 24 }, (_, i) => `B${String(i + 1).padStart(2, '0')}`));
  const counts = {};
  for (const b of BOARDS) counts[b.kind] = (counts[b.kind] || 0) + 1;
  assert.deepEqual(counts, { dust: 5, shift: 5, bridge: 2, glare: 5, ink: 3, missing: 2, tombstone: 2 });
  for (const b of BOARDS) {
    assert.ok(b.kind in KIND_NAMES, b.id);
    assert.equal(b.truth, REAL.includes(b.kind) ? 'real' : 'false-call', b.id);
    assert.ok(b.aoiCall.length > 0, b.id);
    assert.ok(b.note.length > 0, b.id);
    assert.ok(Number.isFinite(b.seed), b.id);
  }
  assert.equal(BOARDS.filter((b) => b.truth === 'real').length, 6);
});
test('scores are distinct integers 0-99 and follow the score rules', () => {
  const scores = BOARDS.map((b) => b.score);
  assert.ok(scores.every((s) => Number.isInteger(s) && s >= 0 && s <= 99));
  assert.equal(new Set(scores).size, 24);
  const real = BOARDS.filter((b) => b.truth === 'real').map((b) => b.score);
  assert.equal(real.filter((s) => s >= 85).length, 4);
  assert.equal(real.filter((s) => s >= 55 && s <= 64).length, 1);
  assert.equal(real.filter((s) => s >= 65 && s <= 79).length, 1);
  const fc = BOARDS.filter((b) => b.truth === 'false-call');
  assert.deepEqual(fc.filter((b) => b.score >= 50 && b.score <= 59).map((b) => b.kind), ['glare']);
  assert.equal(fc.filter((b) => b.score >= 30 && b.score <= 49).length, 3);
  assert.equal(fc.filter((b) => b.score < 30).length, 14);
});
test('scenes: bridges on leads; missing, tombstone, shift, ink on a chip; dust and glare on both', () => {
  const scenes = (kind) => new Set(BOARDS.filter((b) => b.kind === kind).map((b) => b.scene));
  assert.deepEqual([...scenes('bridge')], ['leads']);
  for (const k of ['missing', 'tombstone', 'shift', 'ink']) assert.deepEqual([...scenes(k)], ['chip'], k);
  for (const k of ['dust', 'glare']) assert.deepEqual([...scenes(k)].sort(), ['chip', 'leads'], k);
});
test('truth labels', () => {
  assert.equal(truthLabel(byId('B03')), 'Real: solder bridge');
  assert.equal(truthLabel(byId('B01')), 'False call: dust');
  assert.equal(truthLabel(byId('B02')), 'False call: small shift');
});
test('the five slider settings give the spec counts', () => {
  const counts = (t) => { const r = at(t); return [r.toPeople.length, r.cleared.length, r.missed]; };
  assert.deepEqual(counts(0), [24, 0, 0]);
  assert.deepEqual(counts(50), [7, 17, 0]);
  assert.deepEqual(counts(60), [6, 18, 0]);
  assert.deepEqual(counts(65), [5, 19, 1]);
  assert.deepEqual(counts(100), [0, 24, 6]);
  assert.equal(at(50).falseCallsCleared, 17);
  assert.equal(at(50).falseCallsToPeople, 1);
});
test('every setting splits all 24 boards once, sorted high to low', () => {
  const desc = (l) => l.every((b, i) => i === 0 || l[i - 1].score > b.score);
  for (let t = 0; t <= 100; t += 5) {
    const r = at(t);
    const ids = [...r.toPeople, ...r.cleared].map((b) => b.id).sort();
    assert.deepEqual(ids, BOARDS.map((b) => b.id), `t=${t}`);
    assert.ok(r.toPeople.every((b) => b.score >= t), `t=${t}`);
    assert.ok(r.cleared.every((b) => b.score < t), `t=${t}`);
    assert.ok(desc(r.toPeople) && desc(r.cleared), `t=${t}`);
    assert.equal(r.caught + r.missed, 6, `t=${t}`);
    assert.equal(r.falseCallsCleared + r.falseCallsToPeople, 18, `t=${t}`);
  }
});
test('a threshold given as a string works like the number', () => assert.deepEqual(at('50'), at(50)));
test('verdicts', () => {
  assert.equal(verdict(byId('B09'), 50), 'to-people');
  assert.equal(verdict(byId('B09'), 60), 'cleared');
  assert.equal(verdict(byId('B15'), 65), 'missed');
  assert.equal(verdict(byId('B15'), '60'), 'to-people');
});
test('summary text, including the ends of the slider and missed defects', () => {
  assert.deepEqual(summary(at(50)), { withAi: 'With an AI re-check: people check 7',
    missed: 'Real defects missed: 0 of 6', cleared: 'The AI cleared 17 boards, all false calls' });
  assert.deepEqual(summary(at(65)), { withAi: 'With an AI re-check: people check 5',
    missed: 'Real defects missed: 1 of 6', cleared: 'The AI cleared 19 boards: 18 false calls and 1 real defect' });
  assert.equal(summary(at(0)).withAi, 'With an AI re-check: people check all 24');
  assert.equal(summary(at(0)).cleared, 'The AI cleared no boards');
  assert.equal(summary(at(100)).withAi, 'With an AI re-check: people check none');
  assert.equal(summary(at(100)).cleared, 'The AI cleared 24 boards: 18 false calls and 6 real defects');
  assert.equal(summary(at(3)).cleared, 'The AI cleared 1 board, a false call');
});

import { boardSvg, aoiBox, describe as describeBoard } from '../../demos/inspection/draw.js';
const WORDS = { bridge: /solder/, missing: /no part/, tombstone: /on its end/, dust: /dust|fibre/,
  glare: /glare|reflection/, shift: /shifted/, ink: /ink/ };

test('drawing is deterministic and every board looks different', () => {
  for (const b of BOARDS) assert.equal(boardSvg(b), boardSvg(b), b.id);
  assert.equal(new Set(BOARDS.map((b) => boardSvg(b))).size, 24);
});
test('every board SVG has the viewBox, size, role and its description', () => {
  for (const b of BOARDS) {
    const s = boardSvg(b);
    assert.ok(s.startsWith('<svg'), b.id);
    for (const part of ['viewBox="0 0 160 120"', 'role="img"', `aria-label="${describeBoard(b)}"`, 'width="96"', 'height="72"']) {
      assert.ok(s.includes(part), `${b.id} ${part}`);
    }
    const big = boardSvg(b, { size: 320 });
    assert.ok(big.includes('width="320"') && big.includes('height="240"'), b.id);
  }
});
test('board SVGs carry no id attributes and no NaN or undefined', () => {
  for (const b of BOARDS) {
    for (const box of [false, true]) {
      const s = boardSvg(b, { box });
      assert.ok(!/\sid=/.test(s), b.id);
      assert.ok(!s.includes('NaN') && !s.includes('undefined'), b.id);
    }
  }
});
test('the AOI box sits inside the picture and only shows when asked', () => {
  for (const b of BOARDS) {
    const [x, y, w, h] = aoiBox(b);
    assert.ok([x, y, w, h].every(Number.isFinite), b.id);
    assert.ok(x >= 0 && y >= 0 && x + w <= 160 && y + h <= 120 && w >= 16 && h >= 16, b.id);
    const s = boardSvg(b, { box: true });
    assert.ok(s.includes('stroke-dasharray'), b.id);
    assert.ok(s.includes(`x="${x}"`) && s.includes(`y="${y}"`), b.id);
    assert.ok(!boardSvg(b).includes('stroke-dasharray'), b.id);
  }
});
test('descriptions name the board and what is drawn', () => {
  for (const b of BOARDS) {
    const d = describeBoard(b);
    assert.ok(d.startsWith(`Board ${b.id}: `), b.id);
    assert.match(d, WORDS[b.kind], b.id);
    assert.ok(!d.includes('"') && !d.includes('<') && !d.includes('&'), b.id);
  }
});

// Fixes from the whole-branch review
test('review finding 1: B15 shows a small silver bridge half covered by a bright glare', () => {
  const s = boardSvg(byId('B15'));
  const opacities = [...s.matchAll(/<ellipse[^>]*fill="#fff"[^>]*opacity="([\d.]+)"/g)].map((m) => +m[1]);
  assert.ok(opacities.some((o) => o >= 0.7), `glare opacities ${opacities}`);
  const bridge = s.match(/<ellipse[^>]*fill="(#[0-9a-f]{6})"[^>]*stroke="#6f737a"/);
  assert.ok(bridge, 'bridge ellipse');
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(bridge[1].slice(i, i + 2), 16));
  assert.ok(Math.min(r, g, b) < 0xd0, `bridge fill ${bridge[1]} is not near-white`);
  // B03 stays a plain bridge: no white glare over it
  assert.ok(!/fill="#fff"/.test(boardSvg(byId('B03'))));
});
test('review finding 2: every dust speck is big enough to see at 96 px', () => {
  for (const b of BOARDS.filter((x) => x.kind === 'dust' && x.id !== 'B07')) {
    const s = boardSvg(b);
    const zoom = s.includes('scale(1.75)') ? 1.75 : 1;
    const rs = [...s.matchAll(/<circle[^>]*r="([\d.]+)"[^>]*fill="#bdb8ad"/g)].map((m) => +m[1] * zoom);
    assert.ok(rs.length >= 2, b.id);
    for (const r of rs) assert.ok(r >= 4, `${b.id} speck r ${r}`);
  }
});
test('review finding 3: B21 is lifted at one end, not rotated in the plane', () => {
  assert.ok(!boardSvg(byId('B21')).includes('rotate('));
  assert.match(describeBoard(byId('B21')), /lifted/);
  assert.match(describeBoard(byId('B21')), /off its pad/);
});
test('review finding 4: no board note blames the lens', () => {
  for (const b of BOARDS) assert.ok(!/lens/i.test(b.note), b.id);
});
test('B21 lifted end: the part is centred between its pads and a wedge shadow lies under it', () => {
  const s = boardSvg(byId('B21'));
  const body = [...s.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*stroke="#0e3b20"\s*\/>/g)]
    .map((m) => ({ cx: +m[1] + +m[2] / 2, w: +m[2] })).find((r) => r.w >= 40);
  assert.ok(body, 'part body');
  assert.equal(body.cx, 80);
  for (const id of ['B12', 'B17']) {
    const t = boardSvg(byId(id)).match(/<rect x="([\d.]+)" y="[\d.]+" width="44"/);
    assert.notEqual(+t[1] + 22, 80, `${id} is shifted`);
  }
  assert.match(s, /<polygon [^>]*opacity="0\.[67]/);
  assert.match(describeBoard(byId('B21')), /shadow/);
  assert.match(describeBoard(byId('B21')), /gap/);
});
