import { STARTER_FOODS } from '../../data/seed/starterFoods';
import { dishName, dishDiet, DISH_INGREDIENTS, DISH_KINDS, estimateDish, estimateRange, type DishEstimate, type DishKind } from '../estimate';

const dish = (kind: DishKind, ids: Record<string, 'little' | 'some' | 'lots'>, extra: Partial<DishEstimate> = {}): DishEstimate => ({
  kind, richness: 'normal', ghee: false, ingredients: Object.entries(ids).map(([id, share]) => ({ id, share })), ...extra,
});
const seed = (id: string) => STARTER_FOODS.find((f) => f.id === `seed:${id}`)!;

describe('dish estimator', () => {
  // The estimate should land near the bundled value for the same dish
  it.each([
    ['aloo_gobi', dish('dry_sabzi', { potato: 'some', cauliflower: 'some' })],
    ['jeera_aloo', dish('dry_sabzi', { potato: 'lots' })],
    ['bhindi', dish('dry_sabzi', { okra: 'lots', onion_tomato: 'little' })],
    ['matar_paneer', dish('gravy', { paneer: 'some', peas: 'some' })],
    ['chole', dish('gravy', { chickpeas: 'lots' })],
    ['rajma', dish('gravy', { rajma: 'lots' })],
    ['dal_tadka', dish('dal', { dal: 'lots' })],
    ['veg_pulao', dish('rice', { mixed_veg: 'some' })],
    ['aloo_paratha', dish('paratha', { potato: 'lots' })],
    ['pakora', dish('fried', { mixed_veg: 'some' })],
    ['chicken_curry', dish('gravy', { chicken: 'lots' })],
    ['egg_curry', dish('gravy', { egg: 'lots' })],
    ['raita', dish('salad', { curd: 'lots', cucumber: 'little' })],
    ['suji_halwa', dish('sweet', { suji: 'lots' }, { ghee: true })],
    ['kheer', dish('sweet', { milk: 'lots', rice: 'little' })],
  ] as const)('is within 30%% of the known value for %s', (id, d) => {
    const got = estimateDish(d).kcal;
    expect(Math.abs(got - seed(id).kcal) / seed(id).kcal).toBeLessThan(0.3);
  });

  it('gets heavier with more oil and works with no ingredients at all', () => {
    const at = (richness: DishEstimate['richness']) => estimateDish(dish('gravy', {}, { richness })).kcal;
    expect(at('none')).toBeGreaterThan(20);
    expect(at('none')).toBeLessThan(at('light'));
    expect(at('light')).toBeLessThan(at('normal'));
    expect(at('normal')).toBeLessThan(at('rich'));
  });

  it('never exceeds 100 g of macros in 100 g, whatever is chosen', () => {
    for (const kind of Object.keys(DISH_KINDS) as DishKind[])
      for (const id of Object.keys(DISH_INGREDIENTS)) {
        const v = estimateDish(dish(kind, { [id]: 'lots' }, { richness: 'rich' }));
        expect(v.protein + v.carbs + v.fat).toBeLessThan(100);
      }
  });

  it('names a dish from its ingredients', () => {
    expect(dishName('dry_sabzi', ['potato', 'cauliflower'])).toBe('Aloo gobi sabzi');
    expect(dishName('dal', ['dal'])).toBe('Dal');
    expect(dishName('gravy', [])).toBe('Home curry');
  });

  it('derives the diet marker and a range', () => {
    expect(dishDiet(dish('gravy', { potato: 'some' }))).toBe('vegan');
    expect(dishDiet(dish('gravy', { potato: 'some' }, { ghee: true }))).toBe('veg');
    expect(dishDiet(dish('gravy', { paneer: 'some', egg: 'little' }))).toBe('egg');
    expect(estimateRange(200)).toEqual([160, 240]);
  });
});
