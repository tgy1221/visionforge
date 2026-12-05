// Screen 5, Order status: number, items, pickup and the four steps. Nothing moves until the café taps.
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MENU, money } from '../lib/cafe.js';
import { findMyOrder } from '../lib/state.js';
import { useApp } from '../components/store.js';
import { Button, C, Card, H, P, Screen, Small, STATUS } from '../components/ui.js';

const STEPS = ['received', 'preparing', 'ready', 'collected'];

export default function Order() {
  const { state } = useApp();
  const router = useRouter();
  const { no } = useLocalSearchParams();
  const order = findMyOrder(state, no);

  if (!order) {
    return (
      <Screen>
        <P>No order yet.</P>
        <Button label="Order from the menu" onPress={() => router.navigate('/menu')} />
      </Screen>
    );
  }

  const at = STEPS.indexOf(order.status);
  const allDone = order.status === 'collected';
  return (
    <Screen>
      <Card style={order.status === 'ready' && s.ready}>
        <H>Order {order.no}</H>
        <Text aria-live="polite" style={s.now}>
          {order.status === 'ready' ? 'Ready. Show this screen at the counter.' : `Now: ${STATUS[order.status]}`}
        </Text>
        {order.status === 'collected' && !order.reward && <Small>This order earned a stamp. You have {state.stamps} now.</Small>}
      </Card>
      <Card>
        <View role="list" style={s.steps}>
          {STEPS.map((step, i) => (
            <View role="listitem" key={step} style={s.step}>
              <View style={[s.mark, i <= at && s.markOn]} />
              <Text style={[s.stepText, i === at && s.stepNow]}>
                {STATUS[step]}{i < at || allDone ? ' (done)' : i === at ? ' (now)' : ''}
              </Text>
            </View>
          ))}
        </View>
      </Card>
      <Card>
        {order.items.map((l) => (
          <P key={l.id}>{l.qty} × {MENU.find((x) => x.id === l.id).name}</P>
        ))}
        <Small>Pickup: {order.pickup.label}</Small>
        <Small>{order.reward ? 'Free reward, nothing to pay.' : `Total ${money(order.total)}, pay at the counter.`}</Small>
      </Card>
      <Button kind="secondary" label="Back to home" onPress={() => router.navigate('/home')} />
    </Screen>
  );
}

const s = StyleSheet.create({
  ready: { borderColor: C.green, borderWidth: 3 },
  now: { color: C.brown, fontSize: 17, fontWeight: '700' },
  steps: { gap: 10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: C.amber },
  markOn: { backgroundColor: C.amber },
  stepText: { color: C.mute, fontSize: 16 },
  stepNow: { color: C.brown, fontWeight: '700' },
});
