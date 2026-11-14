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

// ---------- Body measurements ----------

export interface Measurements {
  waistCm: number | null;
  chestCm: number | null;
  hipsCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  neckCm: number | null;
  bodyFatPct: number | null;
}

export interface MeasurementEntry extends Measurements {
  id: string;
  date: string;
}

export const MEASUREMENT_FIELDS: { key: keyof Measurements; label: string; unit: string }[] = [
  { key: 'waistCm', label: 'Waist', unit: 'cm' },
  { key: 'chestCm', label: 'Chest', unit: 'cm' },
  { key: 'hipsCm', label: 'Hips', unit: 'cm' },
  { key: 'armCm', label: 'Arm', unit: 'cm' },
  { key: 'thighCm', label: 'Thigh', unit: 'cm' },
  { key: 'neckCm', label: 'Neck', unit: 'cm' },
  { key: 'bodyFatPct', label: 'Body fat', unit: '%' },
];

export async function measurementHistory(db: SQLiteDatabase, limit = 100): Promise<MeasurementEntry[]> {
  return db.getAllAsync<MeasurementEntry>(
    `SELECT id, date, waist_cm AS waistCm, chest_cm AS chestCm, hips_cm AS hipsCm, arm_cm AS armCm,
            thigh_cm AS thighCm, neck_cm AS neckCm, body_fat_pct AS bodyFatPct
     FROM body_measurements WHERE deleted_at IS NULL ORDER BY date DESC LIMIT ?`,
    limit,
  );
}

/** One entry per day; saving again on the same date replaces it. */
export async function saveMeasurements(db: SQLiteDatabase, userId: string, date: string, m: Measurements) {
  const now = new Date().toISOString();
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM body_measurements WHERE date = ? AND deleted_at IS NULL',
    date,
  );
  const values = [m.waistCm, m.chestCm, m.hipsCm, m.armCm, m.thighCm, m.neckCm, m.bodyFatPct];
  if (existing) {
    await db.runAsync(
      `UPDATE body_measurements SET waist_cm = ?, chest_cm = ?, hips_cm = ?, arm_cm = ?, thigh_cm = ?, neck_cm = ?,
         body_fat_pct = ?, updated_at = ? WHERE id = ?`,
      ...values, now, existing.id,
    );
  } else {
    await db.runAsync(
      `INSERT INTO body_measurements (id, user_id, date, waist_cm, chest_cm, hips_cm, arm_cm, thigh_cm, neck_cm,
         body_fat_pct, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      randomUUID(), userId, date, ...values, now,
    );
  }
}

export async function deleteMeasurement(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync('UPDATE body_measurements SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id);
}

// ---------- Progress photos ----------

export interface ProgressPhoto {
  id: string;
  date: string;
  uri: string;
  note: string | null;
}

export async function listPhotos(db: SQLiteDatabase): Promise<ProgressPhoto[]> {
  return db.getAllAsync<ProgressPhoto>(
    'SELECT id, date, uri, note FROM progress_photos WHERE deleted_at IS NULL ORDER BY date DESC, created_at DESC',
  );
}

export async function addPhoto(db: SQLiteDatabase, userId: string, date: string, uri: string, note?: string) {
  const now = new Date().toISOString();
  const id = randomUUID();
  await db.runAsync(
    'INSERT INTO progress_photos (id, user_id, date, uri, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    id, userId, date, uri, note ?? null, now, now,
  );
  return id;
}

export async function deletePhoto(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync('UPDATE progress_photos SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id);
}
