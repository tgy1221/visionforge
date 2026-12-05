// The demo page: two phones (iframes) run the same app in one room, so an order made on one shows on the other.
// On narrow screens one phone shows at a time, and a dot marks the hidden one when something new reaches it.
(() => {
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const narrow = matchMedia('(max-width: 899px)');
  const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let channel = null;
  let last = null;

  /** 8 random letters and digits: the app's BroadcastChannel name, so other open tabs never join in. */
  const newRoom = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => ABC[b % ABC.length]).join('');

  const mine = (s) => JSON.stringify(s.orders.filter((o) => o.who === 'You').map((o) => [o.no, o.status]));
  /** What counts as news for each phone: a new order for the café; a note or an order change for the customer. */
  const news = {
    staff: (a, b) => b.orders.length > a.orders.length,
    customer: (a, b) => b.notes.length > a.notes.length || mine(a) !== mine(b),
  };

  function heard(msg) {
    if (msg?.type !== 'state' || !msg.state || !Array.isArray(msg.state.orders)) return;
    const next = msg.state;
    if (last && next.v > last.v && narrow.matches) {
      const hidden = stage.dataset.view === 'customer' ? 'staff' : 'customer';
      if (news[hidden](last, next)) $(`${hidden}-dot`).hidden = false;
    }
    if (!last || next.v >= last.v) last = next;
  }

  function start() {
    const room = newRoom();
    channel?.close();
    last = null;
    channel = new BroadcastChannel(`kopi-${room}`);
    channel.onmessage = (e) => heard(e.data);
    $('customer-dot').hidden = true;
    $('staff-dot').hidden = true;
    $('customer-frame').src = `expo/?side=customer&room=${room}`;
    $('staff-frame').src = `expo/?side=staff&room=${room}`;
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
})();
