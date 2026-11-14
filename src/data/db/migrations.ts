import type { SQLiteDatabase } from 'expo-sqlite';
import { STARTER_FOODS } from '../seed/starterFoods';

/**
 * Local-first schema. Every user-owned row carries id (uuid), user_id, updated_at and deleted_at
 * (soft delete) so the optional Supabase sync (Phase 3) can push/pull by updated_at.
 */
const MIGRATIONS: ((db: SQLiteDatabase) => Promise<void>)[] = [
  // v1 — core tracker
  async (db) => {
    await db.execAsync(`
      CREATE TABLE profile (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        sex TEXT NOT NULL,
        age INTEGER NOT NULL,
        height_cm REAL NOT NULL,
        weight_kg REAL NOT NULL,
        target_weight_kg REAL,
        activity_level TEXT NOT NULL,
        goal TEXT NOT NULL,
        diet_type TEXT NOT NULL DEFAULT 'vegetarian',
        high_protein INTEGER NOT NULL DEFAULT 1,
        allergies TEXT NOT NULL DEFAULT '',
        water_goal_ml INTEGER NOT NULL DEFAULT 2500,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE foods (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT,
        source TEXT NOT NULL,            -- bundled | custom | off | usda | recipe
        name TEXT NOT NULL,
        aliases TEXT NOT NULL DEFAULT '',
        brand TEXT,
        barcode TEXT,
        is_veg INTEGER,
        kcal REAL NOT NULL,
        protein REAL NOT NULL DEFAULT 0,
        carbs REAL NOT NULL DEFAULT 0,
        fat REAL NOT NULL DEFAULT 0,
        fiber REAL NOT NULL DEFAULT 0,
        sugar REAL NOT NULL DEFAULT 0,
        sodium REAL NOT NULL DEFAULT 0,
        cholesterol REAL NOT NULL DEFAULT 0,
        micros_json TEXT,
        servings_json TEXT NOT NULL DEFAULT '[]',
        is_favorite INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE INDEX foods_name ON foods(name);
      CREATE INDEX foods_barcode ON foods(barcode);

      CREATE TABLE food_logs (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        date TEXT NOT NULL,
        meal TEXT NOT NULL,
        food_id TEXT NOT NULL,
        food_name TEXT NOT NULL,
        quantity REAL NOT NULL,
        unit TEXT NOT NULL,
        grams REAL NOT NULL,
        kcal REAL NOT NULL,
        protein REAL NOT NULL,
        carbs REAL NOT NULL,
        fat REAL NOT NULL,
        fiber REAL NOT NULL,
        sugar REAL NOT NULL,
        sodium REAL NOT NULL,
        cholesterol REAL NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE INDEX food_logs_date ON food_logs(date);

      CREATE TABLE water_logs (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        date TEXT NOT NULL,
        ml INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE INDEX water_logs_date ON water_logs(date);

      CREATE TABLE weight_logs (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        date TEXT NOT NULL,
        weight_kg REAL NOT NULL,
        note TEXT,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE INDEX weight_logs_date ON weight_logs(date);

      CREATE TABLE settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);

    const now = new Date().toISOString();
    for (const [id, name, aliases, kcal, protein, carbs, fat, fiber, sugar, sodium, servings] of STARTER_FOODS) {
      await db.runAsync(
        `INSERT INTO foods (id, source, name, aliases, is_veg, kcal, protein, carbs, fat, fiber, sugar, sodium, servings_json, updated_at)
         VALUES (?, 'bundled', ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        `seed:${id}`, name, aliases, kcal, protein, carbs, fat, fiber, sugar, sodium, JSON.stringify(servings), now,
      );
    }
  },
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    await db.withTransactionAsync(() => MIGRATIONS[version](db));
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}
