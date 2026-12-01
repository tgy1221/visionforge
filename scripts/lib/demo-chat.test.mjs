import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reply } from '../../demos/clinic/chat.js';

test('answers opening hours', () => assert.match(reply('what time do you open?'), /open/i));
test('answers booking', () => assert.match(reply('Can I book an appointment'), /book/i));
test('answers prices', () => assert.match(reply('How much is a scaling and polishing?'), /RM/));
test('unknown questions fall back to email, never invent facts', () => assert.match(reply('do you sell cars'), /email/i));
test('empty input gets a prompt, not an error', () => assert.match(reply('   '), /ask/i));

// ---- review fixes: answer the right question, invent nothing ----
test('pain wins over opening hours', () => assert.match(reply('I have a toothache, are you open now?'), /pain/i));
test('"sometimes" is not "time"; bleeding gums are a pain/urgent case', () => assert.match(reply('sometimes my gums bleed'), /pain|same day/i));
test('children are covered by the services answer', () => assert.match(reply('Do you treat children?'), /children/i));
test('no facts the page does not state', () => {
  assert.doesNotMatch(reply('what services do you have'), /brace/i);
  assert.doesNotMatch(reply('where are you'), /parking/i);
});
