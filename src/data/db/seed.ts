import type { SQLiteDatabase } from 'expo-sqlite';
import { STARTER_FOODS } from '../seed/starterFoods';

/** Cheap stable hash so editing the bundled dataset automatically re-seeds existing installs. */
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export const SEED_HASH = hash(JSON.stringify(STARTER_FOODS));

/**
 * Upsert bundled foods. User-owned state on those rows (favorites) is preserved; bundled foods
 * dropped from the dataset are soft-deleted (old diary entries keep their nutrient snapshot).
 */
export async function seedBundledFoods(db: SQLiteDatabase): Promise<boolean> {
  const current = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'seed_hash'");
  if (current?.value === SEED_HASH) return false;

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const f of STARTER_FOODS) {
      await db.runAsync(
        `INSERT INTO foods (id, source, name, aliases, is_veg, diet_tag, kcal, protein, carbs, fat, fiber, sugar, sodium,
                            servings_json, updated_at)
         VALUES (?, 'bundled', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name, aliases = excluded.aliases, is_veg = excluded.is_veg, diet_tag = excluded.diet_tag,
           kcal = excluded.kcal, protein = excluded.protein, carbs = excluded.carbs, fat = excluded.fat,
           fiber = excluded.fiber, sugar = excluded.sugar, sodium = excluded.sodium,
           servings_json = excluded.servings_json, updated_at = excluded.updated_at, deleted_at = NULL`,
        f.id, f.name, f.aliases, f.tag === 'vegan' || f.tag === 'veg' ? 1 : 0, f.tag,
        f.kcal, f.protein, f.carbs, f.fat, f.fiber, f.sugar, f.sodium, JSON.stringify(f.servings), now,
      );
    }
    const ids = STARTER_FOODS.map((f) => f.id);
    await db.runAsync(
      `UPDATE foods SET deleted_at = ?, updated_at = ?
       WHERE source = 'bundled' AND deleted_at IS NULL AND id NOT IN (${ids.map(() => '?').join(',')})`,
      now, now, ...ids,
    );
    await db.runAsync(
      "INSERT INTO settings (key, value) VALUES ('seed_hash', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      SEED_HASH,
    );
  });
  return true;
}
