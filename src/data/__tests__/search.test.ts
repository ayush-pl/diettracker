import { migrate } from '../db/migrations';
import { exportAll, importAll, parseBackup } from '../repos/backupRepo';
import { getFood, saveFood, searchFoods } from '../repos/foodRepo';
import { saveProfile } from '../repos/profileRepo';
import { createTestDb } from '../../test/nodeSqlite';
import { estimateDish, type DishEstimate } from '../../domain/estimate';

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

const db = createTestDb();
beforeAll(() => migrate(db));
const ids = async (q: string) => (await searchFoods(db, q)).map((f) => f.id.replace('seed:', ''));

describe('searching the way people type', () => {
  it.each([
    ['panner butter masala', 'paneer_butter_masala'],
    ['bindi masala', 'bhindi_masala'],
    ['chaval', 'rice_white'],
    ['tori sabji', 'turai_sabzi'],
    ['rajma chaval', 'rajma_chawal'],
    ['smosa', 'samosa'],
    ['pav baji', 'pav_bhaji'],
    ['dhokala', 'dhokla'],
    ['gulab jamoon', 'gulab_jamun'],
    ['kaddu ki sabji', 'kaddu_sabzi'],
    ['aloo gobhi', 'aloo_gobi'],
    ['chappati', 'roti'],
    ['chapathi', 'roti'],
    ['panner', 'paneer'],
    ['panir', 'paneer'],
    ['dhal', 'dal_fry'],
    ['bhendi', 'bhindi'],
    ['chole bhatore', 'chole_bhature'],
    ['pani poori', 'pani_puri'],
    ['eggs', 'egg_boiled'],
    ['loki', 'lauki_sabzi'],
    ['homemade misal pav', 'misal_pav'],
  ])('"%s" finds %s near the top', async (q, id) => {
    expect((await ids(q)).slice(0, 5)).toContain(id);
  });

  it('keeps exact matches first and returns nothing for nonsense', async () => {
    expect((await ids('dosa'))[0]).toBe('dosa');
    expect(await ids('xqzvkj')).toEqual([]);
  });

  it.each([
    ['rice', 'rice_white'], ['chawal', 'rice_white'], ['chaval', 'rice_white'], ['dahi', 'dahi'], ['curd', 'dahi'], ['milk', 'milk_toned'],
    ['roti', 'roti'], ['chapati', 'roti'], ['dal', 'dal_tadka'], ['atta', 'atta'], ['besan', 'besan'], ['bread', 'bread_white'],
    ['paneer', 'paneer'], ['panner', 'paneer'], ['onion', 'onion'], ['pumpkin', 'pumpkin_raw'], ['raw rice', 'rice_raw'],
    ['egg', 'egg_boiled'], ['macher jhol', 'machher_jhol'], ['poha chivda', 'chivda'], ['banana', 'banana'],
  ])('"%s" gives the plain food first', async (q, id) => {
    expect((await ids(q))[0]).toBe(id);
  });

  it('puts raw foods first when choosing an ingredient', async () => {
    const raw = async (q: string) => (await searchFoods(db, q, { preferRaw: true }))[0].id;
    expect(await raw('rajma')).toBe('seed:rajma_raw');
    expect(await raw('rice')).toBe('seed:rice_raw');
  });

  it('does not pad good results with loose typo matches', async () => {
    expect(await ids('ghee')).not.toContain('ginger');
    expect(await ids('chicken curry')).not.toContain('curry_leaves');
  });

  it('applies the diet filter to similar spellings too', async () => {
    const veg = await searchFoods(db, 'chiken curri', { dietTags: ['vegan', 'veg'] });
    expect(veg.every((f) => f.dietTag === 'vegan' || f.dietTag === 'veg')).toBe(true);
    expect((await ids('chiken curri'))[0]).toBe('chicken_curry');
  });
});

describe('without full-text search (some SQLite builds)', () => {
  const plain = createTestDb();
  beforeAll(async () => {
    await migrate(plain);
    await plain.execAsync('DROP TABLE foods_fts');
  });
  const names = async (q: string) => (await searchFoods(plain, q)).map((f) => f.name);

  it('matches the start of words, not the middle', async () => {
    expect(await names('oil')).toContain('Cooking Oil (any)');
    expect((await names('oil')).join()).not.toMatch(/boiled/i);
    expect((await names('anda')).join()).not.toMatch(/onion/i);
    expect((await names('masala dos'))[0]).toBe('Masala Dosa');
  });
});

describe('estimated dishes', () => {
  const estimate: DishEstimate = { kind: 'gravy', richness: 'rich', ghee: false, ingredients: [{ id: 'paneer', share: 'some' }] };

  it('keep their description for editing, including through a backup', async () => {
    const p = await saveProfile(db, {
      name: '', sex: 'female', age: 30, heightCm: 160, weightKg: 60, targetWeightKg: null, activityLevel: 'light',
      goal: 'maintain', dietType: 'vegetarian', highProtein: false, allergies: '', waterGoalMl: 2000,
    });
    const id = await saveFood(db, p.id, { name: 'Mummy ki sabzi', per100g: estimateDish(estimate), servings: [], estimate });
    expect((await getFood(db, id))?.estimate).toEqual(estimate);
    expect((await getFood(db, 'seed:roti'))?.estimate).toBeNull();

    const fresh = createTestDb();
    await migrate(fresh);
    await importAll(fresh, parseBackup(JSON.stringify(await exportAll(db))));
    expect((await getFood(fresh, id))?.estimate).toEqual(estimate);
  });
});
