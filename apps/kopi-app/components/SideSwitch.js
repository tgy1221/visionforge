// "Customer · Café staff": on a phone (or the web build on its own) one app shows both sides.
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from './store.js';
import { Button, C } from './ui.js';

const SIDES = [['customer', 'Customer'], ['staff', 'Café staff']];

export function SideSwitch() {
  const { side, setSide } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pick = (next) => {
    if (next === side) return;
    setSide(next);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };
  return (
    <View role="group" aria-label="Which side of the app to show" style={[s.bar, { paddingTop: insets.top + 6 }]}>
      <Text style={s.label}>Demo view:</Text>
      {SIDES.map(([id, label]) => (
        <Button key={id} small kind={id === side ? 'chipOn' : 'chip'} label={label} pressed={id === side} onPress={() => pick(id)} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingHorizontal: 8, paddingBottom: 6, backgroundColor: '#ead9c0', borderBottomColor: C.line, borderBottomWidth: 1,
  },
  label: { color: C.brown, fontSize: 14 },
});
