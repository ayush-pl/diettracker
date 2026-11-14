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
