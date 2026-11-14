import { migrate, SCHEMA_VERSION } from '../db/migrations';
import { addWater, logWeight, undoLastWater, waterForDate, weightHistory } from '../repos/bodyRepo';
import { deleteAllData, exportAll } from '../repos/backupRepo';
import { createFood, getFood, recentFoods, searchFoods, toggleFavorite } from '../repos/foodRepo';
import { copyMeal, deleteLog, duplicateLog, logsForDate, saveLog } from '../repos/logRepo';
import { getProfile, saveProfile } from '../repos/profileRepo';
import { createTestDb } from '../../test/nodeSqlite';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

const PROFILE = {
  name: 'Me',
  sex: 'male' as const,
  age: 30,
  heightCm: 175,
  weightKg: 80,
  targetWeightKg: 72,
  activityLevel: 'moderate' as const,
  goal: 'recomp' as const,
  dietType: 'vegetarian' as const,
  highProtein: true,
  allergies: '',
  waterGoalMl: 2750,
};

async function setup() {
  const db = createTestDb();
  await migrate(db);
  const profile = await saveProfile(db, PROFILE);
  return { db, userId: profile.id };
}

describe('repositories (real SQL on in-memory SQLite)', () => {
  it('migrates idempotently and seeds starter foods', async () => {
    const db = createTestDb();
    await migrate(db);
    await migrate(db);
    const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(v?.user_version).toBe(SCHEMA_VERSION);
    const n = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM foods');
    expect(n!.n).toBeGreaterThan(40);
  });

  it('upserts the single local profile', async () => {
    const { db, userId } = await setup();
    await saveProfile(db, { ...PROFILE, weightKg: 79 });
    const p = await getProfile(db);
    expect(p?.id).toBe(userId);
    expect(p?.weightKg).toBe(79);
    expect(p?.highProtein).toBe(true);
  });

  it('searches by name and alias, multi-word', async () => {
    const { db } = await setup();
    expect((await searchFoods(db, 'paneer')).map((f) => f.id)).toContain('seed:paneer');
    expect((await searchFoods(db, 'arhar'))[0].id).toBe('seed:dal_tadka');
    expect((await searchFoods(db, 'masala dosa'))[0].id).toBe('seed:masala_dosa');
    expect(await searchFoods(db, '   ')).toEqual([]);
  });

  it('logs food in Indian units with a nutrient snapshot, edits, duplicates and deletes', async () => {
    const { db, userId } = await setup();
    const roti = (await getFood(db, 'seed:roti'))!;
    const id = await saveLog(db, userId, { date: '2026-11-14', meal: 'lunch', food: roti, quantity: 2, unit: 'roti' });
    let logs = await logsForDate(db, '2026-11-14');
    expect(logs).toHaveLength(1);
    expect(logs[0].grams).toBe(80);
    expect(logs[0].kcal).toBeCloseTo(211.2);

    await saveLog(db, userId, { date: '2026-11-14', meal: 'lunch', food: roti, quantity: 3, unit: 'roti' }, id);
    logs = await logsForDate(db, '2026-11-14');
    expect(logs).toHaveLength(1);
    expect(logs[0].quantity).toBe(3);

    await duplicateLog(db, id, '2026-11-15');
    expect(await logsForDate(db, '2026-11-15')).toHaveLength(1);

    await copyMeal(db, '2026-11-14', 'lunch', '2026-11-16');
    expect((await logsForDate(db, '2026-11-16'))[0].meal).toBe('lunch');

    await deleteLog(db, id);
    expect(await logsForDate(db, '2026-11-14')).toHaveLength(0);
    expect((await recentFoods(db)).map((f) => f.id)).toContain('seed:roti');
  });

  it('creates custom foods that rank in search, and favorites', async () => {
    const { db, userId } = await setup();
    const id = await createFood(db, userId, {
      name: 'Besan Ladoo (home)',
      per100g: { kcal: 480, protein: 10, carbs: 50, fat: 27, fiber: 3, sugar: 30, sodium: 10, cholesterol: 20 },
      servings: [{ name: 'piece', grams: 35 }],
    });
    const found = await searchFoods(db, 'ladoo');
    expect(found[0].id).toBe(id);
    expect(found[0].servings).toEqual([{ name: 'piece', grams: 35 }]);
    await toggleFavorite(db, id, true);
    expect((await getFood(db, id))?.isFavorite).toBe(true);
  });

  it('tracks water with undo', async () => {
    const { db, userId } = await setup();
    await addWater(db, userId, '2026-11-14', 250);
    await addWater(db, userId, '2026-11-14', 500);
    expect(await waterForDate(db, '2026-11-14')).toBe(750);
    await undoLastWater(db, '2026-11-14');
    expect(await waterForDate(db, '2026-11-14')).toBe(250);
  });

  it('keeps one weigh-in per day and syncs profile weight to the latest', async () => {
    const { db, userId } = await setup();
    await logWeight(db, userId, '2026-11-10', 80);
    await logWeight(db, userId, '2026-11-14', 79.4);
    await logWeight(db, userId, '2026-11-14', 79.2);
    const h = await weightHistory(db);
    expect(h.map((e) => e.weightKg)).toEqual([79.2, 80]);
    expect((await getProfile(db))?.weightKg).toBe(79.2);
  });

  it('exports and wipes personal data but keeps bundled foods', async () => {
    const { db, userId } = await setup();
    const roti = (await getFood(db, 'seed:roti'))!;
    await saveLog(db, userId, { date: '2026-11-14', meal: 'dinner', food: roti, quantity: 1, unit: 'roti' });
    const backup = await exportAll(db);
    expect(backup.data.food_logs).toHaveLength(1);
    expect(backup.data.profile).toHaveLength(1);

    await deleteAllData(db);
    expect(await getProfile(db)).toBeNull();
    expect(await logsForDate(db, '2026-11-14')).toHaveLength(0);
    expect(await getFood(db, 'seed:roti')).not.toBeNull();
  });
});
