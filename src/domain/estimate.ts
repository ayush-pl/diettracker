import type { DietTag } from './diet';
import { scaleNutrients, sumNutrients, ZERO_NUTRIENTS } from './nutrition';
import type { Nutrients } from './types';
import type { Serving } from './units';

/**
 * Rough nutrition for a home-cooked dish when nobody weighed anything. The user says what kind of dish it is,
 * what is in it and how oily it was; typical proportions for that kind of dish do the rest.
 * Accuracy is roughly ±20 %, which is about as good as guessing grams.
 */

export type DishKind = 'dry_sabzi' | 'gravy' | 'dal' | 'rice' | 'paratha' | 'fried' | 'salad' | 'sweet';
export type Richness = 'none' | 'light' | 'normal' | 'rich';
export type Share = 'little' | 'some' | 'lots';

export interface DishEstimate {
  kind: DishKind;
  richness: Richness;
  ghee: boolean;
  ingredients: { id: string; share: Share }[];
}

const n = (protein: number, carbs: number, fat: number, fiber: number, sugar = 0, sodium = 0): Nutrients => ({
  ...ZERO_NUTRIENTS,
  kcal: protein * 4 + (carbs - fiber) * 4 + fiber * 2 + fat * 9,
  protein, carbs, fat, fiber, sugar, sodium,
});

interface Kind {
  label: string;
  hint: string;
  /** Share of the finished dish made up of the chosen ingredients (the rest is masala, water, dough…) */
  solids: number;
  /** What 100 g of the dish contains besides the chosen ingredients and fat */
  base: Nutrients;
  /** Grams of oil/ghee per 100 g at "normal" */
  fat: number;
  servings: Serving[];
  /** Used when no ingredient is chosen */
  typical: string;
  tag: DietTag;
}

const KATORI: Serving[] = [
  { name: 'katori', grams: 150 },
  { name: 'small katori', grams: 100 },
  { name: 'bowl', grams: 250 },
  { name: 'big spoon', grams: 50 },
];

export const DISH_KINDS: Record<DishKind, Kind> = {
  dry_sabzi: { label: 'Dry sabzi', hint: 'aloo gobi, bhindi', solids: 0.85, base: n(0.3, 1.2, 0, 0.4, 0.6, 320), fat: 5.5, servings: KATORI, typical: 'mixed_veg', tag: 'vegan' },
  gravy: { label: 'Curry with gravy', hint: 'matar paneer, chole', solids: 0.5, base: n(0.8, 4, 0.2, 1, 2, 380), fat: 5.5, servings: KATORI, typical: 'mixed_veg', tag: 'vegan' },
  dal: { label: 'Dal', hint: 'dal, sambar, kadhi', solids: 0.7, base: n(0.2, 0.8, 0, 0.2, 0.4, 340), fat: 2.5, servings: KATORI, typical: 'dal', tag: 'vegan' },
  rice: { label: 'Rice dish', hint: 'pulao, khichdi, poha', solids: 0.27, base: n(1.9, 19.6, 0.2, 0.3, 0, 330), fat: 4, servings: [{ name: 'katori', grams: 150 }, { name: 'plate', grams: 250 }, { name: 'small katori', grams: 100 }], typical: 'mixed_veg', tag: 'vegan' },
  paratha: { label: 'Stuffed paratha', hint: 'paratha, chilla, roll', solids: 0.33, base: n(6, 34, 1, 5, 0.2, 400), fat: 9, servings: [{ name: 'piece', grams: 110 }, { name: 'small piece', grams: 70 }, { name: 'large piece', grams: 150 }], typical: 'potato', tag: 'vegan' },
  fried: { label: 'Fried snack', hint: 'pakora, tikki, vada', solids: 0.5, base: n(5, 16, 1.3, 2.5, 1.5, 420), fat: 15, servings: [{ name: 'piece', grams: 30 }, { name: 'plate', grams: 150 }], typical: 'potato', tag: 'vegan' },
  salad: { label: 'Salad or raita', hint: 'kachumber, chaat', solids: 1, base: n(0, 0, 0, 0, 0, 180), fat: 0, servings: KATORI, typical: 'mixed_veg', tag: 'vegan' },
  sweet: { label: 'Sweet', hint: 'halwa, kheer, ladoo', solids: 0.62, base: n(0, 24, 0, 0, 24, 30), fat: 10, servings: [{ name: 'small katori', grams: 100 }, { name: 'piece', grams: 35 }, { name: 'spoon', grams: 25 }], typical: 'suji', tag: 'vegan' },
};

interface Ingredient {
  label: string;
  tag: DietTag;
  /** Per 100 g as it is in the finished dish (i.e. cooked) */
  per100g: Nutrients;
  group: 'Vegetables' | 'Protein' | 'Dal and beans' | 'Grains, milk and nuts';
}

export const DISH_INGREDIENTS: Record<string, Ingredient> = {
  potato: { label: 'Aloo', tag: 'vegan', group: 'Vegetables', per100g: n(1.9, 20, 0.1, 1.8, 0.9, 5) },
  mixed_veg: { label: 'Mixed vegetables', tag: 'vegan', group: 'Vegetables', per100g: n(2, 9, 0.3, 3, 3, 20) },
  cauliflower: { label: 'Gobi', tag: 'vegan', group: 'Vegetables', per100g: n(2, 5, 0.3, 2.3, 2, 20) },
  peas: { label: 'Matar', tag: 'vegan', group: 'Vegetables', per100g: n(5.4, 14.5, 0.4, 5.1, 5.7, 5) },
  onion_tomato: { label: 'Onion, tomato', tag: 'vegan', group: 'Vegetables', per100g: n(1.2, 8, 0.2, 1.6, 4.5, 5) },
  leafy: { label: 'Palak, methi, saag', tag: 'vegan', group: 'Vegetables', per100g: n(3, 4, 0.4, 2.5, 0.5, 70) },
  okra: { label: 'Bhindi', tag: 'vegan', group: 'Vegetables', per100g: n(2, 7.5, 0.2, 3.2, 1.5, 7) },
  brinjal: { label: 'Baingan', tag: 'vegan', group: 'Vegetables', per100g: n(1, 7, 0.2, 3, 3.5, 2) },
  gourd: { label: 'Lauki, turai, tinda', tag: 'vegan', group: 'Vegetables', per100g: n(0.8, 4, 0.1, 1.2, 2, 3) },
  cabbage: { label: 'Patta gobi, beans', tag: 'vegan', group: 'Vegetables', per100g: n(1.6, 6.5, 0.2, 2.8, 3, 12) },
  carrot: { label: 'Gajar, kaddu', tag: 'vegan', group: 'Vegetables', per100g: n(0.9, 8.5, 0.2, 2.4, 4, 40) },
  capsicum: { label: 'Capsicum, mushroom', tag: 'vegan', group: 'Vegetables', per100g: n(2, 5, 0.3, 1.6, 2.5, 5) },
  cucumber: { label: 'Kheera, tamatar', tag: 'vegan', group: 'Vegetables', per100g: n(0.8, 3.8, 0.1, 1, 2.2, 4) },
  paneer: { label: 'Paneer', tag: 'veg', group: 'Protein', per100g: n(18.3, 2, 20.8, 0, 1.5, 20) },
  soya: { label: 'Soya chunks', tag: 'vegan', group: 'Protein', per100g: n(17, 11, 0.3, 4.3, 2, 5) },
  tofu: { label: 'Tofu', tag: 'vegan', group: 'Protein', per100g: n(14, 3, 8, 1.5, 0.6, 14) },
  egg: { label: 'Egg', tag: 'egg', group: 'Protein', per100g: n(12.6, 1.1, 10.6, 0, 1, 124) },
  chicken: { label: 'Chicken', tag: 'nonveg', group: 'Protein', per100g: n(27, 0, 7, 0, 0, 75) },
  mutton: { label: 'Mutton', tag: 'nonveg', group: 'Protein', per100g: n(25, 0, 15, 0, 0, 72) },
  fish: { label: 'Fish, prawns', tag: 'nonveg', group: 'Protein', per100g: n(22, 0, 5, 0, 0, 80) },
  dal: { label: 'Dal', tag: 'vegan', group: 'Dal and beans', per100g: n(7.5, 19, 0.5, 5, 1.5, 4) },
  chickpeas: { label: 'Chole, chana', tag: 'vegan', group: 'Dal and beans', per100g: n(8.9, 27, 2.6, 7.6, 4.8, 7) },
  rajma: { label: 'Rajma, lobia', tag: 'vegan', group: 'Dal and beans', per100g: n(8.7, 22.8, 0.5, 6.4, 0.3, 2) },
  sprouts: { label: 'Sprouts', tag: 'vegan', group: 'Dal and beans', per100g: n(5, 11, 0.3, 3, 3, 6) },
  besan: { label: 'Besan', tag: 'vegan', group: 'Dal and beans', per100g: n(20, 58, 6, 11, 9, 50) },
  rice: { label: 'Rice, poha', tag: 'vegan', group: 'Grains, milk and nuts', per100g: n(2.7, 28, 0.3, 0.4, 0, 1) },
  suji: { label: 'Suji, atta', tag: 'vegan', group: 'Grains, milk and nuts', per100g: n(4.5, 27, 0.6, 1.8, 0.2, 1) },
  curd: { label: 'Dahi', tag: 'veg', group: 'Grains, milk and nuts', per100g: n(3.5, 4.7, 3.3, 0, 4.7, 46) },
  milk: { label: 'Milk', tag: 'veg', group: 'Grains, milk and nuts', per100g: n(4.5, 7, 4.5, 0, 7, 60) },
  khoya: { label: 'Khoya', tag: 'veg', group: 'Grains, milk and nuts', per100g: n(18, 25, 28, 0, 24, 150) },
  cream: { label: 'Cream, malai', tag: 'veg', group: 'Grains, milk and nuts', per100g: n(2.3, 3.2, 30, 0, 3, 30) },
  coconut: { label: 'Coconut', tag: 'vegan', group: 'Grains, milk and nuts', per100g: n(3.3, 15, 33, 9, 6, 20) },
  nuts: { label: 'Kaju, badam, peanut', tag: 'vegan', group: 'Grains, milk and nuts', per100g: n(20, 24, 48, 8, 5, 10) },
};

const SWEET_INGREDIENTS = new Set(['carrot', 'gourd', 'paneer', 'dal', 'besan', 'rice', 'suji', 'curd', 'milk', 'khoya', 'cream', 'coconut', 'nuts']);
const JAIN_HIDDEN = new Set(['potato', 'onion_tomato', 'carrot']);

/** Ingredients worth offering for this kind of dish and diet. */
export const offerIngredient = (id: string, kind: DishKind, jain: boolean) =>
  (kind !== 'sweet' || SWEET_INGREDIENTS.has(id)) && !(jain && JAIN_HIDDEN.has(id));

const NOUN: Record<DishKind, string> = {
  dry_sabzi: 'sabzi', gravy: 'curry', dal: 'dal', rice: 'rice', paratha: 'paratha', fried: 'pakora', salad: 'salad', sweet: 'sweet',
};
/** "Aloo gobi sabzi" */
export function dishName(kind: DishKind, ids: string[]): string {
  const words = ids.slice(0, 3).map((id) => (id === 'mixed_veg' ? 'mixed veg' : DISH_INGREDIENTS[id].label.split(',')[0].toLowerCase()));
  const text = [...(words.length ? words.filter((w) => w !== NOUN[kind]) : ['home']), NOUN[kind]].join(' ');
  return text[0].toUpperCase() + text.slice(1);
}

const SHARE_WEIGHT: Record<Share, number> = { little: 1, some: 3, lots: 6 };
const RICHNESS_FACTOR: Record<Richness, number> = { none: 0, light: 0.5, normal: 1, rich: 1.9 };

/** Nutrients per 100 g of the finished dish. Unknown ingredient ids (older app versions) are ignored. */
export function estimateDish(d: DishEstimate): Nutrients {
  const kind = DISH_KINDS[d.kind];
  const known = d.ingredients.filter((i) => DISH_INGREDIENTS[i.id]);
  const parts = known.length ? known : [{ id: kind.typical, share: 'some' as Share }];
  const total = parts.reduce((t, i) => t + SHARE_WEIGHT[i.share], 0);
  // Kheer and other milk sweets take far less ghee and sugar than halwa or ladoo
  const milky = d.kind === 'sweet' ? parts.filter((i) => i.id === 'milk').reduce((t, i) => t + SHARE_WEIGHT[i.share], 0) / total : 0;
  const base = scaleNutrients(kind.base, 100 * (1 - milky / 2));
  const fat = kind.fat * (1 - milky) * RICHNESS_FACTOR[d.richness];
  // More fat means a little less of everything else in 100 g
  const rest = (100 - fat) / (100 - kind.fat);
  return sumNutrients([
    scaleNutrients(base, 100 * rest),
    ...parts.map((i) =>
      scaleNutrients(DISH_INGREDIENTS[i.id].per100g, ((100 * kind.solids * SHARE_WEIGHT[i.share]) / total) * rest),
    ),
    { ...ZERO_NUTRIENTS, kcal: fat * 9, fat },
  ]);
}

const DIET_ORDER: DietTag[] = ['vegan', 'veg', 'egg', 'nonveg'];
/** A dish is as restrictive as its least vegetarian part. */
export const strictestDiet = (tags: DietTag[]): DietTag =>
  tags.reduce<DietTag>((acc, t) => (DIET_ORDER.indexOf(t) > DIET_ORDER.indexOf(acc) ? t : acc), 'vegan');

export const dishDiet = (d: DishEstimate): DietTag =>
  strictestDiet([
    DISH_KINDS[d.kind].tag,
    d.ghee && d.richness !== 'none' ? 'veg' : 'vegan',
    ...d.ingredients.map((i) => DISH_INGREDIENTS[i.id]?.tag ?? 'vegan'),
  ]);

/** Honest range to show next to an estimate, rounded to 10 kcal. */
export function estimateRange(kcal: number): [number, number] {
  const r = (v: number) => Math.round(v / 10) * 10;
  return [r(kcal * 0.8), r(kcal * 1.2)];
}
