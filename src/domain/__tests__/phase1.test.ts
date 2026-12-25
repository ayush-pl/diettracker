import { toCsv } from '../csv';
import { allowedDietTags, suitsDiet } from '../diet';
import { computeRecipe } from '../recipes';
import { reminderHours } from '../reminders';
import { ZERO_NUTRIENTS } from '../nutrition';

describe('recipes', () => {
  const rajma = { ...ZERO_NUTRIENTS, kcal: 333, protein: 23.6, carbs: 60, fat: 0.8 }; // dry
  const oil = { ...ZERO_NUTRIENTS, kcal: 884, fat: 100 };

  it('spreads totals over cooked weight and servings', () => {
    const r = computeRecipe([{ per100g: rajma, grams: 200 }, { per100g: oil, grams: 20 }], 4, 1100);
    expect(r.totals.kcal).toBeCloseTo(666 + 176.8);
    expect(r.yieldGrams).toBe(1100);
    expect(r.per100g.kcal).toBeCloseTo((842.8 / 1100) * 100);
    expect(r.servingGrams).toBe(275);
    expect(r.perServing.kcal).toBeCloseTo(842.8 / 4);
    expect(r.perServing.protein).toBeCloseTo(47.2 / 4);
  });

  it('falls back to raw weight and validates input', () => {
    expect(computeRecipe([{ per100g: rajma, grams: 200 }], 2).yieldGrams).toBe(200);
    expect(() => computeRecipe([], 2)).toThrow();
    expect(() => computeRecipe([{ per100g: rajma, grams: 100 }], 0)).toThrow();
  });
});

describe('diet filter', () => {
  it('maps diets to visible food tags', () => {
    expect(allowedDietTags('vegetarian')).toEqual(['vegan', 'veg']);
    expect(allowedDietTags('eggetarian')).toEqual(['vegan', 'veg', 'egg']);
    expect(allowedDietTags('vegan')).toEqual(['vegan']);
    expect(allowedDietTags('non_vegetarian')).toBeNull();
    expect(allowedDietTags('vegetarian', true)).toBeNull();
  });
});

it('hides root vegetables, onion and garlic for Jain users', () => {
  const f = (name: string, aliases = '') => ({ name, aliases, dietTag: 'vegan' as const });
  expect(suitsDiet(f('Aloo Gobi', 'potato'), 'jain')).toBe(false);
  expect(suitsDiet(f('Garlic Naan'), 'jain')).toBe(false);
  expect(suitsDiet(f('Bhindi Fry'), 'jain')).toBe(true);
  expect(suitsDiet(f('Plum / Peach', 'aloo bukhara aadu'), 'jain')).toBe(true);
  expect(suitsDiet(f('Aloo Gobi', 'potato'), 'jain', true)).toBe(true);
  expect(suitsDiet(f('Aloo Gobi', 'potato'), 'vegetarian')).toBe(true);
});

describe('reminders', () => {
  it('lists reminder hours inclusive', () => {
    expect(reminderHours(9, 21, 2)).toEqual([9, 11, 13, 15, 17, 19, 21]);
    expect(reminderHours(8, 10, 3)).toEqual([8]);
    expect(reminderHours(10, 9, 1)).toEqual([]);
    expect(reminderHours(9, 21, 0)).toEqual([]);
  });
});

describe('csv', () => {
  it('escapes and rounds', () => {
    const csv = toCsv([{ a: 'x, "y"', b: 1.23456, c: null }], ['a', 'b', 'c']);
    expect(csv).toBe('a,b,c\n"x, ""y""",1.23,\n');
  });
});
