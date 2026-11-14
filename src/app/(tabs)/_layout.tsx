import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { Text } from 'react-native';
import { useProfile } from '../../state/ProfileContext';
import { useColors } from '../../ui/theme';

const icon = (glyph: string) => {
  const TabIcon = () => <Text style={{ fontSize: 20 }}>{glyph}</Text>;
  return TabIcon;
};

export default function TabsLayout() {
  const c = useColors();
  const { loading, profile } = useProfile();
  // Screens below assume a profile exists (e.g. after "Delete all data" it no longer does).
  if (!loading && !profile) return <Redirect href="/onboarding" />;
  if (!profile) return null;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: c.card },
        headerTintColor: c.text,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon('🍽️') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon('📈') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('⚙️') }} />
    </Tabs>
  );
}
