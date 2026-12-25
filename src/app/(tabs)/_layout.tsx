import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useProfile } from '../../state/ProfileContext';
import { Icon, type IconName } from '../../ui/text';
import { useColors } from '../../ui/theme';

const icon = (on: IconName, off: IconName) => {
  const TabIcon = ({ focused, color }: { focused: boolean; color: ColorValue }) => (
    <Icon name={focused ? on : off} size={24} color={color as string} />
  );
  return TabIcon;
};

export default function TabsLayout() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { loading, profile } = useProfile();
  // Screens below assume a profile exists (e.g. after "Delete all data" it no longer does).
  if (!loading && !profile) return <Redirect href="/onboarding" />;
  if (!profile) return null;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.text,
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: 'Anek-Bold', fontSize: 22 },
        tabBarLabelStyle: { fontFamily: 'Anek-SemiBold', fontSize: 13, lineHeight: 18 },
        // Room for the taller label font, above the phone's gesture bar
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border, height: 64 + insets.bottom, paddingTop: 4 },
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Diary', tabBarIcon: icon('restaurant', 'restaurant-outline') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon('stats-chart', 'stats-chart-outline') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('settings', 'settings-outline') }} />
    </Tabs>
  );
}
