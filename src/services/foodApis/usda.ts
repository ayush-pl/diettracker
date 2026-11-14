import { ZERO_NUTRIENTS } from '../../domain/nutrition';
import type { Nutrients } from '../../domain/types';
import { fetchJson } from './http';
import type { RemoteFood } from './types';

export interface UsdaNutrient {
  nutrientId?: number;
  nutrientNumber?: string;
  unitName?: string;
  value?: number;
}
export interface UsdaFood {
  fdcId: number;
  description: string;
  dataType?: string;
  brandOwner?: string;
  brandName?: string;
  gtinUpc?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  foodNutrients?: UsdaNutrient[];
}

/** FDC nutrient ids → our fields. Energy has several ids depending on data type. */
const IDS: Record<number, keyof Nutrients> = {
  1008: 'kcal',
  2047: 'kcal', // Atwater general (Foundation foods)
  2048: 'kcal', // Atwater specific
  1003: 'protein',
  1005: 'carbs',
  1004: 'fat',
  1079: 'fiber',
  2000: 'sugar',
  1063: 'sugar',
  1093: 'sodium',
  1253: 'cholesterol',
};

const titleCase = (s: string) =>
  s.toLowerCase() === s || s.toUpperCase() === s
    ? s.toLowerCase().replace(/(^|[^a-z0-9'])([a-z])/g, (_m, pre: string, ch: string) => pre + ch.toUpperCase())
    : s;

/** Map an FDC search result (nutrients per 100 g). Returns null without calorie data. */
export function mapUsdaFood(f: UsdaFood): RemoteFood | null {
  const per100g: Nutrients = { ...ZERO_NUTRIENTS };
  let hasKcal = false;
  for (const nu of f.foodNutrients ?? []) {
    const key = nu.nutrientId !== undefined ? IDS[nu.nutrientId] : undefined;
    if (!key || typeof nu.value !== 'number') continue;
    if (key === 'kcal') {
      if (nu.unitName && nu.unitName.toUpperCase() !== 'KCAL') continue; // skip kJ rows
      if (hasKcal && nu.nutrientId !== 1008) continue; // prefer 1008 when present
      hasKcal = true;
    }
    per100g[key] = nu.value;
  }
  if (!hasKcal) return null;
  const unit = f.servingSizeUnit?.toLowerCase();
  const servingG = f.servingSize && (unit === 'g' || unit === 'grm' || unit === 'ml') ? f.servingSize : undefined;
  return {
    source: 'usda',
    remoteId: String(f.fdcId),
    name: titleCase(f.description.trim()),
    brand: (f.brandName || f.brandOwner)?.trim() || null,
    barcode: f.gtinUpc ?? null,
    per100g,
    servings: servingG ? [{ name: 'serving', grams: servingG }] : [],
    dietTag: null,
  };
}

export async function searchUsda(query: string, apiKey: string, pageSize = 20): Promise<RemoteFood[]> {
  if (!query.trim()) return [];
  const key = apiKey.trim() || 'DEMO_KEY';
  const res = await fetchJson<{ foods?: UsdaFood[] }>(
    `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(key)}` +
      `&query=${encodeURIComponent(query.trim())}&pageSize=${pageSize}` +
      `&dataType=${encodeURIComponent('Foundation,SR Legacy,Survey (FNDDS),Branded')}`,
  );
  return (res.foods ?? []).map(mapUsdaFood).filter((f): f is RemoteFood => f !== null);
}
