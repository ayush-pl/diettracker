import type { Serving } from '../../domain/units';

/**
 * Small starter dataset of common vegetarian Indian foods, values per 100 g (cooked/as eaten).
 * These are APPROXIMATE typical values compiled from public references (IFCT 2017, INDB, USDA)
 * so the app is useful on day one. They will be replaced by the full bundled INDB/IFCT
 * database built by `scripts/build-food-db.ts` (Phase 1, see docs/PLAN.md).
 *
 * Tuple: [id, name, aliases, kcal, protein, carbs, fat, fiber, sugar, sodium(mg), servings]
 */
type Row = [string, string, string, number, number, number, number, number, number, number, Serving[]];

export const STARTER_FOODS: Row[] = [
  ['roti', 'Roti / Chapati (plain)', 'phulka chapati wheat', 264, 9, 52, 3, 7, 1, 400, [{ name: 'roti', grams: 40 }]],
  ['paratha', 'Paratha (plain)', 'parantha', 326, 7, 45, 13, 5, 1, 450, [{ name: 'piece', grams: 80 }]],
  ['aloo_paratha', 'Aloo Paratha', 'aaloo parantha potato', 260, 5.5, 36, 10.5, 3.5, 1.5, 420, [{ name: 'piece', grams: 120 }]],
  ['rice_white', 'Rice, white (cooked)', 'chawal steamed', 130, 2.7, 28, 0.3, 0.4, 0, 1, [{ name: 'katori', grams: 150 }, { name: 'plate', grams: 250 }]],
  ['rice_brown', 'Rice, brown (cooked)', 'chawal', 112, 2.3, 23.5, 0.8, 1.8, 0.4, 1, [{ name: 'katori', grams: 150 }]],
  ['dal_tadka', 'Dal Tadka (toor/arhar)', 'daal toor arhar yellow dal', 105, 5.5, 14, 3, 3, 1, 350, [{ name: 'katori', grams: 150 }]],
  ['moong_dal', 'Moong Dal (cooked)', 'daal mung yellow', 105, 7, 18, 0.5, 7.6, 2, 250, [{ name: 'katori', grams: 150 }]],
  ['rajma', 'Rajma Curry', 'kidney beans rajmah', 125, 6, 16, 4, 5, 1.5, 380, [{ name: 'katori', grams: 150 }]],
  ['chole', 'Chole / Chana Masala', 'chickpea chhole channa', 150, 6.5, 20, 5, 6, 2, 400, [{ name: 'katori', grams: 150 }]],
  ['khichdi', 'Khichdi (moong dal)', 'khichri', 120, 4, 20, 2.5, 2, 0.5, 300, [{ name: 'katori', grams: 200 }]],
  ['veg_pulao', 'Veg Pulao', 'pulav pilaf', 150, 3, 25, 4, 1.5, 1, 350, [{ name: 'katori', grams: 150 }]],
  ['paneer', 'Paneer (raw)', 'cottage cheese', 265, 18.3, 1.2, 20.8, 0, 1.2, 20, [{ name: 'cube', grams: 15 }]],
  ['paneer_low_fat', 'Paneer, low fat', 'light paneer cottage cheese', 180, 20, 4, 9, 0, 3, 30, [{ name: 'cube', grams: 15 }]],
  ['paneer_bhurji', 'Paneer Bhurji', 'scrambled paneer', 230, 14, 5, 17, 1, 2.5, 380, [{ name: 'katori', grams: 120 }]],
  ['palak_paneer', 'Palak Paneer', 'saag paneer spinach', 145, 7, 6, 10.5, 2, 2, 350, [{ name: 'katori', grams: 150 }]],
  ['tofu', 'Tofu (firm)', 'soy paneer bean curd', 144, 17.3, 2.8, 8.7, 2.3, 0.6, 14, [{ name: 'cube', grams: 15 }]],
  ['soya_chunks', 'Soya Chunks (dry)', 'nutrela soy chunks meal maker', 345, 52, 33, 0.5, 13, 7, 10, [{ name: 'katori dry', grams: 30 }]],
  ['dahi', 'Curd / Dahi (whole milk)', 'yogurt yoghurt dahi', 61, 3.5, 4.7, 3.3, 0, 4.7, 46, [{ name: 'katori', grams: 150 }]],
  ['greek_yogurt', 'Greek Yogurt (plain, low fat)', 'hung curd', 73, 9.5, 3.9, 1.9, 0, 3.6, 34, [{ name: 'cup', grams: 170 }]],
  ['milk_toned', 'Milk, toned (3% fat)', 'doodh', 58, 3.1, 4.7, 3, 0, 4.7, 44, [{ name: 'glass', grams: 250 }]],
  ['milk_whole', 'Milk, full cream', 'doodh', 61, 3.2, 4.8, 3.3, 0, 5, 43, [{ name: 'glass', grams: 250 }]],
  ['buttermilk', 'Buttermilk / Chaas', 'chhach lassi salted', 30, 1.6, 2.4, 1.5, 0, 2.4, 200, [{ name: 'glass', grams: 250 }]],
  ['masala_chai', 'Masala Chai (milk + sugar)', 'tea chai', 45, 1.5, 7, 1.3, 0, 6.5, 20, [{ name: 'cup', grams: 150 }]],
  ['poha', 'Poha', 'pohe flattened rice', 180, 3.5, 30, 5, 1.5, 1.5, 300, [{ name: 'plate', grams: 150 }]],
  ['upma', 'Upma (rava)', 'uppit suji', 150, 3.5, 22, 5.5, 1.5, 1, 330, [{ name: 'plate', grams: 180 }]],
  ['idli', 'Idli', 'idly', 130, 4, 27, 0.4, 1.5, 0.5, 250, [{ name: 'piece', grams: 40 }]],
  ['dosa', 'Dosa (plain)', 'dosai', 168, 3.9, 29, 3.7, 1, 0.5, 300, [{ name: 'piece', grams: 80 }]],
  ['masala_dosa', 'Masala Dosa', 'dosai', 170, 3.5, 26, 6, 2, 1, 330, [{ name: 'piece', grams: 180 }]],
  ['sambar', 'Sambar', 'sambhar', 65, 3, 9, 2, 2.5, 2, 380, [{ name: 'katori', grams: 150 }]],
  ['coconut_chutney', 'Coconut Chutney', 'nariyal chutney', 180, 2, 7, 16, 4, 2, 300, [{ name: 'tbsp', grams: 20 }]],
  ['besan_chilla', 'Besan Chilla', 'cheela gram flour pancake', 185, 9, 22, 7, 4, 2, 330, [{ name: 'piece', grams: 80 }]],
  ['aloo_sabzi', 'Aloo Sabzi', 'potato curry aaloo', 120, 2, 16, 5.5, 2, 1, 320, [{ name: 'katori', grams: 150 }]],
  ['mixed_veg', 'Mixed Veg Sabzi', 'sabji vegetable curry', 90, 2.5, 9, 5, 3, 3, 320, [{ name: 'katori', grams: 150 }]],
  ['bhindi', 'Bhindi Fry', 'okra ladyfinger', 110, 2, 9, 7, 3.5, 2, 300, [{ name: 'katori', grams: 100 }]],
  ['samosa', 'Samosa', 'samosa', 308, 5, 32, 17, 2.5, 2, 420, [{ name: 'piece', grams: 60 }]],
  ['sprouts', 'Moong Sprouts (raw)', 'sprouted mung salad', 30, 3, 6, 0.2, 1.8, 4.1, 6, [{ name: 'katori', grams: 100 }]],
  ['oats_raw', 'Oats (dry)', 'rolled oats', 389, 16.9, 66, 6.9, 10.6, 1, 2, [{ name: 'tbsp', grams: 10 }, { name: 'cup dry', grams: 80 }]],
  ['peanuts', 'Peanuts (raw)', 'moongphali groundnut', 567, 25.8, 16.1, 49.2, 8.5, 4.7, 18, [{ name: 'handful', grams: 30 }]],
  ['peanut_butter', 'Peanut Butter', 'pb', 588, 25, 20, 50, 6, 9, 430, [{ name: 'tbsp', grams: 16 }]],
  ['almonds', 'Almonds', 'badam', 579, 21.2, 21.6, 49.9, 12.5, 4.4, 1, [{ name: 'piece', grams: 1.2 }]],
  ['banana', 'Banana', 'kela', 89, 1.1, 23, 0.3, 2.6, 12, 1, [{ name: 'piece', grams: 118 }]],
  ['apple', 'Apple', 'seb', 52, 0.3, 14, 0.2, 2.4, 10, 1, [{ name: 'piece', grams: 180 }]],
  ['mango', 'Mango', 'aam', 60, 0.8, 15, 0.4, 1.6, 13.7, 1, [{ name: 'piece', grams: 200 }]],
  ['whey', 'Whey Protein (generic)', 'protein powder shake', 400, 80, 8, 6, 0, 4, 300, [{ name: 'scoop', grams: 30 }]],
  ['ghee', 'Ghee', 'clarified butter', 900, 0, 0, 99.8, 0, 0, 2, [{ name: 'tsp', grams: 5 }]],
  ['sugar', 'Sugar', 'cheeni shakkar', 387, 0, 100, 0, 0, 100, 1, [{ name: 'tsp', grams: 4 }]],
];
