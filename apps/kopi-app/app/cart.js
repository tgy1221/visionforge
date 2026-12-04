// Screen 4, Cart & pickup: quantities, a pickup time inside opening hours, the total, pay at the counter.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MENU, money } from '../lib/cafe.js';
import { cartTotal } from '../lib/state.js';
import { isoDay, pickupOptions } from '../lib/time.js';
import { nowMs, useApp } from '../components/store.js';
import { Button, C, Card, H, P, Row, Screen, Small } from '../components/ui.js';

export default function Cart() {
  const { state, dispatch } = useApp();
  const router = useRouter();
  const [picked, setPicked] = useState(null);
  const now = new Date(nowMs());
  const options = pickupOptions(now);
  const pickup = options.find((o) => o.id === picked) ?? options[0] ?? null;
  const laterDay = pickup && options[0].id.slice(0, 10) !== isoDay(now);
  const signedIn = state.signIn.done;

  const place = () => {
    dispatch({ type: 'placeOrder', pickup });
    router.replace('/order');
  };

  if (!state.cart.length) {
    return (
      <Screen>
        <P>Your cart is empty.</P>
        <Button label="Back to the menu" onPress={() => router.navigate('/menu')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Card>
        <H>Your order</H>
        {state.cart.map((line) => {
          const item = MENU.find((x) => x.id === line.id);
          return (
            <View key={line.id} style={s.line}>
              <Text style={s.name}>{line.qty} × {item.name}</Text>
              <Row style={s.right}>
                <Text style={s.price}>{money(line.qty * item.price)}</Text>
                <Button small kind="secondary" label="−" a11yLabel={`One less ${item.name}`}
                  onPress={() => dispatch({ type: 'removeItem', id: line.id })} />
                <Button small kind="secondary" label="+" a11yLabel={`One more ${item.name}`} disabled={line.qty >= 9}
                  onPress={() => dispatch({ type: 'addItem', id: line.id })} />
              </Row>
            </View>
          );
        })}
        <View style={s.total}>
          <Text style={s.totalText}>Total</Text>
          <Text style={s.totalText}>{money(cartTotal(state.cart))}</Text>
        </View>
      </Card>
      <Card>
        <H>Pickup time</H>
        {laterDay && <Small>We are closed for the rest of today, so these times are for the next day we open.</Small>}
        <View role="group" aria-label="Pickup time" style={s.slots}>
          {options.map((o) => (
            <Button key={o.id} small kind={o.id === pickup?.id ? 'chipOn' : 'chip'} label={o.label} pressed={o.id === pickup?.id}
              onPress={() => setPicked(o.id)} />
          ))}
        </View>
      </Card>
      {signedIn ? (
        <Button guard label="Place order · pay at the counter" disabled={!pickup} onPress={place} />
      ) : (
        <>
          <P>Sign in to place your order.</P>
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        </>
      )}
      <Small>Demo: nothing is charged. A real app could also take card or e-wallet payments.</Small>
    </Screen>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  name: { color: C.brown, fontSize: 16, flexShrink: 1 },
  right: { marginLeft: 'auto' },
  price: { color: C.brown, fontSize: 16, minWidth: 72, textAlign: 'right' },
  total: { flexDirection: 'row', justifyContent: 'space-between', borderTopColor: C.line, borderTopWidth: 1, paddingTop: 8 },
  totalText: { color: C.brown, fontSize: 17, fontWeight: '700' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
