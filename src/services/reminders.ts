import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { reminderHours } from '../domain/reminders';

const WATER_PREFIX = 'water-';
const CHANNEL = 'reminders';

let handlerSet = false;
function ensureHandler() {
  if (handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

async function cancelWater() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(WATER_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

/**
 * (Re)schedule daily water reminders. Returns false if notification permission was denied.
 * Pass enabled=false to cancel them.
 */
export async function scheduleWaterReminders(opts: {
  enabled: boolean;
  startHour: number;
  endHour: number;
  everyHours: number;
}): Promise<boolean> {
  ensureHandler();
  await cancelWater();
  if (!opts.enabled) return true;
  if (!(await ensurePermission())) return false;
  for (const hour of reminderHours(opts.startHour, opts.endHour, opts.everyHours)) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${WATER_PREFIX}${hour}`,
      content: { title: 'Time for water 💧', body: 'Have a glass of water and log it in DietTracker.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: CHANNEL },
    });
  }
  return true;
}
