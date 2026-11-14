import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import type { DietTag } from '../../domain/diet';
import { computeRecipe } from '../../domain/recipes';
import { toGrams } from '../../domain/units';
import { getFood, saveFood, type Food } from './foodRepo';

export interface RecipeIngredient {
  food: Food;
  quantity: number;
  unit: string;
}

export interface RecipeInput {
  name: string;
  servings: number;
  /** Weight of the cooked dish; defaults to the sum of ingredient weights. */
  cookedWeightGrams?: number | null;
  ingredients: RecipeIngredient[];
}

const DIET_ORDER: DietTag[] = ['vegan', 'veg', 'egg', 'nonveg'];
/** A recipe is as restrictive as its "least vegetarian" ingredient. */
const recipeDiet = (ings: RecipeIngredient[]): DietTag =>
  ings.reduce<DietTag>((acc, i) => (DIET_ORDER.indexOf(i.food.dietTag) > DIET_ORDER.indexOf(acc) ? i.food.dietTag : acc), 'vegan');

/** Create or update a recipe. It is stored as a `foods` row (source 'recipe') so it can be logged like any food. */
export async function saveRecipe(db: SQLiteDatabase, userId: string, r: RecipeInput, id?: string): Promise<string> {
  const rows = r.ingredients.map((i) => ({ ...i, grams: toGrams(i.quantity, i.unit, i.food.servings) }));
  const nutrition = computeRecipe(
    rows.map((i) => ({ per100g: i.food.per100g, grams: i.grams })),
    r.servings,
    r.cookedWeightGrams,
  );
  const now = new Date().toISOString();
  let recipeId = id ?? '';
  await db.withTransactionAsync(async () => {
    recipeId = await saveFood(
      db,
      userId,
      {
        name: r.name,
        source: 'recipe',
        per100g: nutrition.per100g,
        servings: [{ name: 'serving', grams: Math.round(nutrition.servingGrams * 10) / 10 }],
        dietTag: recipeDiet(r.ingredients),
        recipeYieldG: r.cookedWeightGrams && r.cookedWeightGrams > 0 ? r.cookedWeightGrams : null, // null = use raw weight
        recipeServings: r.servings,
      },
      id,
    );
    await db.runAsync('DELETE FROM recipe_ingredients WHERE recipe_id = ?', recipeId);
    let pos = 0;
    for (const i of rows) {
      await db.runAsync(
        `INSERT INTO recipe_ingredients (id, recipe_id, food_id, food_name, quantity, unit, grams, position, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        randomUUID(), recipeId, i.food.id, i.food.name, i.quantity, i.unit, i.grams, pos++, now,
      );
    }
  });
  return recipeId;
}

/** Load a recipe for editing. Ingredients whose food was deleted are skipped. */
export async function getRecipe(db: SQLiteDatabase, id: string) {
  const food = await getFood(db, id);
  if (!food || food.source !== 'recipe') return null;
  const rows = await db.getAllAsync<{ food_id: string; quantity: number; unit: string }>(
    'SELECT food_id, quantity, unit FROM recipe_ingredients WHERE recipe_id = ? AND deleted_at IS NULL ORDER BY position',
    id,
  );
  const ingredients: RecipeIngredient[] = [];
  for (const row of rows) {
    const f = await getFood(db, row.food_id);
    if (f) ingredients.push({ food: f, quantity: row.quantity, unit: row.unit });
  }
  return {
    food,
    input: {
      name: food.name,
      servings: food.recipeServings ?? 1,
      cookedWeightGrams: food.recipeYieldG,
      ingredients,
    } satisfies RecipeInput,
  };
}
