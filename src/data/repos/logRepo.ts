import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { scaleNutrients } from '../../domain/nutrition';
import type { MealType, Nutrients } from '../../domain/types';
import { toGrams } from '../../domain/units';
import type { Food } from './foodRepo';

export interface FoodLog extends Nutrients {
  id: string;
  date: string;
  meal: MealType;
  foodId: string;
  foodName: string;
  quantity: number;
  unit: string;
  grams: number;
}

interface LogRow extends Nutrients {
  id: string;
  date: string;
  meal: MealType;
  food_id: string;
  food_name: string;
  quantity: number;
  unit: string;
  grams: number;
}

const fromRow = (r: LogRow): FoodLog => ({
  id: r.id,
  date: r.date,
  meal: r.meal,
  foodId: r.food_id,
  foodName: r.food_name,
  quantity: r.quantity,
  unit: r.unit,
  grams: r.grams,
  kcal: r.kcal,
  protein: r.protein,
  carbs: r.carbs,
  fat: r.fat,
  fiber: r.fiber,
  sugar: r.sugar,
  sodium: r.sodium,
  cholesterol: r.cholesterol,
});

export async function logsForDate(db: SQLiteDatabase, date: string): Promise<FoodLog[]> {
  const rows = await db.getAllAsync<LogRow>(
    'SELECT * FROM food_logs WHERE date = ? AND deleted_at IS NULL ORDER BY created_at, rowid',
    date,
  );
  return rows.map(fromRow);
}

export async function getLog(db: SQLiteDatabase, id: string): Promise<FoodLog | null> {
  const row = await db.getFirstAsync<LogRow>('SELECT * FROM food_logs WHERE id = ?', id);
  return row ? fromRow(row) : null;
}

export interface LogInput {
  date: string;
  meal: MealType;
  food: Food;
  quantity: number;
  unit: string;
}

/** Compute the nutrient snapshot stored on a log row (so later food edits don't rewrite history). */
export function computeLog(input: LogInput) {
  const grams = toGrams(input.quantity, input.unit, input.food.servings);
  return { grams, nutrients: scaleNutrients(input.food.per100g, grams) };
}

/** Insert a new log, or update `id` if given. */
export async function saveLog(db: SQLiteDatabase, userId: string, input: LogInput, id?: string): Promise<string> {
  const { grams, nutrients: n } = computeLog(input);
  const now = new Date().toISOString();
  const logId = id ?? randomUUID();
  await db.runAsync(
    `INSERT INTO food_logs (id, user_id, date, meal, food_id, food_name, quantity, unit, grams, kcal, protein, carbs,
                            fat, fiber, sugar, sodium, cholesterol, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       date = excluded.date, meal = excluded.meal, food_id = excluded.food_id, food_name = excluded.food_name,
       quantity = excluded.quantity, unit = excluded.unit, grams = excluded.grams, kcal = excluded.kcal,
       protein = excluded.protein, carbs = excluded.carbs, fat = excluded.fat, fiber = excluded.fiber,
       sugar = excluded.sugar, sodium = excluded.sodium, cholesterol = excluded.cholesterol,
       updated_at = excluded.updated_at`,
    logId, userId, input.date, input.meal, input.food.id, input.food.name, input.quantity, input.unit, grams,
    n.kcal, n.protein, n.carbs, n.fat, n.fiber, n.sugar, n.sodium, n.cholesterol, now, now,
  );
  return logId;
}

export async function deleteLog(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync('UPDATE food_logs SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id);
}

/** Copy log rows (keeping their nutrient snapshot) to another date/meal. */
async function copyLogs(db: SQLiteDatabase, where: string, params: string[], date: string, meal?: MealType) {
  const now = new Date().toISOString();
  const rows = await db.getAllAsync<LogRow & { user_id: string }>(
    `SELECT * FROM food_logs WHERE deleted_at IS NULL AND ${where} ORDER BY created_at, rowid`,
    ...params,
  );
  for (const r of rows) {
    await db.runAsync(
      `INSERT INTO food_logs (id, user_id, date, meal, food_id, food_name, quantity, unit, grams, kcal, protein,
                              carbs, fat, fiber, sugar, sodium, cholesterol, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      randomUUID(), r.user_id, date, meal ?? r.meal, r.food_id, r.food_name, r.quantity, r.unit, r.grams,
      r.kcal, r.protein, r.carbs, r.fat, r.fiber, r.sugar, r.sodium, r.cholesterol, now, now,
    );
  }
  return rows.length;
}

export const duplicateLog = (db: SQLiteDatabase, id: string, date: string) =>
  copyLogs(db, 'id = ?', [id], date);

/** e.g. "copy yesterday's breakfast to today" */
export const copyMeal = (db: SQLiteDatabase, fromDate: string, meal: MealType, toDate: string) =>
  copyLogs(db, 'date = ? AND meal = ?', [fromDate, meal], toDate, meal);
