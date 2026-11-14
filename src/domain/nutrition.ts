import { NUTRIENT_KEYS, type Nutrients } from './types';

export const ZERO_NUTRIENTS: Nutrients = {
  kcal: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sugar: 0,
  sodium: 0,
  cholesterol: 0,
};

/** Scale per-100g nutrient values to an amount in grams. */
export function scaleNutrients(per100g: Nutrients, grams: number): Nutrients {
  const f = grams / 100;
  const out = { ...ZERO_NUTRIENTS };
  for (const k of NUTRIENT_KEYS) out[k] = per100g[k] * f;
  return out;
}

export function sumNutrients(items: Nutrients[]): Nutrients {
  const out = { ...ZERO_NUTRIENTS };
  for (const item of items) for (const k of NUTRIENT_KEYS) out[k] += item[k] ?? 0;
  return out;
}

/** Convert a nutrition label given "per serving" to per-100g values. */
export function perServingToPer100g(perServing: Nutrients, servingGrams: number): Nutrients {
  if (servingGrams <= 0) throw new Error('Serving size must be positive');
  return scaleNutrients(perServing, (100 / servingGrams) * 100);
}

/** Share of calories from each macro (0–1). */
export function macroSplit(n: Pick<Nutrients, 'protein' | 'carbs' | 'fat'>) {
  const p = n.protein * 4;
  const c = n.carbs * 4;
  const f = n.fat * 9;
  const total = p + c + f;
  if (total === 0) return { protein: 0, carbs: 0, fat: 0 };
  return { protein: p / total, carbs: c / total, fat: f / total };
}

export const fmt = (n: number, digits = 0) =>
  Number.isFinite(n) ? n.toFixed(digits).replace(/\.0+$/, '') : '–';
