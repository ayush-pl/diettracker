/** A named serving for a specific food, e.g. "roti" = 40 g, "katori" = 150 g. */
export interface Serving {
  name: string;
  grams: number;
}

/**
 * Generic household measures (grams, assuming ~water density for liquids).
 * Food-specific servings always take priority over these.
 */
export const GENERIC_UNITS: Serving[] = [
  { name: 'g', grams: 1 },
  { name: 'ml', grams: 1 },
  { name: 'tsp', grams: 5 },
  { name: 'tbsp', grams: 15 },
  { name: 'katori', grams: 150 },
  { name: 'cup', grams: 240 },
  { name: 'glass', grams: 250 },
  { name: 'bowl', grams: 250 },
];

/** Units available for a food: its own servings first, then generic measures not already defined. */
export function unitsForFood(foodServings: Serving[]): Serving[] {
  const seen = new Set(foodServings.map((s) => s.name.toLowerCase()));
  return [...foodServings, ...GENERIC_UNITS.filter((u) => !seen.has(u.name.toLowerCase()))];
}

export function toGrams(quantity: number, unit: string, foodServings: Serving[]): number {
  const match = unitsForFood(foodServings).find((u) => u.name.toLowerCase() === unit.toLowerCase());
  if (!match) throw new Error(`Unknown unit "${unit}"`);
  return quantity * match.grams;
}

export const kgToLb = (kg: number) => kg * 2.20462;
export const lbToKg = (lb: number) => lb / 2.20462;
export const cmToFtIn = (cm: number) => {
  const totalIn = cm / 2.54;
  const ft = Math.floor(totalIn / 12);
  return { ft, in: Math.round(totalIn - ft * 12) };
};
