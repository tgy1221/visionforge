// The demo page: two phones (iframes) run the same app in one room, so an order made on one shows on the other.
// On narrow screens one phone shows at a time, and a dot marks the hidden one when something new reaches it.
import { newsFor } from './news.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const narrow = matchMedia('(max-width: 899px)');
const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
let channel = null;
let last = null;

/** 8 random letters and digits: the app's BroadcastChannel name, so other open tabs never join in. */
const newRoom = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => ABC[b % ABC.length]).join('');

function heard(msg) {
  if (msg?.type !== 'state' || !msg.state || !Array.isArray(msg.state.orders)) return;
  const next = msg.state;
  if (last && next.v > last.v && narrow.matches) {
    const hidden = stage.dataset.view === 'customer' ? 'staff' : 'customer';
    if (newsFor(hidden, last, next)) $(`${hidden}-dot`).hidden = false;
  }
  if (!last || next.v >= last.v) last = next;
}

// replace(), not src: the iframes share the page's history, so Back must leave the page, not walk old phones.
// The address is resolved against the page; a relative one would resolve against the phone's current screen.
const open = (id, path) => $(id).contentWindow.location.replace(new URL(path, document.baseURI).href);

function start() {
  const room = newRoom();
  channel?.close();
  last = null;
  channel = new BroadcastChannel(`kopi-${room}`);
  channel.onmessage = (e) => heard(e.data);
  $('customer-dot').hidden = true;
  $('staff-dot').hidden = true;
  open('customer-frame', `expo/?side=customer&room=${room}`);
  open('staff-frame', `expo/?side=staff&room=${room}`);
}

for (const btn of document.querySelectorAll('#view-switch button')) {
  btn.addEventListener('click', () => {
    stage.dataset.view = btn.dataset.view;
    for (const b of document.querySelectorAll('#view-switch button')) b.setAttribute('aria-pressed', String(b === btn));
    $(`${btn.dataset.view}-dot`).hidden = true;
  });
}
$('restart').addEventListener('click', start);
start();
