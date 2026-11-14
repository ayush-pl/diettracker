import type { SQLiteDatabase } from 'expo-sqlite';
import { toCsv } from '../../domain/csv';
import { SCHEMA_VERSION } from '../db/migrations';

/** Tables wholly owned by the user, in an order safe for re-inserting. */
const USER_TABLES = [
  'profile',
  'food_logs',
  'water_logs',
  'weight_logs',
  'body_measurements',
  'progress_photos',
  'recipe_ingredients',
  'settings',
] as const;

export interface Backup {
  app: 'diettracker';
  schemaVersion: number;
  exportedAt: string;
  data: Record<string, Record<string, unknown>[]>;
}

/** Full export of the user's own data (custom foods, recipes, cached online foods and favorites). */
export async function exportAll(db: SQLiteDatabase): Promise<Backup> {
  const data: Backup['data'] = {};
  for (const t of USER_TABLES) data[t] = await db.getAllAsync(`SELECT * FROM ${t}`);
  data.settings = data.settings.filter((s) => s.key !== 'seed_hash');
  data.foods = await db.getAllAsync(`SELECT * FROM foods WHERE source != 'bundled' OR is_favorite = 1`);
  return { app: 'diettracker', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data };
}

/** Food diary as CSV (one row per entry) for spreadsheets. */
export async function exportFoodLogCsv(db: SQLiteDatabase): Promise<string> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT date, meal, food_name, quantity, unit, grams, kcal, protein, carbs, fat, fiber, sugar, sodium, cholesterol
     FROM food_logs WHERE deleted_at IS NULL ORDER BY date, created_at`,
  );
  return toCsv(rows, [
    'date', 'meal', 'food_name', 'quantity', 'unit', 'grams', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar',
    'sodium', 'cholesterol',
  ]);
}

export function parseBackup(text: string): Backup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  const b = json as Partial<Backup>;
  if (b?.app !== 'diettracker' || typeof b.schemaVersion !== 'number' || typeof b.data !== 'object' || !b.data) {
    throw new Error('This is not a DietTracker backup file.');
  }
  if (b.schemaVersion > SCHEMA_VERSION) {
    throw new Error('This backup was made by a newer version of the app. Please update the app first.');
  }
  if (!Array.isArray(b.data.profile) || b.data.profile.length !== 1) throw new Error('Backup has no profile.');
  return b as Backup;
}

async function columnsOf(db: SQLiteDatabase, table: string): Promise<Set<string>> {
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  return new Set(cols.map((c) => c.name));
}

async function insertRows(db: SQLiteDatabase, table: string, rows: Record<string, unknown>[]) {
  const allowed = await columnsOf(db, table);
  for (const row of rows) {
    // Only known columns: protects against malformed files and allows older backups (missing columns use defaults)
    const keys = Object.keys(row).filter((k) => allowed.has(k));
    if (keys.length === 0) continue;
    await db.runAsync(
      `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
      ...keys.map((k) => row[k] as string | number | null),
    );
  }
}

/** Replace all personal data on this device with the backup's contents. Bundled foods are kept. */
export async function importAll(db: SQLiteDatabase, backup: Backup): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const t of USER_TABLES) await db.runAsync(`DELETE FROM ${t} WHERE ${t === 'settings' ? "key != 'seed_hash'" : '1'}`);
    await db.execAsync(`DELETE FROM foods WHERE source != 'bundled'; UPDATE foods SET is_favorite = 0;`);
    const foods = backup.data.foods ?? [];
    // Bundled foods: only restore the favorite flag (keep this app version's nutrition values).
    for (const f of foods.filter((x) => x.source === 'bundled' && x.is_favorite)) {
      await db.runAsync('UPDATE foods SET is_favorite = 1 WHERE id = ?', String(f.id));
    }
    await insertRows(db, 'foods', foods.filter((x) => x.source !== 'bundled'));
    for (const t of USER_TABLES) {
      const rows = (backup.data[t] ?? []).filter((r) => !(t === 'settings' && r.key === 'seed_hash'));
      await insertRows(db, t, rows);
    }
  });
}

/** Permanently wipe all personal data on this device. Bundled foods stay (favorites are reset). */
export async function deleteAllData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const t of USER_TABLES) await db.execAsync(`DELETE FROM ${t}`);
    await db.execAsync(`DELETE FROM foods WHERE source != 'bundled'; UPDATE foods SET is_favorite = 0;`);
  });
}
