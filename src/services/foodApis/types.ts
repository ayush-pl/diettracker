import type { DietTag } from '../../domain/diet';
import type { Nutrients } from '../../domain/types';
import type { Serving } from '../../domain/units';

/** A food found online, normalised to our per-100 g model. */
export interface RemoteFood {
  source: 'off' | 'usda';
  remoteId: string;
  name: string;
  brand: string | null;
  barcode: string | null;
  per100g: Nutrients;
  servings: Serving[];
  /** null when the source doesn't say */
  dietTag: DietTag | null;
}
