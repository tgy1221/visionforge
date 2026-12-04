// Staff screen 7, Orders: open orders oldest first, one button for the next step; collected ones fold away.
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { CAFE, MENU, money } from '../../lib/cafe.js';
import { useApp } from '../../components/store.js';
import { Button, C, Card, H, Screen, Small, STATUS } from '../../components/ui.js';

const NEXT = { received: ['preparing', 'Start preparing'], preparing: ['ready', 'Mark ready'], ready: ['collected', 'Collected'] };
const itemsText = (items) => items.map((l) => `${l.qty} × ${MENU.find((x) => x.id === l.id).name}`).join(', ');
const whoText = (who) => (who === 'You' ? 'You (the visitor)' : who);

export default function Orders() {
  const { state, dispatch } = useApp();
  const [showDone, setShowDone] = useState(false);
  const byTime = [...state.orders].sort((a, b) => a.at - b.at);
  const open = byTime.filter((o) => o.status !== 'collected');
  const done = byTime.filter((o) => o.status === 'collected');

  return (
    <Screen>
      <Small>Signed in as {CAFE.staff}.</Small>
      <Text aria-live="polite" style={s.count}>
        {open.length ? `${open.length} open ${open.length === 1 ? 'order' : 'orders'}` : 'No open orders. New ones show here.'}
      </Text>
      {open.map((o) => {
        const [to, label] = NEXT[o.status];
        return (
          <Card key={o.no} style={o.who === 'You' && s.mine}>
            <H>{o.no} · {whoText(o.who)}</H>
            <Text style={s.items}>{itemsText(o.items)}</Text>
            <Small>
              Pickup: {o.pickup.label} · {o.reward ? 'Free reward' : `${money(o.total)} at the counter`}
            </Small>
            <Small>Status: {STATUS[o.status]}</Small>
            <Button guard label={label} a11yLabel={`${label}: order ${o.no}`} onPress={() => dispatch({ type: 'advance', no: o.no, to })} />
          </Card>
        );
      })}
      {done.length > 0 && (
        <Button
          kind="secondary"
          label={`${showDone ? 'Hide' : 'Show'} done today (${done.length})`}
          expanded={showDone}
          onPress={() => setShowDone(!showDone)}
        />
      )}
      {showDone && done.map((o) => (
        <Card key={o.no}>
          <Small>{o.no} · {whoText(o.who)} · {itemsText(o.items)} · Collected</Small>
        </Card>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  count: { color: C.brown, fontSize: 17, fontWeight: '700' },
  items: { color: C.brown, fontSize: 16 },
  mine: { borderColor: C.amber, borderWidth: 2 },
});
