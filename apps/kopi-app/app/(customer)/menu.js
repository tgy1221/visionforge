// Screen 3, Menu: the six items with prices; + and − change the cart.
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MENU, money } from '../../lib/cafe.js';
import { useApp } from '../../components/store.js';
import { Button, C, Card, Screen, Small } from '../../components/ui.js';

export default function Menu() {
  const { state, dispatch } = useApp();
  const router = useRouter();
  const qty = (id) => state.cart.find((l) => l.id === id)?.qty ?? 0;
  const count = state.cart.reduce((n, l) => n + l.qty, 0);

  return (
    <Screen>
      <Small>Order ahead and pay at the counter when you collect.</Small>
      {MENU.map((item) => {
        const n = qty(item.id);
        return (
          <Card key={item.id} style={s.item}>
            <View style={s.info}>
              <Text style={s.name}>{item.name}</Text>
              <Text style={s.price}>{money(item.price)}</Text>
            </View>
            <View style={s.qty}>
              <Button small kind="secondary" label="−" a11yLabel={`One less ${item.name}`} disabled={!n}
                onPress={() => dispatch({ type: 'removeItem', id: item.id })} />
              <Text style={s.n} aria-label={`${n} in cart`}>{n}</Text>
              <Button small kind="secondary" label="+" a11yLabel={`One more ${item.name}`} disabled={n >= 9}
                onPress={() => dispatch({ type: 'addItem', id: item.id })} />
            </View>
          </Card>
        );
      })}
      <Button label={`View cart (${count})`} onPress={() => router.push('/cart')} />
    </Screen>
  );
}

const s = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' },
  info: { flexShrink: 1, minWidth: 120, gap: 2 },
  name: { color: C.brown, fontSize: 16, fontWeight: '600' },
  price: { color: C.mute, fontSize: 15 },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  n: { color: C.brown, fontSize: 17, fontWeight: '700', minWidth: 22, textAlign: 'center' },
});
