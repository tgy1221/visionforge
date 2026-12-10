import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeReply } from '../../demos/chat.js';
import { fmtTime, openStatus, myNow } from '../../demos/open-now.js';

test('makeReply: first match wins, keys start words, =word is whole, functions work, empty gives prompt', () => {
  const r = makeReply(
    [
      { when: (q) => q.includes('kopi peng'), answer: () => 'x' },
      { keys: ['time'], answer: 'T' },
      { keys: ['=close'], answer: 'C' },
      { re: /^hello/, answer: (raw) => `got ${raw}` },
      { keys: ['time', 'hello'], answer: 'second' },
    ],
    { prompt: 'P', fallback: 'F' },
  );
  assert.equal(r('Kopi Peng?'), 'x');
  assert.equal(r('what time'), 'T');
  assert.equal(r('sometimes'), 'F');
  assert.equal(r('closest'), 'F');
  assert.equal(r('we close'), 'C');
  assert.equal(r('Hello there'), 'got hello there');
  assert.equal(r('   '), 'P');
  assert.equal(r('zzz'), 'F');
});

test('fmtTime', () => {
  assert.equal(fmtTime(450), '7.30am');
  assert.equal(fmtTime(1080), '6pm');
  assert.equal(fmtTime(720), '12pm');
});

const at = (y, m, d, h, mi = 0) => new Date(y, m - 1, d, h, mi);
const CAFE = [[480, 1200], [450, 1080], null, [450, 1080], [450, 1080], [450, 1080], [480, 1200]];
const CLINIC = [null, ...Array(6).fill([540, 1080])];

test('openStatus: café', () => {
  assert.deepEqual(openStatus(CAFE, at(2026, 12, 7, 10)), { open: true, text: 'Open now · closes 6pm' });
  assert.equal(openStatus(CAFE, at(2026, 12, 7, 6)).text, 'Closed now · opens today 7.30am');
  assert.equal(openStatus(CAFE, at(2026, 12, 7, 18, 30)).text, 'Closed now · opens Wed 7.30am');
  assert.equal(openStatus(CAFE, at(2026, 12, 8, 10)).text, 'Closed today · opens tomorrow 7.30am');
  assert.deepEqual(openStatus(CAFE, at(2026, 12, 12, 19, 59)), { open: true, text: 'Open now · closes 8pm' });
});

test('openStatus: clinic with holidays', () => {
  const h = ['2026-12-25'];
  assert.equal(openStatus(CLINIC, at(2026, 12, 24, 18), h).text, 'Closed now · opens Sat 9am');
  assert.equal(openStatus(CLINIC, at(2026, 12, 25, 10), h).text, 'Closed today · opens tomorrow 9am');
  assert.equal(openStatus(CLINIC, at(2026, 12, 13, 12), h).text, 'Closed today · opens tomorrow 9am');
});

test('myNow reads Malaysia time in local getters', () => {
  const d = myNow(Date.UTC(2026, 11, 9, 2, 0));
  assert.equal(d.getHours(), 10);
  assert.equal(d.getDate(), 9);
});
