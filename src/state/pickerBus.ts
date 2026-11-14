import type { Food } from '../data/repos/foodRepo';

/**
 * Tiny hand-off channel for "pick a food" flows (e.g. adding a recipe ingredient): the add-food screen,
 * opened in picker mode, deposits the choice here and the recipe screen collects it when it regains focus.
 */
export interface PickedIngredient {
  food: Food;
  quantity: number;
  unit: string;
}

let pending: PickedIngredient | null = null;

export function depositPick(p: PickedIngredient) {
  pending = p;
}

export function takePick(): PickedIngredient | null {
  const p = pending;
  pending = null;
  return p;
}
