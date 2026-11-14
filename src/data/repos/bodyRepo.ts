import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { setProfileWeight } from './profileRepo';

// ---------- Water ----------

export async function waterForDate(db: SQLiteDatabase, date: string): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT sum(ml) AS total FROM water_logs WHERE date = ? AND deleted_at IS NULL',
    date,
  );
  return row?.total ?? 0;
}

export async function addWater(db: SQLiteDatabase, userId: string, date: string, ml: number): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO water_logs (id, user_id, date, ml, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    randomUUID(), userId, date, ml, now, now,
  );
}

/** Undo the most recent water entry for the day. */
export async function undoLastWater(db: SQLiteDatabase, date: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE water_logs SET deleted_at = ?, updated_at = ?
     WHERE id = (SELECT id FROM water_logs WHERE date = ? AND deleted_at IS NULL ORDER BY created_at DESC, rowid DESC LIMIT 1)`,
    now, now, date,
  );
}

// ---------- Weight ----------

export interface WeightEntry {
  id: string;
  date: string;
  weightKg: number;
  note: string | null;
}

export async function weightHistory(db: SQLiteDatabase, limit = 365): Promise<WeightEntry[]> {
  return db.getAllAsync<WeightEntry>(
    `SELECT id, date, weight_kg AS weightKg, note FROM weight_logs
     WHERE deleted_at IS NULL ORDER BY date DESC LIMIT ?`,
    limit,
  );
}

/** One weigh-in per day: logging again on the same date replaces it. */
export async function logWeight(db: SQLiteDatabase, userId: string, date: string, weightKg: number, note?: string) {
  const now = new Date().toISOString();
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM weight_logs WHERE date = ? AND deleted_at IS NULL',
    date,
  );
  if (existing) {
    await db.runAsync(
      'UPDATE weight_logs SET weight_kg = ?, note = ?, updated_at = ? WHERE id = ?',
      weightKg, note ?? null, now, existing.id,
    );
  } else {
    await db.runAsync(
      'INSERT INTO weight_logs (id, user_id, date, weight_kg, note, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      randomUUID(), userId, date, weightKg, note ?? null, now,
    );
  }
  const latest = await db.getFirstAsync<{ weight_kg: number }>(
    'SELECT weight_kg FROM weight_logs WHERE deleted_at IS NULL ORDER BY date DESC LIMIT 1',
  );
  if (latest) await setProfileWeight(db, latest.weight_kg);
}

export async function deleteWeight(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync('UPDATE weight_logs SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id);
}
