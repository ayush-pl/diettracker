import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { unlock } from '../services/appLock';
import { Body, Button, Title } from '../ui/components';
import { useColors } from '../ui/theme';
import { useSettings } from './SettingsContext';

/** Re-lock if the app was in the background longer than this. */
const RELOCK_AFTER_MS = 60_000;

/** When app lock is enabled, hides the app behind a fingerprint / screen-lock prompt. */
export function AppLockGate({ children }: { children: ReactNode }) {
  const c = useColors();
  const { settings, loaded } = useSettings();
  const [locked, setLocked] = useState(true);
  const backgroundedAt = useRef<number | null>(null);
  const prompting = useRef(false);

  const tryUnlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    try {
      if (await unlock()) setLocked(false);
    } finally {
      prompting.current = false;
    }
  }, []);

  // First launch: prompt once settings are known
  useEffect(() => {
    if (loaded && settings.appLock && locked) void tryUnlock();
  }, [loaded, settings.appLock, locked, tryUnlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') backgroundedAt.current = Date.now();
      if (state === 'active' && backgroundedAt.current && Date.now() - backgroundedAt.current > RELOCK_AFTER_MS) {
        setLocked(true);
      }
      if (state === 'active') backgroundedAt.current = null;
    });
    return () => sub.remove();
  }, []);

  if (!loaded) return null;
  if (!settings.appLock || !locked) return <>{children}</>;
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 32, backgroundColor: c.bg }}>
      <Title>🔒 DietTracker is locked</Title>
      <Body muted style={{ marginBottom: 24 }}>
        Use your fingerprint, face or screen lock to continue.
      </Body>
      <Button title="Unlock" onPress={tryUnlock} />
    </View>
  );
}
