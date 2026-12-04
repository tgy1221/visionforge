// The app's frame: the shared store, the side switch (phone or web build on its own), the screens and the banner.
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { AppProvider, useApp } from '../components/store.js';
import { Banner } from '../components/Banner.js';
import { SideSwitch } from '../components/SideSwitch.js';
import { C, headerOptions } from '../components/ui.js';

function Shell() {
  const { showSwitch } = useApp();
  return (
    <View style={s.app}>
      {showSwitch && <SideSwitch />}
      <View style={s.body}>
        <Banner />
        <Stack screenOptions={headerOptions}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="sign-in" options={{ title: 'Sign in' }} />
          <Stack.Screen name="(customer)" options={{ headerShown: false }} />
          <Stack.Screen name="cart" options={{ title: 'Cart & pickup' }} />
          <Stack.Screen name="order" options={{ title: 'Order status' }} />
          <Stack.Screen name="staff" options={{ headerShown: false }} />
        </Stack>
      </View>
    </View>
  );
}

export default function RootLayout() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: C.cream },
  body: { flex: 1 },
});
