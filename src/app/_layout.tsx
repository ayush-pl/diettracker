import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { migrate } from '../data/db/migrations';
import { AppLockGate } from '../state/AppLockGate';
import { ProfileProvider } from '../state/ProfileContext';
import { SettingsProvider } from '../state/SettingsContext';
import { useColors } from '../ui/theme';

export default function RootLayout() {
  const c = useColors();
  return (
    <SQLiteProvider databaseName="diettracker.db" onInit={migrate}>
      <SettingsProvider>
        <AppLockGate>
          <ProfileProvider>
            <StatusBar style="auto" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: c.card },
                headerTintColor: c.text,
                contentStyle: { backgroundColor: c.bg },
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="onboarding" options={{ title: 'Your profile' }} />
              <Stack.Screen name="add-food" options={{ title: 'Add food', presentation: 'modal' }} />
              <Stack.Screen name="custom-food" options={{ title: 'Create food', presentation: 'modal' }} />
              <Stack.Screen name="scan" options={{ title: 'Scan barcode', presentation: 'modal' }} />
              <Stack.Screen name="recipe" options={{ title: 'Recipe' }} />
              <Stack.Screen name="my-foods" options={{ title: 'My foods & recipes' }} />
            </Stack>
          </ProfileProvider>
        </AppLockGate>
      </SettingsProvider>
    </SQLiteProvider>
  );
}
