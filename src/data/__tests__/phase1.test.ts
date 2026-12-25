import { migrate } from '../db/migrations';
import { SEED_HASH } from '../db/seed';
import { STARTER_FOODS } from '../seed/starterFoods';
import { exportAll, exportFoodLogCsv, importAll, parseBackup } from '../repos/backupRepo';
import {
  addPhoto,
  deleteMeasurement,
  listPhotos,
  measurementHistory,
  saveMeasurements,
} from '../repos/bodyRepo';
import {
  cacheRemoteFood,
  createFood,
  deleteFood,
  getFood,
  getFoodByBarcode,
  myFoods,
  searchFoods,
  toggleFavorite,
  toFtsQuery,
} from '../repos/foodRepo';
import { logsForDate, saveLog } from '../repos/logRepo';
import { getProfile, saveProfile } from '../repos/profileRepo';
import { getRecipe, saveRecipe } from '../repos/recipeRepo';
import { DEFAULT_SETTINGS, getSettings, setSettings } from '../repos/settingsRepo';
import { createTestDb } from '../../test/nodeSqlite';
import { ZERO_NUTRIENTS } from '../../domain/nutrition';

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

describe('bundled food data', () => {
  it('has unique ids and sane values', () => {
    const ids = new Set(STARTER_FOODS.map((f) => f.id));
    expect(ids.size).toBe(STARTER_FOODS.length);
    expect(STARTER_FOODS.length).toBeGreaterThan(200);
    for (const f of STARTER_FOODS) {
      expect(f.kcal).toBeGreaterThanOrEqual(0);
      // energy from macros should roughly match stated kcal (allowing fibre/rounding/alcohol-free foods)
      const fromMacros = f.protein * 4 + f.carbs * 4 + f.fat * 9;
      if (f.kcal > 50) expect(Math.abs(fromMacros - f.kcal) / f.kcal).toBeLessThan(0.3);
      expect(f.servings.every((s) => s.grams > 0)).toBe(true);
    }
  });
});

describe('migration v2 + search', () => {
  it('builds the FTS index', async () => {
    const { db } = await setup();
    const t = await db.getFirstAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE name = 'foods_fts'");
    expect(t?.name).toBe('foods_fts');
  });

  it('builds safe FTS queries', () => {
    expect(toFtsQuery('Dal  tad"ka*')).toBe('"dal"* "tadka"*');
    expect(toFtsQuery('  ')).toBe('');
  });

  it('prefix-matches names and aliases, ranking name prefix first', async () => {
    const { db } = await setup();
    expect((await searchFoods(db, 'pan'))[0].name.toLowerCase().startsWith('pan')).toBe(true);
    expect((await searchFoods(db, 'arhar')).map((f) => f.id)).toContain('seed:dal_tadka');
    expect((await searchFoods(db, 'kela'))[0].id).toBe('seed:banana');
    expect((await searchFoods(db, 'masala dos'))[0].id).toBe('seed:masala_dosa');
  });

  it('filters by diet', async () => {
    const { db } = await setup();
    const veg = await searchFoods(db, 'curry', { dietTags: ['vegan', 'veg'] });
    expect(veg.some((f) => f.dietTag === 'nonveg' || f.dietTag === 'egg')).toBe(false);
    const all = await searchFoods(db, 'curry');
    expect(all.some((f) => f.dietTag === 'nonveg')).toBe(true);
  });

  it('keeps the index in sync on insert, rename and delete', async () => {
    const { db, userId } = await setup();
    const id = await createFood(db, userId, { name: 'Xyloquib', per100g: { ...ZERO_NUTRIENTS, kcal: 150 }, servings: [] });
    expect((await searchFoods(db, 'xyloquib'))[0]?.id).toBe(id);
    await db.runAsync("UPDATE foods SET name = 'Vrumbeth' WHERE id = ?", id);
    expect(await searchFoods(db, 'xyloquib')).toHaveLength(0);
    expect((await searchFoods(db, 'vrumbeth'))[0]?.id).toBe(id);
    await deleteFood(db, id);
    expect(await searchFoods(db, 'vrumbeth')).toHaveLength(0);
  });

  it('re-seeds when the dataset changes but keeps favorites', async () => {
    const { db } = await setup();
    await toggleFavorite(db, 'seed:roti', true);
    await db.runAsync("UPDATE foods SET kcal = 1 WHERE id = 'seed:roti'");
    await db.runAsync("UPDATE settings SET value = 'old' WHERE key = 'seed_hash'");
    await migrate(db);
    const roti = await getFood(db, 'seed:roti');
    expect(roti?.per100g.kcal).toBe(264);
    expect(roti?.isFavorite).toBe(true);
    const h = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'seed_hash'");
    expect(h?.value).toBe(SEED_HASH);
  });

  it('caches online foods idempotently and finds them by barcode', async () => {
    const { db } = await setup();
    const input = { name: 'Amul Malai Paneer', brand: 'Amul', barcode: '8901262180146', per100g: { ...ZERO_NUTRIENTS, kcal: 312, protein: 20 }, servings: [] };
    const a = await cacheRemoteFood(db, 'off', '8901262180146', input);
    const b = await cacheRemoteFood(db, 'off', '8901262180146', { ...input, name: 'Amul Malai Paneer 200g' });
    expect(a.id).toBe('off:8901262180146');
    expect(b.name).toBe('Amul Malai Paneer 200g');
    expect((await getFoodByBarcode(db, '8901262180146'))?.id).toBe(a.id);
    expect((await searchFoods(db, 'amul'))[0].id).toBe(a.id);
  });
});

describe('recipes repo', () => {
  it('saves a recipe as a loggable food and reloads it for editing', async () => {
    const { db, userId } = await setup();
    const rajma = (await getFood(db, 'seed:rajma_boiled'))!;
    const rice = (await getFood(db, 'seed:rice_white'))!;
    const id = await saveRecipe(db, userId, {
      name: 'Rajma chawal',
      servings: 2,
      ingredients: [
        { food: rajma, quantity: 1, unit: 'katori' },
        { food: rice, quantity: 2, unit: 'katori' },
      ],
    });
    const food = (await getFood(db, id))!;
    expect(food.source).toBe('recipe');
    expect(food.dietTag).toBe('vegan');
    expect(food.servings[0]).toEqual({ name: 'serving', grams: 200 });
    // 100 g rajma (127) + 300 g rice (390) = 517 kcal over 400 g
    expect(food.per100g.kcal).toBeCloseTo(129.25);

    const loaded = (await getRecipe(db, id))!;
    expect(loaded.input.ingredients.map((i) => i.food.id)).toEqual([rajma.id, rice.id]);
    expect(loaded.input.cookedWeightGrams).toBeNull();

    // edit: add cooked weight and an egg → recipe becomes egg-tagged
    const egg = (await getFood(db, 'seed:egg_boiled'))!;
    await saveRecipe(db, userId, { ...loaded.input, cookedWeightGrams: 500, ingredients: [...loaded.input.ingredients, { food: egg, quantity: 1, unit: 'piece' }] }, id);
    const edited = (await getFood(db, id))!;
    expect(edited.dietTag).toBe('egg');
    expect(edited.servings[0].grams).toBe(250);
    expect((await getRecipe(db, id))!.input.ingredients).toHaveLength(3);
    expect((await myFoods(db)).map((f) => f.id)).toContain(id);
  });
});

describe('body measurements & photos', () => {
  it('stores one measurement entry per day', async () => {
    const { db, userId } = await setup();
    const m = { waistCm: 90, chestCm: null, hipsCm: null, armCm: 33, thighCm: null, neckCm: null, bodyFatPct: null };
    await saveMeasurements(db, userId, '2026-11-01', m);
    await saveMeasurements(db, userId, '2026-11-14', m);
    await saveMeasurements(db, userId, '2026-11-14', { ...m, waistCm: 88 });
    const h = await measurementHistory(db);
    expect(h.map((e) => e.waistCm)).toEqual([88, 90]);
    expect(h[0].chestCm).toBeNull();
    await deleteMeasurement(db, h[0].id);
    expect(await measurementHistory(db)).toHaveLength(1);
  });

  it('lists photos newest first', async () => {
    const { db, userId } = await setup();
    await addPhoto(db, userId, '2026-10-01', 'file:///a.jpg');
    await addPhoto(db, userId, '2026-11-01', 'file:///b.jpg');
    expect((await listPhotos(db)).map((p) => p.uri)).toEqual(['file:///b.jpg', 'file:///a.jpg']);
  });
});

describe('settings', () => {
  it('returns defaults and persists typed values', async () => {
    const { db } = await setup();
    expect(await getSettings(db)).toEqual(DEFAULT_SETTINGS);
    await setSettings(db, { showAllDiets: true, usdaApiKey: 'abc', waterReminderEveryHours: 3 });
    const s = await getSettings(db);
    expect(s.showAllDiets).toBe(true);
    expect(s.usdaApiKey).toBe('abc');
    expect(s.waterReminderEveryHours).toBe(3);
  });
});

describe('backup round-trip', () => {
  it('exports, validates and restores into a fresh database', async () => {
    const { db, userId } = await setup();
    const roti = (await getFood(db, 'seed:roti'))!;
    await toggleFavorite(db, roti.id, true);
    const custom = await createFood(db, userId, { name: 'Protein bar', per100g: { ...ZERO_NUTRIENTS, kcal: 380 }, servings: [{ name: 'bar', grams: 60 }] });
    await saveLog(db, userId, { date: '2026-11-14', meal: 'lunch', food: roti, quantity: 2, unit: 'roti' });
    await saveMeasurements(db, userId, '2026-11-14', { waistCm: 88, chestCm: null, hipsCm: null, armCm: null, thighCm: null, neckCm: null, bodyFatPct: null });
    await setSettings(db, { showAllDiets: true });

    const text = JSON.stringify(await exportAll(db));
    const csv = await exportFoodLogCsv(db);
    expect(csv.split('\n')[1]).toMatch(/^2026-11-14,lunch,Roti \/ Chapati \(plain\),2,roti,80,211\.2,/);

    const fresh = createTestDb();
    await migrate(fresh);
    await saveProfile(fresh, { ...PROFILE, name: 'Someone else' });
    await importAll(fresh, parseBackup(text));

    expect((await getProfile(fresh))?.name).toBe('Me');
    expect(await logsForDate(fresh, '2026-11-14')).toHaveLength(1);
    expect((await getFood(fresh, custom))?.servings).toEqual([{ name: 'bar', grams: 60 }]);
    expect((await getFood(fresh, 'seed:roti'))?.isFavorite).toBe(true);
    expect((await searchFoods(fresh, 'protein bar'))[0]?.id).toBe(custom); // FTS index updated
    expect((await getSettings(fresh)).showAllDiets).toBe(true);
    expect(await measurementHistory(fresh)).toHaveLength(1);
  });

  it('rejects invalid files', () => {
    expect(() => parseBackup('nope')).toThrow('not valid JSON');
    expect(() => parseBackup('{"app":"other"}')).toThrow('not a DietTracker backup');
    expect(() => parseBackup(JSON.stringify({ app: 'diettracker', schemaVersion: 999, data: {} }))).toThrow('newer version');
  });
});
