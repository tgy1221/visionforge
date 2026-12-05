// What counts as news for each phone on the demo page, for the dot on narrow screens. Pure: no DOM.

const mine = (s) => JSON.stringify(s.orders.filter((o) => o.who === 'You').map((o) => [o.no, o.status]));
const myNotes = (s) => s.notes.filter((n) => n.to === 'You').length;

/** True when going from state `a` to state `b` brings something new to that side's phone: a new order for the café;
 *  a note for the visitor, or a change to the visitor's own orders, for the customer. Notes to other customers are not news. */
export function newsFor(side, a, b) {
  if (side === 'staff') return b.orders.length > a.orders.length;
  return myNotes(b) > myNotes(a) || mine(a) !== mine(b);
}
