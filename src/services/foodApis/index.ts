import { searchOff } from './openFoodFacts';
import type { RemoteFood } from './types';
import { searchUsda } from './usda';

export { lookupBarcode } from './openFoodFacts';
export type { RemoteFood } from './types';

export interface OnlineSearchResult {
  foods: RemoteFood[];
  errors: string[];
}

/** Query Open Food Facts (packaged, Indian brands) and USDA (generic/international) in parallel. */
export async function searchOnline(query: string, usdaApiKey: string): Promise<OnlineSearchResult> {
  const [off, usda] = await Promise.allSettled([searchOff(query), searchUsda(query, usdaApiKey)]);
  const foods: RemoteFood[] = [];
  const errors: string[] = [];
  if (off.status === 'fulfilled') foods.push(...off.value);
  else errors.push(`Open Food Facts: ${(off.reason as Error).message}`);
  if (usda.status === 'fulfilled') foods.push(...usda.value);
  else errors.push(`USDA: ${(usda.reason as Error).message}`);
  return { foods, errors };
}
