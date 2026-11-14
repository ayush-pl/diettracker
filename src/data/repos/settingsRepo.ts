import type { SQLiteDatabase } from 'expo-sqlite';

/** Typed app preferences stored in the `settings` key/value table. */
export interface AppSettings {
  showAllDiets: boolean;
  usdaApiKey: string;
  onlineSearch: boolean;
  waterReminders: boolean;
  waterReminderStartHour: number;
  waterReminderEndHour: number;
  waterReminderEveryHours: number;
  appLock: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  showAllDiets: false,
  usdaApiKey: '',
  onlineSearch: true,
  waterReminders: false,
  waterReminderStartHour: 9,
  waterReminderEndHour: 21,
  waterReminderEveryHours: 2,
  appLock: false,
};

const PREFIX = 'pref.';

export async function getSettings(db: SQLiteDatabase): Promise<AppSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    `SELECT key, value FROM settings WHERE key LIKE '${PREFIX}%'`,
  );
  const out: AppSettings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    const k = r.key.slice(PREFIX.length) as keyof AppSettings;
    if (!(k in DEFAULT_SETTINGS)) continue;
    try {
      const v = JSON.parse(r.value);
      if (typeof v === typeof DEFAULT_SETTINGS[k]) (out as unknown as Record<string, unknown>)[k] = v;
    } catch {
      // ignore corrupt values, keep default
    }
  }
  return out;
}

export async function setSettings(db: SQLiteDatabase, patch: Partial<AppSettings>): Promise<void> {
  for (const [k, v] of Object.entries(patch)) {
    await db.runAsync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      PREFIX + k, JSON.stringify(v),
    );
  }
}
