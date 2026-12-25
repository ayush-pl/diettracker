export type Sex = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

/** lose = fat loss, recomp = mild deficit + high protein, maintain, gain = lean bulk */
export type GoalType = 'lose' | 'recomp' | 'maintain' | 'gain';

export type DietType = 'vegetarian' | 'eggetarian' | 'vegan' | 'jain' | 'non_vegetarian';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/** The meal someone is most likely logging at this hour (0–23). */
export function mealForHour(hour: number): MealType {
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 19) return 'snack';
  return 'dinner';
}

export interface BodyStats {
  sex: Sex;
  age: number; // years
  heightCm: number;
  weightKg: number;
}

export interface Profile extends BodyStats {
  id: string;
  name: string;
  targetWeightKg: number | null;
  activityLevel: ActivityLevel;
  goal: GoalType;
  dietType: DietType;
  highProtein: boolean;
  allergies: string; // comma separated, free text for now
  waterGoalMl: number;
}

/** Nutrient amounts. Macros in grams; sodium & cholesterol in milligrams. */
export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  cholesterol: number;
}

export const NUTRIENT_KEYS: (keyof Nutrients)[] = [
  'kcal',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'sugar',
  'sodium',
  'cholesterol',
];

export interface DailyTargets {
  bmr: number;
  tdee: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}
