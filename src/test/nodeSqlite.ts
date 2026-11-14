/**
 * Minimal adapter exposing the subset of expo-sqlite's async API our repos use,
 * backed by Node's built-in SQLite so the real SQL can be tested in Jest.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite');

type Params = unknown[];
const flat = (params: Params) => (params.length === 1 && Array.isArray(params[0]) ? params[0] : params);
const plain = <T>(row: unknown) => (row ? ({ ...(row as object) } as T) : null);

export function createTestDb(): SQLiteDatabase {
  const db = new DatabaseSync(':memory:');
  const adapter = {
    async execAsync(sql: string) {
      db.exec(sql);
    },
    async runAsync(sql: string, ...params: Params) {
      const r = db.prepare(sql).run(...flat(params));
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    async getFirstAsync<T>(sql: string, ...params: Params) {
      return plain<T>(db.prepare(sql).get(...flat(params)));
    },
    async getAllAsync<T>(sql: string, ...params: Params) {
      return db.prepare(sql).all(...flat(params)).map((r: unknown) => plain<T>(r) as T);
    },
    async withTransactionAsync(task: () => Promise<void>) {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return adapter as unknown as SQLiteDatabase;
}
