// The small-business page: every enquiry is an email to Yuan, and the packages match home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { tierOnePackages } from './contact-rules.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const page = read('small-business.html');
const home = read('index.html');
const mailtos = (html) => parse(html).querySelectorAll('a[href^="mailto:"]').map((a) => a.getAttribute('href'));
const visibleText = (html) => parse(html).querySelector('body').text.replace(/\s+/g, ' ');

test('every mailto goes to Yuan with an Enquiry subject and the outline', () => {
  const links = mailtos(page);
  assert.ok(links.length >= 8, `only ${links.length} mailto links`);
  for (const href of links) {
    const u = new URL(href);
    assert.equal(u.pathname, 'tguanyuan@gmail.com');
    assert.match(u.searchParams.get('subject'), /^Enquiry: .+/);
    assert.match(u.searchParams.get('body'), /Business name:[\s\S]*What you need:[\s\S]*By when:[\s\S]*Rough budget:/);
  }
});

test('the address is written out for visitors without a mail app', () => {
  assert.match(visibleText(page), /tguanyuan@gmail\.com/);
});

test('each package card has its own enquiry subject', () => {
  for (const { name } of tierOnePackages(page)) {
    assert.ok(mailtos(page).some((h) => new URL(h).searchParams.get('subject') === `Enquiry: ${name}`), name);
  }
});

test('six packages, same as the home page', () => {
  assert.equal(tierOnePackages(page).length, 6);
  assert.deepEqual(tierOnePackages(page), tierOnePackages(home));
});
