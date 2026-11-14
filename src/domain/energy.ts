import type { ActivityLevel, BodyStats, DailyTargets, GoalType, Profile } from './types';

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary (desk job, little exercise)',
  light: 'Light (exercise 1–3 days/week)',
  moderate: 'Moderate (exercise 3–5 days/week)',
  active: 'Active (exercise 6–7 days/week)',
  very_active: 'Very active (physical job + training)',
};

/** Multiplier applied to TDEE for each goal. */
export const GOAL_ADJUSTMENT: Record<GoalType, number> = {
  lose: -0.2,
  recomp: -0.12,
  maintain: 0,
  gain: 0.1,
};

export const GOAL_LABELS: Record<GoalType, string> = {
  lose: 'Lose fat',
  recomp: 'Lose fat + build muscle',
  maintain: 'Maintain',
  gain: 'Build muscle (lean gain)',
};

/** Minimum daily calories we will ever recommend, by sex. */
export const CALORIE_FLOOR = { male: 1500, female: 1200 } as const;

/** Mifflin-St Jeor resting metabolic rate (kcal/day). */
export function bmrMifflinStJeor({ sex, age, heightCm, weightKg }: BodyStats): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return base + (sex === 'male' ? 5 : -161);
}

export function tdee(stats: BodyStats, activity: ActivityLevel): number {
  return bmrMifflinStJeor(stats) * ACTIVITY_FACTORS[activity];
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese';

/** Asian-Indian cut-offs (WHO expert consultation / Indian consensus guidelines). */
export function bmiCategory(value: number): BmiCategory {
  if (value < 18.5) return 'underweight';
  if (value < 23) return 'normal';
  if (value < 25) return 'overweight';
  return 'obese';
}

/**
 * Protein target in grams/kg body weight. For people with high BMI, protein is based on the
 * weight they would have at BMI 25 so the target isn't inflated by fat mass.
 */
export function proteinPerKg(goal: GoalType, highProtein: boolean): number {
  const base: Record<GoalType, number> = { lose: 1.6, recomp: 1.8, maintain: 1.2, gain: 1.6 };
  return highProtein ? Math.max(base[goal], goal === 'maintain' ? 1.6 : 2.0) : base[goal];
}

export function proteinReferenceWeight(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  const weightAtBmi25 = 25 * m * m;
  return Math.min(weightKg, weightAtBmi25);
}

const round = (n: number, step = 1) => Math.round(n / step) * step;

export function calculateTargets(
  p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'activityLevel' | 'goal' | 'highProtein'>,
): DailyTargets {
  const bmr = bmrMifflinStJeor(p);
  const t = bmr * ACTIVITY_FACTORS[p.activityLevel];
  const floor = Math.max(CALORIE_FLOOR[p.sex], p.goal === 'maintain' || p.goal === 'gain' ? 0 : bmr);
  const kcal = Math.max(t * (1 + GOAL_ADJUSTMENT[p.goal]), Math.min(floor, t));

  const protein = proteinReferenceWeight(p.weightKg, p.heightCm) * proteinPerKg(p.goal, p.highProtein);
  const fat = (kcal * 0.27) / 9;
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);
  const fiber = (kcal / 1000) * 14;

  return {
    bmr: round(bmr),
    tdee: round(t),
    kcal: round(kcal, 10),
    protein: round(protein),
    carbs: round(carbs),
    fat: round(fat),
    fiber: round(fiber),
  };
}

/** Default hydration goal: ~35 ml per kg, rounded to 250 ml, between 2 and 4 litres. */
export function defaultWaterGoalMl(weightKg: number): number {
  const ml = Math.min(4000, Math.max(2000, weightKg * 35));
  return round(ml, 250);
}
