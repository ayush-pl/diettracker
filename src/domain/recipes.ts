import { scaleNutrients, sumNutrients } from './nutrition';
import type { Nutrients } from './types';

export interface RecipeIngredientInput {
  per100g: Nutrients;
  grams: number;
}

export interface RecipeNutrition {
  /** Sum of nutrients of all ingredients */
  totals: Nutrients;
  /** Weight of the finished dish used for per-100 g values */
  yieldGrams: number;
  per100g: Nutrients;
  servingGrams: number;
  perServing: Nutrients;
}

/**
 * Nutrition of a home recipe. Cooking changes weight (water absorbed/evaporated), so if the cooked
 * weight is known it's used to spread the totals; otherwise the raw ingredient weight is used.
 */
export function computeRecipe(
  ingredients: RecipeIngredientInput[],
  servings: number,
  cookedWeightGrams?: number | null,
): RecipeNutrition {
  if (ingredients.length === 0) throw new Error('Add at least one ingredient');
  if (!(servings > 0)) throw new Error('Servings must be positive');
  const totals = sumNutrients(ingredients.map((i) => scaleNutrients(i.per100g, i.grams)));
  const rawGrams = ingredients.reduce((s, i) => s + i.grams, 0);
  const yieldGrams = cookedWeightGrams && cookedWeightGrams > 0 ? cookedWeightGrams : rawGrams;
  if (!(yieldGrams > 0)) throw new Error('Recipe weight must be positive');
  const per100g = scaleNutrients(totals, (100 / yieldGrams) * 100);
  const servingGrams = yieldGrams / servings;
  return { totals, yieldGrams, per100g, servingGrams, perServing: scaleNutrients(per100g, servingGrams) };
}
