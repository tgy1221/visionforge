import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reply } from '../../demos/clinic/chat.js';

test('answers opening hours', () => assert.match(reply('what time do you open?'), /open/i));
test('answers booking', () => assert.match(reply('Can I book an appointment'), /book/i));
test('answers prices', () => assert.match(reply('How much is a scaling and polishing?'), /RM/));
test('unknown questions fall back to email, never invent facts', () => assert.match(reply('do you sell cars'), /email/i));
test('empty input gets a prompt, not an error', () => assert.match(reply('   '), /ask/i));
