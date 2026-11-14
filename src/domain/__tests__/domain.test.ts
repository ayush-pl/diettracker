import {
  bmi,
  bmiCategory,
  bmrMifflinStJeor,
  calculateTargets,
  defaultWaterGoalMl,
  proteinReferenceWeight,
  tdee,
} from '../energy';
import { addDays, toDateKey } from '../dates';
import { macroSplit, perServingToPer100g, scaleNutrients, sumNutrients, ZERO_NUTRIENTS } from '../nutrition';
import { toGrams, unitsForFood } from '../units';

const male = { sex: 'male' as const, age: 30, heightCm: 175, weightKg: 80 };

describe('energy', () => {
  it('computes Mifflin-St Jeor BMR', () => {
    expect(bmrMifflinStJeor(male)).toBeCloseTo(1748.75);
    expect(bmrMifflinStJeor({ ...male, sex: 'female' })).toBeCloseTo(1582.75);
  });

  it('applies activity factor for TDEE', () => {
    expect(tdee(male, 'moderate')).toBeCloseTo(1748.75 * 1.55);
  });

  it('computes BMI with Asian cut-offs', () => {
    expect(bmi(80, 175)).toBeCloseTo(26.12, 2);
    expect(bmiCategory(22.9)).toBe('normal');
    expect(bmiCategory(23.5)).toBe('overweight');
    expect(bmiCategory(26)).toBe('obese');
  });

  it('caps protein reference weight at BMI 25', () => {
    expect(proteinReferenceWeight(80, 175)).toBeCloseTo(76.5625);
    expect(proteinReferenceWeight(60, 175)).toBe(60);
  });

  it('builds recomp targets with a deficit and high protein', () => {
    const t = calculateTargets({ ...male, activityLevel: 'moderate', goal: 'recomp', highProtein: true });
    expect(t.tdee).toBe(2711);
    expect(t.kcal).toBeLessThan(t.tdee);
    expect(t.kcal).toBeGreaterThanOrEqual(t.bmr - 10);
    expect(t.protein).toBe(153); // 76.56 kg * 2.0 g/kg
    // macros should add back up to roughly the calorie target
    const kcalFromMacros = t.protein * 4 + t.carbs * 4 + t.fat * 9;
    expect(Math.abs(kcalFromMacros - t.kcal)).toBeLessThan(15);
  });

  it('never goes below the calorie floor on an aggressive goal', () => {
    const small = { sex: 'female' as const, age: 50, heightCm: 150, weightKg: 48 };
    const t = calculateTargets({ ...small, activityLevel: 'sedentary', goal: 'lose', highProtein: false });
    expect(t.kcal).toBeGreaterThanOrEqual(1200 - 10);
  });

  it('adds a surplus for gain', () => {
    const t = calculateTargets({ ...male, activityLevel: 'moderate', goal: 'gain', highProtein: false });
    expect(t.kcal).toBeGreaterThan(t.tdee);
  });

  it('defaults water goal to 35ml/kg within bounds', () => {
    expect(defaultWaterGoalMl(80)).toBe(2750);
    expect(defaultWaterGoalMl(40)).toBe(2000);
    expect(defaultWaterGoalMl(150)).toBe(4000);
  });
});

describe('nutrition', () => {
  const roti = { ...ZERO_NUTRIENTS, kcal: 264, protein: 9, carbs: 52, fat: 3, fiber: 7 };

  it('scales per-100g values', () => {
    const two = scaleNutrients(roti, 80);
    expect(two.kcal).toBeCloseTo(211.2);
    expect(two.protein).toBeCloseTo(7.2);
  });

  it('sums nutrients', () => {
    expect(sumNutrients([roti, roti]).kcal).toBe(528);
    expect(sumNutrients([]).kcal).toBe(0);
  });

  it('converts per-serving labels to per-100g', () => {
    const per100 = perServingToPer100g({ ...ZERO_NUTRIENTS, kcal: 120, protein: 24 }, 30);
    expect(per100.kcal).toBeCloseTo(400);
    expect(per100.protein).toBeCloseTo(80);
    expect(() => perServingToPer100g(ZERO_NUTRIENTS, 0)).toThrow();
  });

  it('computes macro split', () => {
    const s = macroSplit({ protein: 25, carbs: 25, fat: 0 });
    expect(s.protein).toBeCloseTo(0.5);
    expect(macroSplit({ protein: 0, carbs: 0, fat: 0 }).fat).toBe(0);
  });
});

describe('units', () => {
  const servings = [{ name: 'roti', grams: 40 }, { name: 'katori', grams: 160 }];

  it('prefers food-specific servings over generic ones', () => {
    expect(toGrams(2, 'roti', servings)).toBe(80);
    expect(toGrams(1, 'katori', servings)).toBe(160);
    expect(toGrams(2, 'tbsp', servings)).toBe(30);
    expect(unitsForFood(servings).filter((u) => u.name === 'katori')).toHaveLength(1);
  });

  it('throws on unknown units', () => {
    expect(() => toGrams(1, 'bucket', servings)).toThrow();
  });
});

describe('dates', () => {
  it('formats and shifts date keys', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
