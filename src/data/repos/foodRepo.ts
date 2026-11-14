import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import type { Nutrients } from '../../domain/types';
import type { Serving } from '../../domain/units';

export type FoodSource = 'bundled' | 'custom' | 'off' | 'usda' | 'recipe';

export interface Food {
  id: string;
  source: FoodSource;
  name: string;
  aliases: string;
  brand: string | null;
  barcode: string | null;
  /** Nutrients per 100 g */
  per100g: Nutrients;
  servings: Serving[];
  isFavorite: boolean;
}

interface FoodRow {
  id: string;
  source: FoodSource;
  name: string;
  aliases: string;
  brand: string | null;
  barcode: string | null;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  cholesterol: number;
  servings_json: string;
  is_favorite: number;
}

const fromRow = (r: FoodRow): Food => ({
  id: r.id,
  source: r.source,
  name: r.name,
  aliases: r.aliases,
  brand: r.brand,
  barcode: r.barcode,
  per100g: {
    kcal: r.kcal,
    protein: r.protein,
    carbs: r.carbs,
    fat: r.fat,
    fiber: r.fiber,
    sugar: r.sugar,
    sodium: r.sodium,
    cholesterol: r.cholesterol,
  },
  servings: safeParse(r.servings_json),
  isFavorite: r.is_favorite === 1,
});

function safeParse(json: string): Serving[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export async function getFood(db: SQLiteDatabase, id: string): Promise<Food | null> {
  const row = await db.getFirstAsync<FoodRow>('SELECT * FROM foods WHERE id = ?', id);
  return row ? fromRow(row) : null;
}

/**
 * Local search over name + aliases. Every word must match somewhere; results that start with
 * the query rank first, then favorites, then custom foods.
 */
export async function searchFoods(db: SQLiteDatabase, query: string, limit = 50): Promise<Food[]> {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const where = words.map(() => `(lower(name) LIKE ? OR lower(aliases) LIKE ? OR lower(ifnull(brand,'')) LIKE ?)`);
  const params: (string | number)[] = words.flatMap((w) => [`%${w}%`, `%${w}%`, `%${w}%`]);
  const rows = await db.getAllAsync<FoodRow>(
    `SELECT * FROM foods WHERE deleted_at IS NULL AND ${where.join(' AND ')}
     ORDER BY (lower(name) LIKE ?) DESC, is_favorite DESC, (source = 'custom') DESC, length(name)
     LIMIT ?`,
    ...params, `${words[0]}%`, limit,
  );
  return rows.map(fromRow);
}

/** Foods most recently logged (distinct), newest first. */
export async function recentFoods(db: SQLiteDatabase, limit = 20): Promise<Food[]> {
  const rows = await db.getAllAsync<FoodRow>(
    `SELECT f.* FROM foods f
     JOIN (SELECT food_id, max(created_at) AS last FROM food_logs WHERE deleted_at IS NULL GROUP BY food_id) l
       ON l.food_id = f.id
     WHERE f.deleted_at IS NULL
     ORDER BY l.last DESC LIMIT ?`,
    limit,
  );
  return rows.map(fromRow);
}

export async function favoriteFoods(db: SQLiteDatabase): Promise<Food[]> {
  const rows = await db.getAllAsync<FoodRow>(
    'SELECT * FROM foods WHERE is_favorite = 1 AND deleted_at IS NULL ORDER BY name',
  );
  return rows.map(fromRow);
}

export async function toggleFavorite(db: SQLiteDatabase, id: string, value: boolean): Promise<void> {
  await db.runAsync(
    'UPDATE foods SET is_favorite = ?, updated_at = ? WHERE id = ?',
    value ? 1 : 0, new Date().toISOString(), id,
  );
}

export interface NewFood {
  name: string;
  brand?: string | null;
  barcode?: string | null;
  per100g: Nutrients;
  servings: Serving[];
  source?: FoodSource;
}

export async function createFood(db: SQLiteDatabase, userId: string, f: NewFood): Promise<string> {
  const id = randomUUID();
  const n = f.per100g;
  await db.runAsync(
    `INSERT INTO foods (id, user_id, source, name, brand, barcode, kcal, protein, carbs, fat, fiber, sugar,
                        sodium, cholesterol, servings_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, userId, f.source ?? 'custom', f.name.trim(), f.brand ?? null, f.barcode ?? null,
    n.kcal, n.protein, n.carbs, n.fat, n.fiber, n.sugar, n.sodium, n.cholesterol,
    JSON.stringify(f.servings), new Date().toISOString(),
  );
  return id;
}
