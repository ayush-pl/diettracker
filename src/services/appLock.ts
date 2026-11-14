import * as LocalAuthentication from 'expo-local-authentication';

/** True if the phone has a fingerprint/face sensor or a screen lock we can use. */
export async function canUseAppLock(): Promise<boolean> {
  const [hw, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
  if (hw && enrolled) return true;
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return level !== LocalAuthentication.SecurityLevel.NONE;
}

export async function unlock(): Promise<boolean> {
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Unlock DietTracker',
    cancelLabel: 'Cancel',
    disableDeviceFallback: false,
  });
  return res.success;
}
