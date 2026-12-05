// The one store the whole app reads, and which side (customer or café staff) is showing.
// On the demo page each iframe shares state with the other over a BroadcastChannel; anywhere else
// (a phone in Expo Go, or the web build opened on its own) one local store holds both sides.
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { initialState } from '../lib/state.js';
import { channelTransport, createStore, flattenHistory, localTransport, pickMode } from '../lib/sync.js';
import { malaysiaNow } from '../lib/time.js';

/** Malaysia wall-clock time now, in milliseconds (what the reducer and pickup slots expect). */
export const nowMs = () => malaysiaNow(Date.now(), new Date().getTimezoneOffset()).getTime();

let app = null;

/** Made once per page load: the query string is read here because it is lost when routes change. */
function startApp() {
  if (app) return app;
  const search = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : '';
  const mode = pickMode({ platform: Platform.OS, search });
  if (mode.room && typeof window !== 'undefined') flattenHistory(window.history);
  const canShare = mode.room && typeof globalThis.BroadcastChannel === 'function';
  const transport = canShare ? channelTransport(`kopi-${mode.room}`) : localTransport();
  const phoneId = Math.random().toString(36).slice(2, 10);
  app = { mode, store: createStore(initialState(nowMs()), transport, phoneId) };
  return app;
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const { mode, store } = startApp();
  const [side, setSide] = useState(mode.side);
  const value = useMemo(() => ({ mode, store, side, setSide }), [mode, store, side]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/** The shared state, a dispatch that stamps each action with the time, and the side showing. */
export function useApp() {
  const { mode, store, side, setSide } = useContext(AppContext);
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  const dispatch = useCallback((action) => store.dispatch({ at: nowMs(), ...action }), [store]);
  return { state, dispatch, side, setSide, showSwitch: mode.showSwitch };
}
