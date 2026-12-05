// Sharing one state between phones. On the demo page each phone is an iframe and they talk over a
// BroadcastChannel; on a real phone one local store holds both sides. Pure: no React, no DOM.
import { reduce } from './state.js';

/** A store that applies actions with `reduce` and shares whole states over `transport`.
 *  A received state wins when its version is higher, or equal and sent by a phone with a higher id,
 *  so phones that change at the same moment still end the same. */
export function createStore(state0, transport, phoneId) {
  let state = state0;
  const subs = new Set();
  const emit = () => { for (const fn of [...subs]) fn(state); };
  const share = () => transport.send({ type: 'state', state, by: phoneId });

  transport.onMessage((msg) => {
    if (msg?.type === 'hello') share();
    else if (msg?.type === 'state' && msg.state && typeof msg.state.v === 'number') {
      const newer = msg.state.v > state.v || (msg.state.v === state.v && String(msg.by) > phoneId);
      if (newer) {
        state = msg.state;
        emit();
      }
    }
  });
  transport.send({ type: 'hello' });

  return {
    getState: () => state,
    dispatch(action) {
      const next = reduce(state, action);
      if (next === state) return;
      state = next;
      emit();
      share();
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    close() {
      subs.clear();
      transport.close();
    },
  };
}

/** Messages to and from the other phones on the same page (same origin, same channel name). */
export function channelTransport(name, BC = globalThis.BroadcastChannel) {
  const ch = new BC(name);
  let handler = () => {};
  ch.onmessage = (e) => handler(e.data);
  return {
    send: (msg) => ch.postMessage(msg),
    onMessage: (fn) => { handler = fn; },
    close: () => ch.close(),
  };
}

/** On the demo page the two iframes share the page's browser history, so one phone stepping back could move the
 *  other, and Back would walk through both phones. A phone inside the page writes over its one entry instead, and
 *  keeps its starting address (?side=…&room=…): a browser that restores the frame on Back then reloads a real page. */
export function flattenHistory(h) {
  const replace = h.replaceState.bind(h);
  h.pushState = (state, title) => replace(state, title);
  h.replaceState = (state, title) => replace(state, title);
  h.go = () => {};
  return h;
}

/** A phone on its own: nothing to send, nothing to hear. */
export const localTransport = () => ({ send() {}, onMessage() {}, close() {} });

const ROOM = /^[a-z0-9]{6,16}$/;

/** Which side to show. The demo page fixes it with ?side=customer|staff&room=<id>; anywhere else
 *  (a phone, or the web build opened on its own) start on the customer side and show the switch. */
export function pickMode({ platform, search }) {
  if (platform === 'web') {
    const params = new URLSearchParams(search ?? '');
    const side = params.get('side');
    const room = params.get('room') ?? '';
    if ((side === 'customer' || side === 'staff') && ROOM.test(room)) return { side, room, showSwitch: false };
  }
  return { side: 'customer', room: null, showSwitch: true };
}
