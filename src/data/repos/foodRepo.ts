import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import type { DietTag } from '../../domain/diet';
import { DISH_KINDS, type DishEstimate } from '../../domain/estimate';
import { correctKeys, fuzzyScore, nameRank, soundKeys } from '../../domain/fuzzy';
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
  /** Set when the values are an estimate from a rough description of the dish */
  estimate: DishEstimate | null;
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
  estimate_json: string | null;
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
  estimate: parseEstimate(r.estimate_json),
});

function parseEstimate(json: string | null): DishEstimate | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json) as DishEstimate;
    return v && v.kind in DISH_KINDS && Array.isArray(v.ingredients) ? v : null;
  } catch {
    return null;
  }
}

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
  /** Choosing a recipe ingredient: raw foods before finished dishes */
  preferRaw?: boolean;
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
 * Local search, best answer first. Spelling variants ("bindi masala", "chappati") always count as matches; looser
 * typo matches are used only when nothing else fits.
 */
export async function searchFoods(db: SQLiteDatabase, query: string, opts: SearchOptions = {}): Promise<Food[]> {
  const limit = opts.limit ?? 50;
  const q = soundKeys(query);
  const exact = await indexSearch(db, query, { ...opts, limit: 300 });
  if (q.length === 0) return exact.slice(0, limit);

  let similar: Food[] = [];
  let meant = q;
  if (query.trim().length >= 3) {
    const seen = new Set(exact.map((f) => f.id));
    const diet = dietClause(opts.dietTags);
    const names = await db.getAllAsync<{ id: string; name: string; aliases: string }>(
      `SELECT f.id, f.name, f.aliases || ' ' || ifnull(f.brand, '') AS aliases FROM foods f WHERE f.deleted_at IS NULL${diet.sql}`,
      ...diet.params,
    );
    const scored = names
      .filter((f) => !seen.has(f.id))
      .map((f) => ({ id: f.id, ...fuzzyScore(q, soundKeys(f.name), soundKeys(f.aliases)) }));
    let matches = scored.filter((m) => m.sameSound);
    if (matches.length === 0 && exact.length === 0) matches = scored.filter((m) => m.complete);
    // "homemade lauki kofta" should still find lauki kofta when nothing matches every word
    if (matches.length === 0 && exact.length === 0 && q.length > 1) matches = scored.filter((m) => m.score >= q.length * 1.9);
    matches.sort((a, b) => b.score - a.score);
    if (exact.length === 0 && matches[0] && !matches[0].sameSound) {
      const top = names.find((n) => n.id === matches[0].id)!;
      meant = correctKeys(q, [...soundKeys(top.name), ...soundKeys(top.aliases)]);
    }
    similar = await foodsByIds(db, matches.slice(0, 30).map((m) => m.id));
  }

  const rank = (f: Food) => {
    const r = nameRank(meant, f.name, f.aliases);
    // What the user made or starred comes first when its name fits; products they looked up online get a nudge
    const mine = f.isFavorite || f.source === 'custom' || f.source === 'recipe';
    return r - (mine && r <= 3 ? 4 : f.source !== 'bundled' ? 1.5 : 0) - (opts.preferRaw && f.name.includes('(raw') ? 3 : 0);
  };
  return [...exact, ...similar]
    .map((food) => ({ food, rank: rank(food) }))
    .sort((a, b) => a.rank - b.rank) // stable: ties keep the curated order
    .slice(0, limit)
    .map((r) => r.food);
}

/** Indexed search over name + aliases + brand (FTS5, prefix match on every word), or LIKE if FTS is unavailable. */
async function indexSearch(db: SQLiteDatabase, query: string, opts: SearchOptions = {}): Promise<Food[]> {
  const limit = opts.limit ?? 50;
  const fts = toFtsQuery(query);
  if (!fts) return [];
  const words = query.trim().toLowerCase().split(/\s+/);
  const diet = dietClause(opts.dietTags);
  try {
    const rows = await db.getAllAsync<FoodRow>(
      `SELECT f.* FROM foods_fts JOIN foods f ON f.rowid = foods_fts.rowid
       WHERE foods_fts MATCH ? AND f.deleted_at IS NULL${diet.sql}
       ORDER BY f.rowid LIMIT ?`,
      fts, ...diet.params, limit,
    );
    return rows.map(fromRow);
  } catch {
    // Same meaning as the index: every typed word must start a word ("oil" must not find "boiled")
    const text = `(' ' || replace(replace(replace(lower(f.name || ' ' || f.aliases || ' ' || ifnull(f.brand, '')), '(', ' '), '/', ' '), '-', ' '))`;
    const rows = await db.getAllAsync<FoodRow>(
      `SELECT f.* FROM foods f WHERE f.deleted_at IS NULL AND ${words.map(() => `${text} LIKE ?`).join(' AND ')}${diet.sql}
       ORDER BY f.rowid LIMIT ?`,
      ...words.map((w) => `% ${w}%`), ...diet.params, limit,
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

/** Foods for a fixed list of ids, in that order. Missing ones are skipped. */
export async function foodsByIds(db: SQLiteDatabase, ids: string[]): Promise<Food[]> {
  if (ids.length === 0) return [];
  const rows = await db.getAllAsync<FoodRow>(
    `SELECT * FROM foods WHERE deleted_at IS NULL AND id IN (${ids.map(() => '?').join(',')})`,
    ...ids,
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => byId.get(id) ?? []).map(fromRow);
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
  estimate?: DishEstimate | null;
}

/** Insert a food, or update it when `id` is given. */
export async function saveFood(db: SQLiteDatabase, userId: string | null, f: NewFood, id?: string): Promise<string> {
  const foodId = id ?? randomUUID();
  const n = f.per100g;
  const tag = f.dietTag ?? 'veg';
  await db.runAsync(
    `INSERT INTO foods (id, user_id, source, name, aliases, brand, barcode, is_veg, diet_tag, kcal, protein, carbs, fat,
                        fiber, sugar, sodium, cholesterol, servings_json, recipe_yield_g, recipe_servings, estimate_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, aliases = excluded.aliases, brand = excluded.brand, barcode = excluded.barcode,
       is_veg = excluded.is_veg, diet_tag = excluded.diet_tag, kcal = excluded.kcal, protein = excluded.protein,
       carbs = excluded.carbs, fat = excluded.fat, fiber = excluded.fiber, sugar = excluded.sugar,
       sodium = excluded.sodium, cholesterol = excluded.cholesterol, servings_json = excluded.servings_json,
       recipe_yield_g = excluded.recipe_yield_g, recipe_servings = excluded.recipe_servings,
       estimate_json = excluded.estimate_json, updated_at = excluded.updated_at, deleted_at = NULL`,
    foodId, userId, f.source ?? 'custom', f.name.trim(), f.aliases ?? '', f.brand ?? null, f.barcode ?? null,
    tag === 'vegan' || tag === 'veg' ? 1 : 0, tag,
    n.kcal, n.protein, n.carbs, n.fat, n.fiber, n.sugar, n.sodium, n.cholesterol,
    JSON.stringify(f.servings), f.recipeYieldG ?? null, f.recipeServings ?? null,
    f.estimate ? JSON.stringify(f.estimate) : null, new Date().toISOString(),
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
