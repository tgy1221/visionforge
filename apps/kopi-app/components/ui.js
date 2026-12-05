// Shared look for every screen: café colours, buttons, cards, text and the stamp dots.
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { REWARD } from '../lib/cafe.js';
import { createGuard } from '../lib/guard.js';
import { stampProgress } from '../lib/state.js';

const tapGuard = createGuard(800);

export const C = {
  brown: '#3b2418',
  amber: '#8a5a12',
  cream: '#f6efe4',
  card: '#fffaf2',
  line: '#e0d2bd',
  mute: '#665445',
  green: '#2f6b3a',
};

export const STATUS = { received: 'Received', preparing: 'Preparing', ready: 'Ready to collect', collected: 'Collected' };

/** Header and tab bar options shared by the stack and both tab bars. The shell pads the top itself. */
export const headerOptions = {
  headerStyle: { backgroundColor: C.brown },
  headerTintColor: C.cream,
  headerTitleStyle: { fontWeight: '700' },
  headerStatusBarHeight: 0,
  contentStyle: { backgroundColor: C.cream },
};

const TabDot = ({ focused, color }) => (
  <View style={[s.tabDot, { borderColor: color, backgroundColor: focused ? color : 'transparent' }]} />
);

/** Tab bar options; the bar is taller than the default so 13 px labels fit, plus the phone's bottom inset. */
export const tabOptions = (bottomInset = 0) => ({
  ...headerOptions,
  sceneStyle: { backgroundColor: C.cream },
  tabBarActiveTintColor: C.brown,
  tabBarInactiveTintColor: C.mute,
  tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, height: 58 + bottomInset },
  tabBarLabelPosition: 'below-icon',
  tabBarLabelStyle: { fontSize: 13, lineHeight: 17, fontWeight: '600' },
  tabBarIcon: TabDot,
});

/** A scrolling screen with a readable column. */
export function Screen({ children }) {
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export const Card = ({ children, style }) => <View style={[s.card, style]}>{children}</View>;
export const H = ({ children }) => <Text role="heading" aria-level={2} style={s.h}>{children}</Text>;
export const P = ({ children, style }) => <Text style={[s.p, style]}>{children}</Text>;
export const Small = ({ children, style }) => <Text style={[s.small, style]}>{children}</Text>;
export const Row = ({ children, style }) => <View style={[s.row, style]}>{children}</View>;

/** A button. `guard` ignores a second guarded press anywhere in the app within 0.8 s, for actions a double tap
 *  must not repeat. */
export function Button({ label, onPress, kind = 'primary', disabled = false, small = false, guard = false, pressed, expanded, a11yLabel }) {
  const press = () => {
    if (guard && !tapGuard()) return;
    onPress?.();
  };
  const toggle = pressed === undefined ? {}
    : Platform.OS === 'web' ? { 'aria-pressed': pressed } : { accessibilityState: { selected: pressed, disabled } };
  return (
    <Pressable
      role="button"
      aria-disabled={disabled}
      aria-label={a11yLabel}
      aria-expanded={expanded}
      disabled={disabled}
      onPress={press}
      {...toggle}
      style={({ pressed: down, focused }) => [
        s.btn, s[kind], small && s.btnSmall, disabled && s.disabled, down && s.down, focused && s.focus,
      ]}
    >
      <Text style={[s.btnText, s[`${kind}Text`], small && s.btnTextSmall, small && label.length === 1 && s.btnTextGlyph]}>{label}</Text>
    </Pressable>
  );
}

/** Ten dots, filled for each stamp, read out as one line. */
export function StampDots({ stamps }) {
  const filled = Math.min(stamps, REWARD.stamps);
  return (
    <View role="img" aria-label={stampProgress(stamps)} style={s.dots}>
      {Array.from({ length: REWARD.stamps }, (_, i) => (
        <View key={i} style={[s.dot, i < filled && s.dotOn]} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.cream },
  content: { padding: 16, gap: 12, width: '100%', maxWidth: 520, alignSelf: 'center', paddingBottom: 32 },
  card: { backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 14, gap: 8 },
  h: { color: C.brown, fontSize: 18, fontWeight: '700' },
  p: { color: C.brown, fontSize: 16, lineHeight: 22 },
  small: { color: C.mute, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  btn: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  btnSmall: { minHeight: 44, minWidth: 44, paddingHorizontal: 10, paddingVertical: 6 },
  primary: { backgroundColor: C.amber, borderColor: C.amber },
  secondary: { backgroundColor: C.card, borderColor: C.amber },
  chip: { backgroundColor: C.card, borderColor: C.line },
  chipOn: { backgroundColor: C.brown, borderColor: C.brown },
  disabled: { opacity: 0.45 },
  down: { opacity: 0.8 },
  focus: { outlineStyle: 'solid', outlineWidth: 3, outlineColor: C.brown, outlineOffset: 2 },
  btnText: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  btnTextSmall: { fontSize: 15 },
  btnTextGlyph: { fontSize: 20 },
  primaryText: { color: C.cream },
  secondaryText: { color: C.brown },
  chipText: { color: C.brown },
  chipOnText: { color: C.cream },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.amber },
  dotOn: { backgroundColor: C.amber },
  tabDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
});
