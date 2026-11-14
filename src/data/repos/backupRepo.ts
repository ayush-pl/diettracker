import type { SQLiteDatabase } from 'expo-sqlite';
import { SCHEMA_VERSION } from '../db/migrations';

const USER_TABLES = ['profile', 'food_logs', 'water_logs', 'weight_logs', 'settings'] as const;

/** Full JSON export of the user's own data (custom foods included, bundled foods excluded). */
export async function exportAll(db: SQLiteDatabase) {
  const data: Record<string, unknown[]> = {};
  for (const t of USER_TABLES) data[t] = await db.getAllAsync(`SELECT * FROM ${t}`);
  data.foods = await db.getAllAsync(`SELECT * FROM foods WHERE source != 'bundled' OR is_favorite = 1`);
  return { app: 'diettracker', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data };
}

/** Permanently wipe all personal data on this device. Bundled foods stay (favorites are reset). */
export async function deleteAllData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const t of USER_TABLES) await db.execAsync(`DELETE FROM ${t}`);
    await db.execAsync(`DELETE FROM foods WHERE source != 'bundled'; UPDATE foods SET is_favorite = 0;`);
  });
}
