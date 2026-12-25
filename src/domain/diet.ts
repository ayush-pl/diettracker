import type { DietType } from './types';

export type DietTag = 'vegan' | 'veg' | 'egg' | 'nonveg';

/** Which food diet tags a person following `diet` should see. `null` = everything. */
export function allowedDietTags(diet: DietType, showAll = false): DietTag[] | null {
  if (showAll) return null;
  switch (diet) {
    case 'vegan':
      return ['vegan'];
    case 'vegetarian':
    case 'jain':
      return ['vegan', 'veg'];
    case 'eggetarian':
      return ['vegan', 'veg', 'egg'];
    case 'non_vegetarian':
      return null;
  }
}

const JAIN_AVOIDS =
  /\b(aloo|aaloo|alur|aloor|potato|batata|onion|pyaz|kanda|garlic|lehsun|lasun|carrot|gajar|beetroot|mooli|radish|ginger|adrak|arbi|shakarkandi|honey|samosa|masala dosa|pav bhaji|vada pav|french fries)\b/;

/** Root vegetables, onion, garlic and honey, judged by name: recipes vary, so other dishes may still contain them. */
export const jainAvoids = (name: string, aliases = '') =>
  JAIN_AVOIDS.test(`${name} ${aliases}`.toLowerCase().replace('aloo bukhara', ''));

/** Whether a food fits the user's diet. */
export function suitsDiet(food: { name: string; aliases: string; dietTag: DietTag }, diet: DietType, showAll = false): boolean {
  const tags = allowedDietTags(diet, showAll);
  if (tags && !tags.includes(food.dietTag)) return false;
  return showAll || diet !== 'jain' || !jainAvoids(food.name, food.aliases);
}
