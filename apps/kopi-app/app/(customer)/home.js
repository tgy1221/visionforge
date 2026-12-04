// Screen 2, Home: the stamp card, the current order and the latest promo.
import { useRouter } from 'expo-router';
import { CAFE, REWARD } from '../../lib/cafe.js';
import { myNotes, myOrder } from '../../lib/state.js';
import { useApp } from '../../components/store.js';
import { Button, Card, H, P, Row, Screen, Small, STATUS, StampDots } from '../../components/ui.js';

export default function Home() {
  const { state } = useApp();
  const router = useRouter();
  const order = myOrder(state);
  const promo = myNotes(state).find((n) => n.kind === 'promo');
  const toGo = REWARD.stamps - state.stamps;

  return (
    <Screen>
      <P>{CAFE.place}</P>
      <Card>
        <H>Stamp card</H>
        <StampDots stamps={state.stamps} />
        <P>
          {toGo > 0
            ? `${state.stamps} of ${REWARD.stamps} stamps. ${toGo} more for a free drink.`
            : `${state.stamps} stamps. A free drink is ready in Rewards.`}
        </P>
      </Card>
      <Card>
        <H>Your order</H>
        {order ? (
          <>
            <P>{order.no} · {STATUS[order.status]}</P>
            <Small>Pickup: {order.pickup.label}</Small>
            <Button kind="secondary" label="Track your order" onPress={() => router.push('/order')} />
          </>
        ) : (
          <Small>No order right now.</Small>
        )}
      </Card>
      {promo && (
        <Card>
          <H>From {CAFE.name}</H>
          <P>{promo.text}</P>
        </Card>
      )}
      <Row>
        <Button label="Order from the menu" onPress={() => router.push('/menu')} />
        <Button kind="secondary" label="Rewards" onPress={() => router.push('/rewards')} />
      </Row>
    </Screen>
  );
}
