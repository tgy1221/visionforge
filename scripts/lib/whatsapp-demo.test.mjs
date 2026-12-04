import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtTime, fmtDay, isoDay, openDays, slots, taken } from '../../demos/whatsapp/calendar.js';

// ---- Calendar ----
const CAFE_HOURS = [[480, 1200], [450, 1080], null, [450, 1080], [450, 1080], [450, 1080], [480, 1200]];
const WEEKDAYS_9_6 = [null, [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080]];
const H60 = { every: 60, lead: 60, lastGap: 60 };
const days = (list) => list.map(fmtDay);

test('fmtTime: minutes since midnight as a short clock time', () => {
  assert.equal(fmtTime(450), '7:30am');
  assert.equal(fmtTime(600), '10am');
  assert.equal(fmtTime(720), '12pm');
  assert.equal(fmtTime(765), '12:45pm');
  assert.equal(fmtTime(1080), '6pm');
});
test('fmtDay and isoDay use the local date', () => {
  assert.equal(fmtDay(new Date(2026, 11, 9)), 'Wed 9 Dec');
  assert.equal(isoDay(new Date(2026, 11, 9)), '2026-12-09');
  assert.equal(isoDay(new Date(2027, 0, 1, 23, 59)), '2027-01-01');
});
test('slots run from opening to an hour before closing', () => {
  const s = slots(CAFE_HOURS, new Date(2026, 11, 7), new Date(2026, 11, 6, 9, 0), H60);
  assert.equal(s.length, 10);
  assert.equal(s[0], 450);
  assert.equal(s.at(-1), 990);
});
test('slots on today start at now + lead', () => {
  const s = slots(CAFE_HOURS, new Date(2026, 11, 5), new Date(2026, 11, 5, 10, 10), H60);
  assert.equal(s[0], 720);
  assert.equal(s.at(-1), 1140);
});
test('a closed day has no slots', () => {
  assert.deepEqual(slots(CAFE_HOURS, new Date(2026, 11, 8), new Date(2026, 11, 1, 9, 0), H60), []);
});
test('openDays skips a day with no slot left and a closed day', () => {
  assert.deepEqual(days(openDays(CAFE_HOURS, [], new Date(2026, 11, 7, 17, 30), H60)), [
    'Wed 9 Dec', 'Thu 10 Dec', 'Fri 11 Dec', 'Sat 12 Dec', 'Sun 13 Dec',
  ]);
});
test('openDays skips Sundays and listed public holidays', () => {
  assert.deepEqual(days(openDays(WEEKDAYS_9_6, ['2026-12-25'], new Date(2026, 11, 24, 8, 0), H60)), [
    'Thu 24 Dec', 'Sat 26 Dec', 'Mon 28 Dec', 'Tue 29 Dec', 'Wed 30 Dec',
  ]);
});
test('openDays returns midnight dates and honours n', () => {
  const d = openDays(WEEKDAYS_9_6, [], new Date(2026, 11, 7, 8, 0), H60, 2);
  assert.equal(d.length, 2);
  assert.equal(d[0].getHours(), 0);
});
test('taken: a fixed rule from the date and the hour', () => {
  assert.equal(taken(new Date(2026, 11, 9), 600), false);
  assert.equal(taken(new Date(2026, 11, 9), 720), true);
});
