import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { migrate } from '../data/db/migrations';
import { AppLockGate } from '../state/AppLockGate';
import { ProfileProvider } from '../state/ProfileContext';
import { SettingsProvider } from '../state/SettingsContext';
import { DialogHost } from '../ui/dialog';
import { FONTS } from '../ui/text';
import { useColors } from '../ui/theme';

export default function RootLayout() {
  const c = useColors();
  const [fontsReady, fontError] = useFonts(FONTS);
  if (!fontsReady && !fontError) return null; // a few ms; on failure fall back to the system font
  return (
    <SQLiteProvider databaseName="diettracker.db" onInit={migrate}>
      <SettingsProvider>
        <AppLockGate>
          <ProfileProvider>
            <StatusBar style="auto" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: c.bg },
                headerTintColor: c.text,
                headerShadowVisible: false,
                headerTitleStyle: { fontFamily: 'Anek-Bold', fontSize: 20 },
                contentStyle: { backgroundColor: c.bg },
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="onboarding" options={{ title: 'Your profile' }} />
              <Stack.Screen name="add-food" options={{ title: 'Add food', presentation: 'modal' }} />
              <Stack.Screen name="custom-food" options={{ title: 'Create food', presentation: 'modal' }} />
              <Stack.Screen name="home-dish" options={{ title: 'Describe a dish', presentation: 'modal' }} />
              <Stack.Screen name="scan" options={{ title: 'Scan barcode', presentation: 'modal' }} />
              <Stack.Screen name="recipe" options={{ title: 'Recipe' }} />
              <Stack.Screen name="my-foods" options={{ title: 'My foods & recipes' }} />
            </Stack>
            <DialogHost />
          </ProfileProvider>
        </AppLockGate>
      </SettingsProvider>
    </SQLiteProvider>
  );
}
