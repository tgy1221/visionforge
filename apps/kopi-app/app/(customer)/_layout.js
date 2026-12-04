// The customer's tabs: Home, Menu, Rewards.
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tabOptions } from '../../components/ui.js';

export default function CustomerTabs() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={tabOptions(bottom)}>
      <Tabs.Screen name="home" options={{ title: 'Kopi Contoh', tabBarLabel: 'Home' }} />
      <Tabs.Screen name="menu" options={{ title: 'Menu' }} />
      <Tabs.Screen name="rewards" options={{ title: 'Rewards' }} />
    </Tabs>
  );
}
