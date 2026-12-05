// Screen 6, Rewards: stamps, the two free drinks, Redeem once there are 10 stamps.
import { useRouter } from 'expo-router';
import { MENU, REWARD } from '../../lib/cafe.js';
import { canRedeem, stampCount, stampsToGo } from '../../lib/state.js';
import { useApp } from '../../components/store.js';
import { Button, Card, H, P, Screen, Small, StampDots } from '../../components/ui.js';

export default function Rewards() {
  const { state, dispatch } = useApp();
  const router = useRouter();
  const ready = canRedeem(state);
  const signedIn = state.signIn.done;

  const redeem = (id) => {
    dispatch({ type: 'redeem', id });
    router.push('/order');
  };

  return (
    <Screen>
      <Card>
        <H>You have {stampCount(state.stamps)}</H>
        <StampDots stamps={state.stamps} />
        <Small>
          1 stamp for every collected order, plus a stamp the staff can give for a walk-in visit.
          {` ${REWARD.stamps} stamps = a free Kopi O or Iced teh tarik.`}
        </Small>
      </Card>
      {REWARD.items.map((id) => (
        <Card key={id}>
          <H>Free {MENU.find((x) => x.id === id).name}</H>
          {!ready && <Small>{stampsToGo(state.stamps)} to go.</Small>}
          <Button guard label="Redeem" disabled={!ready || !signedIn} a11yLabel={`Redeem a free ${MENU.find((x) => x.id === id).name}`}
            onPress={() => redeem(id)} />
        </Card>
      ))}
      {!signedIn && (
        <>
          <P>Sign in to use your stamps.</P>
          <Button kind="secondary" label="Sign in" onPress={() => router.push('/sign-in')} />
        </>
      )}
    </Screen>
  );
}
