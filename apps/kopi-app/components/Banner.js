// The in-app notification on the customer side: the newest unseen note slides down from the top.
// The live region is always there, so screen readers announce a note when it arrives.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { myNotes } from '../lib/state.js';
import { CAFE } from '../lib/cafe.js';
import { useApp } from './store.js';
import { C } from './ui.js';

export function Banner() {
  const { state, dispatch, side } = useApp();
  const router = useRouter();
  const note = side === 'customer' ? myNotes(state).find((n) => !n.seen) ?? null : null;
  const [still, setStill] = useState(true); // no motion until we know the person is fine with it
  const drop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => live && setStill(r)).catch(() => {});
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!note || still) { drop.setValue(1); return; }
    drop.setValue(0);
    Animated.timing(drop, { toValue: 1, duration: 280, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [note?.id, still]);

  // VoiceOver on iPhone ignores live regions, so say it out loud there.
  useEffect(() => {
    if (note && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(`${CAFE.name}: ${note.text}`);
  }, [note?.id]);

  const open = () => {
    dispatch({ type: 'seen', id: note.id });
    router.push(note.kind === 'ready' ? { pathname: '/order', params: { no: note.no } } : '/home');
  };

  const slide = { transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-90, 0] }) }], opacity: drop };
  return (
    <View aria-live="polite" style={s.wrap} pointerEvents="box-none">
      {note && (
        <Animated.View style={[s.banner, slide]}>
          <Pressable role="button" onPress={open} style={({ focused }) => [s.main, focused && s.focus]}>
            <Text style={s.from}>{CAFE.name} · now</Text>
            <Text style={s.text}>{note.text}</Text>
          </Pressable>
          <Pressable
            role="button"
            aria-label="Close the notification"
            onPress={() => dispatch({ type: 'seen', id: note.id })}
            style={({ focused }) => [s.close, focused && s.focus]}
          >
            <Text style={s.closeText}>Close</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 8, paddingTop: 6, zIndex: 10 },
  banner: {
    flexDirection: 'row', alignItems: 'stretch', backgroundColor: C.brown, borderRadius: 14, maxWidth: 520,
    width: '100%', alignSelf: 'center', boxShadow: '0 6px 18px rgba(0,0,0,0.25)',
  },
  main: { flex: 1, padding: 12, gap: 2 },
  from: { color: '#e9d8bf', fontSize: 13, fontWeight: '600' },
  text: { color: C.cream, fontSize: 15, lineHeight: 21 },
  close: { minWidth: 64, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  closeText: { color: C.cream, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  focus: { outlineStyle: 'solid', outlineWidth: 3, outlineColor: '#f2c46b', outlineOffset: -3, borderRadius: 12 },
});
