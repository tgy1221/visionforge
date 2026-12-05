// Staff screen 8, Stamps & promos: a stamp for a walk-in visit, and promos sent to the customer's phone.
import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { PROMOS } from '../../lib/cafe.js';
import { stampProgress } from '../../lib/state.js';
import { useApp } from '../../components/store.js';
import { Button, C, Card, H, Screen, Small } from '../../components/ui.js';

const MAX = 120;

export default function Stamps() {
  const { state, dispatch } = useApp();
  const [text, setText] = useState('');
  const [sent, setSent] = useState('');
  const email = state.signIn.email || 'you@example.com';

  const send = (promo) => {
    const t = promo.trim();
    if (!t) return;
    dispatch({ type: 'promo', text: t });
    setSent(`Sent: ${t.slice(0, MAX)}`);
  };

  return (
    <Screen>
      <Card>
        <H>Walk-in stamp</H>
        <Small>For a customer who visits without ordering in the app.</Small>
        <Button guard label={`+1 stamp for You (${email})`} onPress={() => dispatch({ type: 'stampVisit' })} />
        <Small>You: {stampProgress(state.stamps)}.</Small>
      </Card>
      <Card>
        <H>Send a promo</H>
        <Small>Examples the owner writes. They show up on the customer's phone.</Small>
        {PROMOS.map((p) => (
          <Button guard key={p} kind="secondary" label={p} a11yLabel={`Send: ${p}`} onPress={() => send(p)} />
        ))}
        <Text nativeID="promo-label" style={s.label}>Your own promo (up to {MAX} characters)</Text>
        <TextInput
          aria-labelledby="promo-label"
          value={text}
          onChangeText={setText}
          maxLength={MAX}
          multiline
          style={s.input}
        />
        <Small>{text.length}/{MAX}</Small>
        <Button guard label="Send" disabled={!text.trim()} onPress={() => { send(text); setText(''); }} />
        <Text aria-live="polite" style={s.sent}>{sent}</Text>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  label: { color: C.brown, fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 72, borderWidth: 2, borderColor: C.line, borderRadius: 10, padding: 10, fontSize: 16, color: C.brown,
    backgroundColor: '#fff', textAlignVertical: 'top',
  },
  sent: { color: C.green, fontSize: 15 },
});
