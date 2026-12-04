// The café staff's tabs: Orders, Stamps & promos.
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tabOptions } from '../../components/ui.js';

export default function StaffTabs() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={tabOptions(bottom)}>
      <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
      <Tabs.Screen name="stamps" options={{ title: 'Stamps & promos' }} />
    </Tabs>
  );
}
