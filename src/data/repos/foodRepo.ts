import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import type { DietTag } from '../../domain/diet';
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
  dietTag: DietTag;
  /** Nutrients per 100 g */
  per100g: Nutrients;
  servings: Serving[];
  isFavorite: boolean;
  recipeYieldG: number | null;
  recipeServings: number | null;
}

interface FoodRow {
  id: string;
  source: FoodSource;
  name: string;
  aliases: string;
  brand: string | null;
  barcode: string | null;
  diet_tag: DietTag;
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
  recipe_yield_g: number | null;
  recipe_servings: number | null;
}

const fromRow = (r: FoodRow): Food => ({
  id: r.id,
  source: r.source,
  name: r.name,
  aliases: r.aliases,
  brand: r.brand,
  barcode: r.barcode,
  dietTag: r.diet_tag,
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
  recipeYieldG: r.recipe_yield_g,
  recipeServings: r.recipe_servings,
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

export async function getFoodByBarcode(db: SQLiteDatabase, barcode: string): Promise<Food | null> {
  const row = await db.getFirstAsync<FoodRow>(
    'SELECT * FROM foods WHERE barcode = ? AND deleted_at IS NULL ORDER BY (source = \'custom\') DESC LIMIT 1',
    barcode,
  );
  return row ? fromRow(row) : null;
}

export interface SearchOptions {
  limit?: number;
  /** Restrict to these diet tags (null/undefined = all). */
  dietTags?: DietTag[] | null;
}

const dietClause = (tags?: DietTag[] | null) =>
  tags && tags.length ? { sql: ` AND f.diet_tag IN (${tags.map(() => '?').join(',')})`, params: tags } : { sql: '', params: [] };

/** Turn user input into a safe FTS5 prefix query: `dal tad` -> `"dal"* "tad"*`. */
export function toFtsQuery(query: string): string {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/["*^():]/g, ''))
    .filter(Boolean)
    .map((w) => `"${w}"*`)
    .join(' ');
}

/**
 * Local search over name + aliases + brand. Uses the FTS5 index (prefix match on every word),
 * falling back to LIKE if FTS is unavailable. Results whose name starts with the query rank first,
 * then favorites and the user's own foods/recipes.
 */
export async function searchFoods(db: SQLiteDatabase, query: string, opts: SearchOptions = {}): Promise<Food[]> {
  const limit = opts.limit ?? 50;
  const fts = toFtsQuery(query);
  if (!fts) return [];
  const words = query.trim().toLowerCase().split(/\s+/);
  const diet = dietClause(opts.dietTags);
  const rank = `(lower(f.name) LIKE ?) DESC, f.is_favorite DESC, (f.source IN ('custom','recipe')) DESC`;
  try {
    const rows = await db.getAllAsync<FoodRow>(
      `SELECT f.* FROM foods_fts JOIN foods f ON f.rowid = foods_fts.rowid
       WHERE foods_fts MATCH ? AND f.deleted_at IS NULL${diet.sql}
       ORDER BY ${rank}, bm25(foods_fts, 10.0, 3.0, 1.0), length(f.name)
       LIMIT ?`,
      fts, ...diet.params, `${words[0]}%`, limit,
    );
    return rows.map(fromRow);
  } catch {
    const where = words.map(() => `(lower(f.name) LIKE ? OR lower(f.aliases) LIKE ? OR lower(ifnull(f.brand,'')) LIKE ?)`);
    const rows = await db.getAllAsync<FoodRow>(
      `SELECT f.* FROM foods f WHERE f.deleted_at IS NULL AND ${where.join(' AND ')}${diet.sql}
       ORDER BY ${rank}, length(f.name) LIMIT ?`,
      ...words.flatMap((w) => [`%${w}%`, `%${w}%`, `%${w}%`]), ...diet.params, `${words[0]}%`, limit,
    );
    return rows.map(fromRow);
  }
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

/** The user's own custom foods and recipes. */
export async function myFoods(db: SQLiteDatabase): Promise<Food[]> {
  const rows = await db.getAllAsync<FoodRow>(
    "SELECT * FROM foods WHERE source IN ('custom','recipe') AND deleted_at IS NULL ORDER BY updated_at DESC",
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
  aliases?: string;
  brand?: string | null;
  barcode?: string | null;
  per100g: Nutrients;
  servings: Serving[];
  source?: FoodSource;
  dietTag?: DietTag;
  recipeYieldG?: number | null;
  recipeServings?: number | null;
}

/** Insert a food, or update it when `id` is given. */
export async function saveFood(db: SQLiteDatabase, userId: string | null, f: NewFood, id?: string): Promise<string> {
  const foodId = id ?? randomUUID();
  const n = f.per100g;
  const tag = f.dietTag ?? 'veg';
  await db.runAsync(
    `INSERT INTO foods (id, user_id, source, name, aliases, brand, barcode, is_veg, diet_tag, kcal, protein, carbs, fat,
                        fiber, sugar, sodium, cholesterol, servings_json, recipe_yield_g, recipe_servings, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, aliases = excluded.aliases, brand = excluded.brand, barcode = excluded.barcode,
       is_veg = excluded.is_veg, diet_tag = excluded.diet_tag, kcal = excluded.kcal, protein = excluded.protein,
       carbs = excluded.carbs, fat = excluded.fat, fiber = excluded.fiber, sugar = excluded.sugar,
       sodium = excluded.sodium, cholesterol = excluded.cholesterol, servings_json = excluded.servings_json,
       recipe_yield_g = excluded.recipe_yield_g, recipe_servings = excluded.recipe_servings,
       updated_at = excluded.updated_at, deleted_at = NULL`,
    foodId, userId, f.source ?? 'custom', f.name.trim(), f.aliases ?? '', f.brand ?? null, f.barcode ?? null,
    tag === 'vegan' || tag === 'veg' ? 1 : 0, tag,
    n.kcal, n.protein, n.carbs, n.fat, n.fiber, n.sugar, n.sodium, n.cholesterol,
    JSON.stringify(f.servings), f.recipeYieldG ?? null, f.recipeServings ?? null, new Date().toISOString(),
  );
  return foodId;
}

export const createFood = (db: SQLiteDatabase, userId: string, f: NewFood) => saveFood(db, userId, f);

/**
 * Cache a food found online (Open Food Facts / USDA) so it works offline next time.
 * `remoteId` gives a stable local id, so re-selecting the same product updates rather than duplicates.
 */
export async function cacheRemoteFood(
  db: SQLiteDatabase,
  source: 'off' | 'usda',
  remoteId: string,
  f: NewFood,
): Promise<Food> {
  const id = `${source}:${remoteId}`;
  const existing = await getFood(db, id);
  await saveFood(db, null, { ...f, source }, id);
  if (existing?.isFavorite) await toggleFavorite(db, id, true);
  return (await getFood(db, id))!;
}

export async function deleteFood(db: SQLiteDatabase, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.runAsync('UPDATE foods SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id);
}
