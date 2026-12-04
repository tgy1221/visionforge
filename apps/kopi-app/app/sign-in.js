// Screen 1, Sign in: an email, then a code. Nothing is sent; the demo shows the code on screen.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { CAFE, CODE } from '../lib/cafe.js';
import { isEmail } from '../lib/state.js';
import { useApp } from '../components/store.js';
import { Button, C, Card, H, P, Screen, Small } from '../components/ui.js';

export default function SignIn() {
  const { state, dispatch } = useApp();
  const router = useRouter();
  const { signIn } = state;
  const [email, setEmail] = useState(signIn.email || 'you@example.com');
  const [code, setCode] = useState('');
  const [badEmail, setBadEmail] = useState(false);

  useEffect(() => {
    if (signIn.done) router.replace('/home');
  }, [signIn.done]);

  const sendCode = () => {
    if (!isEmail(email)) { setBadEmail(true); return; }
    setBadEmail(false);
    setCode('');
    dispatch({ type: 'sendCode', email });
  };
  const check = () => dispatch({ type: 'signIn', code });

  return (
    <Screen>
      <H>Welcome to {CAFE.name}</H>
      <P>Sign in to order ahead and collect stamps.</P>
      <Card>
        <Text nativeID="email-label" style={s.label}>Email</Text>
        <TextInput
          aria-labelledby="email-label"
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={sendCode}
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          style={s.input}
        />
        {badEmail && <Text role="alert" style={s.error}>Enter an email like you@example.com.</Text>}
        <Button label={signIn.codeSent ? 'Send a new code' : 'Send code'} kind={signIn.codeSent ? 'secondary' : 'primary'} onPress={sendCode} />
      </Card>
      {signIn.codeSent && (
        <Card>
          <P>Demo: your code is {CODE}. A real app emails it.</P>
          <Small>Code sent to {signIn.email}. Nothing is really sent.</Small>
          <Text nativeID="code-label" style={s.label}>Code</Text>
          <TextInput
            aria-labelledby="code-label"
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 4))}
            onSubmitEditing={check}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            style={s.input}
          />
          {signIn.error && <Text role="alert" style={s.error}>That code is not right. The demo code is {CODE}.</Text>}
          <Button label="Sign in" onPress={check} disabled={code.length < 4} />
        </Card>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  label: { color: C.brown, fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 44, borderWidth: 2, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, fontSize: 16,
    color: C.brown, backgroundColor: '#fff',
  },
  error: { color: '#9b1c1c', fontSize: 15 },
});
