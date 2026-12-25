import { ZERO_NUTRIENTS } from '../../domain/nutrition';
import type { DietTag } from '../../domain/diet';
import { fetchJson, USER_AGENT } from './http';
import type { RemoteFood } from './types';

const FIELDS = [
  'code',
  'product_name',
  'product_name_en',
  'brands',
  'nutriments',
  'serving_quantity',
  'serving_size',
  'ingredients_analysis_tags',
  'labels_tags',
].join(',');

type Num = number | string | undefined;
export interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string | string[];
  nutriments?: Record<string, Num>;
  serving_quantity?: Num;
  serving_size?: string;
  ingredients_analysis_tags?: string[];
  labels_tags?: string[];
}

const n = (v: Num): number | undefined => {
  const x = typeof v === 'string' ? parseFloat(v) : v;
  return typeof x === 'number' && Number.isFinite(x) ? x : undefined;
};

function dietFromTags(p: OffProduct): DietTag | null {
  const tags = [...(p.ingredients_analysis_tags ?? []), ...(p.labels_tags ?? [])];
  if (tags.includes('en:non-vegetarian') || tags.includes('en:non-vegan-non-vegetarian')) return 'nonveg';
  if (tags.includes('en:vegan')) return 'vegan';
  if (tags.includes('en:vegetarian')) return 'veg';
  return null;
}

/** Map an Open Food Facts product to our model. Returns null if it has no usable calorie data. */
export function mapOffProduct(p: OffProduct): RemoteFood | null {
  const m = p.nutriments ?? {};
  const kcal = n(m['energy-kcal_100g']) ?? (n(m['energy_100g']) !== undefined ? n(m['energy_100g'])! / 4.184 : undefined);
  const name = (p.product_name || p.product_name_en || '').trim();
  if (kcal === undefined || !name || !p.code) return null;

  const sodiumG = n(m['sodium_100g']) ?? (n(m['salt_100g']) !== undefined ? n(m['salt_100g'])! / 2.5 : 0);
  const brand = Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(',')[0];
  const servingG = n(p.serving_quantity);

  return {
    source: 'off',
    remoteId: p.code,
    name,
    brand: brand?.trim().replace(/^[a-z]{2}:/, '') || null, // drop "xx:" language prefixes
    barcode: p.code,
    per100g: {
      ...ZERO_NUTRIENTS,
      kcal,
      protein: n(m['proteins_100g']) ?? 0,
      carbs: n(m['carbohydrates_100g']) ?? 0,
      fat: n(m['fat_100g']) ?? 0,
      fiber: n(m['fiber_100g']) ?? 0,
      sugar: n(m['sugars_100g']) ?? 0,
      sodium: sodiumG * 1000,
      cholesterol: (n(m['cholesterol_100g']) ?? 0) * 1000,
    },
    servings: servingG && servingG > 0 ? [{ name: 'serving', grams: servingG }] : [],
    dietTag: dietFromTags(p),
  };
}

const headers = { 'User-Agent': USER_AGENT, Accept: 'application/json' };

export async function lookupBarcode(barcode: string): Promise<RemoteFood | null> {
  const code = barcode.replace(/\D/g, '');
  if (!code) return null;
  const res = await fetchJson<{ status?: number; product?: OffProduct }>(
    `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`,
    { headers },
  );
  if (res.status !== 1 || !res.product) return null;
  return mapOffProduct({ code, ...res.product });
}

export async function searchOff(query: string, pageSize = 20): Promise<RemoteFood[]> {
  const q = encodeURIComponent(query.trim());
  if (!q) return [];
  const res = await fetchJson<{ hits?: OffProduct[] }>(
    `https://search.openfoodfacts.org/search?q=${q}&page_size=${pageSize}&fields=${FIELDS}`,
    { headers },
  );
  return (res.hits ?? []).map(mapOffProduct).filter((f): f is RemoteFood => f !== null);
}
