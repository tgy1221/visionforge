// The start: staff go to their orders; customers to Home once signed in, else to Sign in.
import { Redirect } from 'expo-router';
import { useApp } from '../components/store.js';

export default function Start() {
  const { state, side } = useApp();
  if (side === 'staff') return <Redirect href="/staff/orders" />;
  return <Redirect href={state.signIn.done ? '/home' : '/sign-in'} />;
}
