import type { DietTag } from '../../domain/diet';
import type { Serving } from '../../domain/units';
import extraFoods from './extraFoods.json';
import { INDIAN_FOODS } from './indianFoods';

/**
 * Curated starter food list. Values are per 100 g as eaten (cooked dishes = typical home recipe)
 * and are APPROXIMATE, compiled from public references (IFCT 2017 / NIN, USDA FoodData Central,
 * typical recipe calculations). Packaged and international foods can additionally be found online
 * via Open Food Facts and USDA from the Add-food screen.
 *
 * Diet tag: vegan (plant only) · veg (dairy) · egg · nonveg
 */
export interface SeedFood {
  id: string;
  name: string;
  aliases: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  servings: Serving[];
  tag: DietTag;
}

// Serving helpers
const katori = (g = 150): Serving => ({ name: 'katori', grams: g });
const piece = (g: number): Serving => ({ name: 'piece', grams: g });
const plate = (g: number): Serving => ({ name: 'plate', grams: g });
const glass = (g = 250): Serving => ({ name: 'glass', grams: g });
const cup = (g = 150): Serving => ({ name: 'cup', grams: g });
const tbsp = (g = 15): Serving => ({ name: 'tbsp', grams: g });
const tsp = (g = 5): Serving => ({ name: 'tsp', grams: g });
const s = (name: string, g: number): Serving => ({ name, grams: g });

type Row = [string, string, string, number, number, number, number, number, number, number, Serving[], DietTag?];

// [id, name, aliases, kcal, protein, carbs, fat, fiber, sugar, sodium mg, servings, tag=veg]
const ROWS: Row[] = [
  // ---------- Breads ----------
  ['roti', 'Roti / Chapati (plain)', 'phulka chapati wheat fulka', 264, 9, 52, 3, 7, 1, 400, [s('roti', 40)], 'vegan'],
  ['roti_ghee', 'Roti with ghee', 'chapati ghee wali', 300, 8.5, 49, 8, 6.5, 1, 390, [s('roti', 45)]],
  ['tandoori_roti', 'Tandoori Roti', 'tandoori rotti', 280, 9, 55, 2.5, 5, 1, 450, [s('roti', 60)], 'vegan'],
  ['missi_roti', 'Missi Roti', 'besan roti', 290, 11, 46, 7, 7, 1.5, 420, [s('roti', 60)]],
  ['bajra_roti', 'Bajra Roti', 'bajre ki roti pearl millet bhakri', 280, 8, 50, 5, 8, 1, 300, [s('roti', 60)], 'vegan'],
  ['jowar_roti', 'Jowar Roti / Bhakri', 'jowar bhakri sorghum', 270, 8, 55, 2.5, 7, 1, 250, [s('roti', 60)], 'vegan'],
  ['makki_roti', 'Makki di Roti', 'makki roti maize corn', 300, 6, 52, 8, 6, 1, 300, [s('roti', 70)]],
  ['ragi_roti', 'Ragi Roti', 'nachni finger millet', 260, 6.5, 52, 3.5, 9, 1, 250, [s('roti', 60)], 'vegan'],
  ['paratha', 'Paratha (plain)', 'parantha', 326, 7, 45, 13, 5, 1, 450, [piece(80)]],
  ['aloo_paratha', 'Aloo Paratha', 'aaloo parantha potato', 260, 5.5, 36, 10.5, 3.5, 1.5, 420, [piece(120)]],
  ['gobi_paratha', 'Gobi Paratha', 'cauliflower parantha', 240, 6, 34, 9.5, 4, 2, 420, [piece(120)]],
  ['paneer_paratha', 'Paneer Paratha', 'parantha', 280, 10.5, 32, 12.5, 3.5, 1.5, 420, [piece(120)]],
  ['methi_thepla', 'Methi Thepla', 'thepla fenugreek', 320, 8.5, 45, 12, 6, 1.5, 450, [piece(40)]],
  ['puri', 'Puri', 'poori', 380, 6.5, 45, 19, 3.5, 1, 350, [piece(25)]],
  ['bhatura', 'Bhatura', 'bhature', 360, 7.5, 47, 16, 2, 2, 500, [piece(80)]],
  ['naan', 'Naan (plain)', 'nan', 290, 9, 50, 5.5, 2.2, 3.5, 450, [piece(90)]],
  ['butter_naan', 'Butter Naan', 'nan', 320, 8.5, 48, 10, 2, 3.5, 480, [piece(100)]],
  ['kulcha', 'Kulcha', 'amritsari kulcha', 300, 8, 48, 8.5, 2, 3, 480, [piece(100)]],
  ['bread_white', 'Bread, white', 'double roti slice', 265, 9, 49, 3.2, 2.7, 5, 490, [s('slice', 25)], 'vegan'],
  ['bread_brown', 'Bread, brown / whole wheat', 'atta bread slice', 250, 12, 41, 3.5, 6, 6, 450, [s('slice', 28)], 'vegan'],
  ['pav', 'Pav', 'bun pao', 280, 8.5, 52, 4, 2, 5, 480, [piece(40)]],

  // ---------- Rice & grains ----------
  ['rice_white', 'Rice, white (cooked)', 'chawal steamed bhaat', 130, 2.7, 28, 0.3, 0.4, 0, 1, [katori(150), plate(250)], 'vegan'],
  ['rice_brown', 'Rice, brown (cooked)', 'chawal', 112, 2.3, 23.5, 0.8, 1.8, 0.4, 1, [katori(150)], 'vegan'],
  ['jeera_rice', 'Jeera Rice', 'cumin rice', 160, 3, 27, 4.5, 0.8, 0.3, 280, [katori(150)]],
  ['veg_pulao', 'Veg Pulao', 'pulav pilaf', 150, 3, 25, 4, 1.5, 1, 350, [katori(150)]],
  ['veg_biryani', 'Veg Biryani', 'biriyani', 170, 3.5, 26, 5.5, 2, 1.5, 400, [plate(250)]],
  ['khichdi', 'Khichdi (moong dal)', 'khichri', 120, 4, 20, 2.5, 2, 0.5, 300, [katori(200)]],
  ['curd_rice', 'Curd Rice', 'dahi chawal thayir sadam', 130, 3.5, 20, 3.5, 0.5, 2, 300, [katori(200)]],
  ['lemon_rice', 'Lemon Rice', 'chitranna', 175, 3, 28, 5.5, 1, 0.5, 350, [katori(150)], 'vegan'],
  ['sambar_rice', 'Sambar Rice', 'bisi bele bath', 140, 4, 22, 4, 2.5, 1, 400, [katori(200)]],
  ['fried_rice_veg', 'Veg Fried Rice', 'chinese fried rice', 175, 3.5, 28, 5.5, 1.5, 1.5, 550, [plate(250)], 'vegan'],
  ['poha', 'Poha', 'pohe flattened rice chivda', 180, 3.5, 30, 5, 1.5, 1.5, 300, [plate(150)], 'vegan'],
  ['upma', 'Upma (rava)', 'uppit suji sooji', 150, 3.5, 22, 5.5, 1.5, 1, 330, [plate(180)]],
  ['daliya_salted', 'Daliya (vegetable, salted)', 'dalia broken wheat', 110, 3.5, 19, 2.5, 3.5, 1, 250, [katori(200)], 'vegan'],
  ['daliya_milk', 'Daliya (sweet, with milk)', 'dalia meetha', 120, 4, 19, 3, 2, 8, 50, [katori(200)]],
  ['oats_raw', 'Oats (dry)', 'rolled oats', 389, 16.9, 66, 6.9, 10.6, 1, 2, [tbsp(10), s('cup dry', 80)], 'vegan'],
  ['oats_milk', 'Oats cooked in milk', 'porridge', 110, 5, 15, 3.5, 1.5, 4.5, 45, [katori(200)]],
  ['quinoa', 'Quinoa (cooked)', 'kinwa', 120, 4.4, 21, 1.9, 2.8, 0.9, 7, [katori(150)], 'vegan'],
  ['muesli', 'Muesli (no added sugar)', 'granola cereal', 370, 10, 66, 6, 8, 12, 30, [s('bowl dry', 45)], 'vegan'],
  ['cornflakes', 'Cornflakes', 'cereal', 375, 7, 84, 0.9, 3, 9, 700, [s('bowl dry', 30)], 'vegan'],
  ['vermicelli_upma', 'Vermicelli Upma', 'semiya seviyan', 160, 4, 26, 4.5, 1.5, 1, 300, [plate(180)]],
  ['pasta_veg', 'Pasta (veg, red sauce)', 'penne arrabbiata', 150, 5, 24, 4, 2, 3, 350, [plate(250)]],
  ['maggi', 'Instant Noodles (cooked)', 'maggi noodles', 190, 4, 27, 7.5, 1, 1, 650, [s('pack cooked', 220)]],

  // ---------- Dals & legumes ----------
  ['dal_tadka', 'Dal Tadka (toor/arhar)', 'daal toor arhar yellow dal', 105, 5.5, 14, 3, 3, 1, 350, [katori(150)]],
  ['dal_fry', 'Dal Fry', 'daal', 120, 6, 14, 4.5, 3, 1, 380, [katori(150)]],
  ['moong_dal', 'Moong Dal (cooked)', 'daal mung yellow dhuli', 105, 7, 18, 0.5, 7.6, 2, 250, [katori(150)], 'vegan'],
  ['masoor_dal', 'Masoor Dal', 'red lentil daal', 110, 7, 16, 2, 4, 1, 300, [katori(150)], 'vegan'],
  ['chana_dal', 'Chana Dal', 'bengal gram daal', 130, 7, 18, 3.5, 5, 1, 330, [katori(150)]],
  ['urad_dal', 'Urad Dal (dhuli)', 'white urad daal', 115, 7, 15, 3, 4, 1, 300, [katori(150)]],
  ['dal_makhani', 'Dal Makhani', 'kali dal maa ki daal', 150, 6, 14, 8, 4.5, 1.5, 400, [katori(150)]],
  ['panchmel_dal', 'Panchmel Dal', 'mixed dal', 115, 6.5, 15, 3.5, 4, 1, 330, [katori(150)]],
  ['rajma', 'Rajma Curry', 'kidney beans rajmah', 125, 6, 16, 4, 5, 1.5, 380, [katori(150)]],
  ['chole', 'Chole / Chana Masala', 'chickpea chhole channa', 150, 6.5, 20, 5, 6, 2, 400, [katori(150)]],
  ['kala_chana', 'Kala Chana (boiled)', 'black chickpea', 165, 9, 27, 2.6, 7.6, 4.8, 7, [katori(100)], 'vegan'],
  ['kabuli_chana_boiled', 'Chickpeas (boiled)', 'kabuli chana chole boiled', 164, 8.9, 27, 2.6, 7.6, 4.8, 7, [katori(100)], 'vegan'],
  ['rajma_boiled', 'Kidney Beans (boiled)', 'rajma boiled', 127, 8.7, 22.8, 0.5, 6.4, 0.3, 2, [katori(100)], 'vegan'],
  ['sambar', 'Sambar', 'sambhar', 65, 3, 9, 2, 2.5, 2, 380, [katori(150)], 'vegan'],
  ['rasam', 'Rasam', 'saaru', 35, 1, 5, 1.2, 1, 1.5, 400, [katori(150)], 'vegan'],
  ['kadhi', 'Kadhi (pakoda)', 'kadhi pakora curry', 110, 4, 9, 6.5, 1, 3, 400, [katori(150)]],
  ['sprouts', 'Moong Sprouts (raw)', 'sprouted mung salad', 30, 3, 6, 0.2, 1.8, 4.1, 6, [katori(100)], 'vegan'],
  ['sprouts_chaat', 'Sprouts Chaat', 'moong sprout salad', 80, 5, 12, 1.5, 3, 3, 250, [katori(150)], 'vegan'],
  ['soya_chunks', 'Soya Chunks (dry)', 'nutrela soy chunks meal maker', 345, 52, 33, 0.5, 13, 7, 10, [s('katori dry', 30)], 'vegan'],
  ['soya_curry', 'Soya Chunk Curry', 'nutrela sabzi', 140, 12, 9, 6, 4, 2, 380, [katori(150)], 'vegan'],
  ['tofu', 'Tofu (firm)', 'soy paneer bean curd', 144, 17.3, 2.8, 8.7, 2.3, 0.6, 14, [s('cube', 15), s('block', 200)], 'vegan'],
  ['tofu_bhurji', 'Tofu Bhurji', 'scrambled tofu', 160, 13, 5, 10, 2, 2, 350, [katori(120)], 'vegan'],

  // ---------- Paneer & dairy dishes ----------
  ['paneer', 'Paneer (raw)', 'cottage cheese', 265, 18.3, 1.2, 20.8, 0, 1.2, 20, [s('cube', 15), s('100 g pack', 100)]],
  ['paneer_low_fat', 'Paneer, low fat', 'light paneer cottage cheese', 180, 20, 4, 9, 0, 3, 30, [s('cube', 15)]],
  ['paneer_bhurji', 'Paneer Bhurji', 'scrambled paneer', 230, 14, 5, 17, 1, 2.5, 380, [katori(120)]],
  ['palak_paneer', 'Palak Paneer', 'saag paneer spinach', 145, 7, 6, 10.5, 2, 2, 350, [katori(150)]],
  ['matar_paneer', 'Matar Paneer', 'mutter paneer peas', 160, 7.5, 9, 11, 3, 3, 380, [katori(150)]],
  ['shahi_paneer', 'Shahi Paneer', 'paneer butter masala makhani', 220, 8, 9, 17, 1.5, 4, 420, [katori(150)]],
  ['kadai_paneer', 'Kadai Paneer', 'karahi paneer', 190, 9, 7, 14.5, 2, 3, 400, [katori(150)]],
  ['paneer_tikka', 'Paneer Tikka', 'tandoori paneer', 240, 16, 6, 17, 1, 2.5, 450, [piece(30)]],
  ['malai_kofta', 'Malai Kofta', 'kofta curry', 230, 5.5, 13, 17.5, 2, 4, 400, [katori(150)]],

  // ---------- Vegetables / sabzi ----------
  ['aloo_sabzi', 'Aloo Sabzi', 'potato curry aaloo', 120, 2, 16, 5.5, 2, 1, 320, [katori(150)], 'vegan'],
  ['aloo_gobi', 'Aloo Gobi', 'potato cauliflower', 105, 2.5, 11, 6, 3, 2.5, 330, [katori(150)], 'vegan'],
  ['jeera_aloo', 'Jeera Aloo', 'cumin potato', 140, 2, 18, 7, 2, 1, 330, [katori(150)], 'vegan'],
  ['mixed_veg', 'Mixed Veg Sabzi', 'sabji vegetable curry', 90, 2.5, 9, 5, 3, 3, 320, [katori(150)], 'vegan'],
  ['bhindi', 'Bhindi Fry', 'okra ladyfinger bhindi masala', 110, 2, 9, 7, 3.5, 2, 300, [katori(100)], 'vegan'],
  ['baingan_bharta', 'Baingan Bharta', 'brinjal eggplant bharta', 95, 2, 8, 6.5, 3.5, 4, 320, [katori(150)], 'vegan'],
  ['lauki_sabzi', 'Lauki Sabzi', 'bottle gourd ghiya doodhi', 55, 1, 5, 3.5, 2, 2.5, 280, [katori(150)], 'vegan'],
  ['tinda_sabzi', 'Tinda Sabzi', 'round gourd', 60, 1.2, 6, 3.5, 2, 2.5, 280, [katori(150)], 'vegan'],
  ['karela_sabzi', 'Karela Sabzi', 'bitter gourd', 95, 2, 8, 6.5, 3, 2, 300, [katori(100)], 'vegan'],
  ['cabbage_sabzi', 'Patta Gobi Sabzi', 'cabbage stir fry', 70, 1.5, 6, 4.5, 2.5, 3, 280, [katori(150)], 'vegan'],
  ['beans_sabzi', 'Beans Sabzi', 'french beans poriyal', 80, 2, 7, 5, 3, 2.5, 280, [katori(150)], 'vegan'],
  ['palak_sabzi', 'Palak / Saag', 'spinach sarson ka saag', 85, 3, 6, 5.5, 3, 1, 330, [katori(150)]],
  ['matar_mushroom', 'Mushroom Matar', 'mushroom masala peas', 100, 4, 8, 6, 3, 3, 350, [katori(150)], 'vegan'],
  ['pav_bhaji_bhaji', 'Pav Bhaji (bhaji only)', 'bhaji', 130, 3, 14, 7, 3.5, 4, 450, [katori(150)]],
  ['avial', 'Avial', 'aviyal kerala', 110, 2.5, 8, 7.5, 3, 2.5, 250, [katori(150)]],
  ['poriyal', 'Poriyal (veg + coconut)', 'thoran', 90, 2.5, 8, 5.5, 3, 2.5, 250, [katori(100)], 'vegan'],
  ['raita', 'Raita (boondi / cucumber)', 'dahi raita', 70, 3, 6, 3.5, 0.5, 4, 250, [katori(100)]],
  ['green_salad', 'Green Salad', 'kachumber cucumber tomato onion', 20, 1, 4, 0.2, 1.5, 2.5, 5, [plate(100)], 'vegan'],

  // ---------- South Indian ----------
  ['idli', 'Idli', 'idly', 130, 4, 27, 0.4, 1.5, 0.5, 250, [piece(40)], 'vegan'],
  ['rava_idli', 'Rava Idli', 'semolina idli', 170, 4.5, 24, 6, 1.5, 2, 350, [piece(50)]],
  ['dosa', 'Dosa (plain)', 'dosai', 168, 3.9, 29, 3.7, 1, 0.5, 300, [piece(80)], 'vegan'],
  ['masala_dosa', 'Masala Dosa', 'dosai', 170, 3.5, 26, 6, 2, 1, 330, [piece(180)]],
  ['rava_dosa', 'Rava Dosa', 'semolina dosai', 210, 4, 28, 9, 1, 1, 350, [piece(100)]],
  ['uttapam', 'Uttapam (onion)', 'uthappam', 160, 4, 26, 4.5, 2, 1.5, 300, [piece(120)], 'vegan'],
  ['medu_vada', 'Medu Vada', 'vadai urad vada', 290, 9, 28, 16, 4, 1, 400, [piece(40)], 'vegan'],
  ['appam', 'Appam', 'hoppers', 150, 2.5, 30, 2, 1, 2, 150, [piece(60)], 'vegan'],
  ['pongal', 'Ven Pongal', 'khara pongal', 150, 4.5, 21, 5.5, 1.5, 0.5, 300, [katori(200)]],
  ['coconut_chutney', 'Coconut Chutney', 'nariyal chutney', 180, 2, 7, 16, 4, 2, 300, [tbsp(20)], 'vegan'],
  ['tomato_chutney', 'Tomato Chutney', 'thakkali chutney', 90, 1.5, 9, 5.5, 1.5, 5, 350, [tbsp(20)], 'vegan'],
  ['green_chutney', 'Green Chutney (mint-coriander)', 'pudina dhaniya chutney', 40, 2, 6, 1, 3, 2, 400, [tbsp(15)], 'vegan'],

  // ---------- Breakfast & snacks ----------
  ['besan_chilla', 'Besan Chilla', 'cheela gram flour pancake', 185, 9, 22, 7, 4, 2, 330, [piece(80)], 'vegan'],
  ['moong_chilla', 'Moong Dal Chilla', 'cheela pesarattu', 160, 9.5, 20, 5, 4, 1.5, 300, [piece(80)], 'vegan'],
  ['dhokla', 'Dhokla (khaman)', 'khaman dhokla', 160, 6.5, 22, 5, 2, 4, 450, [piece(35)]],
  ['sabudana_khichdi', 'Sabudana Khichdi', 'sago tapioca', 220, 3, 33, 9, 1.5, 1, 300, [plate(150)], 'vegan'],
  ['samosa', 'Samosa', 'samosa', 308, 5, 32, 17, 2.5, 2, 420, [piece(60)], 'vegan'],
  ['kachori', 'Kachori', 'khasta kachori', 400, 8, 40, 23, 4, 2, 450, [piece(50)]],
  ['pakora', 'Pakora (mixed veg)', 'pakoda bhajiya bhaji', 290, 7, 26, 17, 4, 2, 400, [piece(20)], 'vegan'],
  ['vada_pav', 'Vada Pav', 'wada pao', 290, 6.5, 40, 11.5, 3, 4, 500, [piece(130)], 'vegan'],
  ['pav_bhaji', 'Pav Bhaji (with 2 pav)', 'pao bhaji', 190, 5, 26, 7.5, 3, 4.5, 470, [plate(300)]],
  ['pani_puri', 'Pani Puri', 'golgappa puchka', 180, 3.5, 30, 5, 2.5, 4, 350, [piece(20)], 'vegan'],
  ['bhel_puri', 'Bhel Puri', 'bhelpuri', 200, 5, 33, 5.5, 3, 5, 400, [plate(150)], 'vegan'],
  ['sev_puri', 'Sev Puri', 'papdi chaat', 270, 6, 32, 13.5, 3, 5, 450, [plate(150)]],
  ['aloo_tikki', 'Aloo Tikki', 'potato patty', 200, 3, 26, 9.5, 2.5, 1, 400, [piece(60)], 'vegan'],
  ['chole_bhature', 'Chole Bhature (1 plate)', 'chhole bhature', 260, 7, 33, 11.5, 4, 2.5, 470, [plate(350)]],
  ['dabeli', 'Dabeli', 'kutchi dabeli', 260, 5.5, 38, 9.5, 3, 7, 450, [piece(110)]],
  ['momos_veg_steamed', 'Veg Momos (steamed)', 'dumplings', 160, 4.5, 26, 4, 2, 2, 400, [piece(25)], 'vegan'],
  ['sandwich_veg', 'Veg Sandwich', 'bombay sandwich', 210, 6, 30, 7, 3, 4, 450, [piece(150)]],
  ['sandwich_grilled_cheese', 'Grilled Cheese Sandwich', 'toast', 300, 11, 30, 15, 2, 4, 650, [piece(130)]],
  ['pizza_veg', 'Pizza (veg, cheese)', 'margherita', 260, 11, 32, 10, 2, 3.5, 600, [s('slice', 100)]],
  ['burger_veg', 'Veg Burger', 'aloo tikki burger', 250, 6, 32, 10.5, 3, 5, 520, [piece(150)]],
  ['french_fries', 'French Fries', 'chips fries', 312, 3.4, 41, 15, 3.8, 0.3, 210, [s('medium', 110)], 'vegan'],
  ['namkeen_bhujia', 'Namkeen / Bhujia', 'aloo bhujia mixture sev', 550, 13, 45, 36, 6, 3, 900, [s('handful', 25)], 'vegan'],
  ['makhana_roasted', 'Makhana (roasted)', 'fox nut lotus seed phool makhana', 380, 9.7, 77, 2, 14.5, 0, 50, [s('cup', 15)], 'vegan'],
  ['chana_roasted', 'Roasted Chana', 'bhuna chana', 370, 22, 58, 5.5, 17, 9, 25, [s('handful', 30)], 'vegan'],
  ['popcorn', 'Popcorn (salted, light)', 'makka', 430, 11, 62, 15, 12, 1, 600, [cup(10)], 'vegan'],
  ['biscuits_marie', 'Marie Biscuits', 'biscuit cookie', 440, 7.5, 76, 11, 2, 22, 380, [piece(7)], 'vegan'],
  ['biscuits_digestive', 'Digestive Biscuits', 'oats biscuit', 480, 7, 65, 21, 4, 18, 450, [piece(15)]],
  ['khakhra', 'Khakhra', 'gujarati khakra', 400, 12, 64, 11, 9, 2, 600, [piece(20)], 'vegan'],

  // ---------- Sweets ----------
  ['gulab_jamun', 'Gulab Jamun', 'gulabjamun', 380, 5, 52, 17, 0.5, 40, 50, [piece(40)]],
  ['rasgulla', 'Rasgulla', 'rasagola', 186, 4, 40, 1.8, 0, 37, 20, [piece(50)]],
  ['jalebi', 'Jalebi', 'jilebi', 400, 2.5, 66, 15, 0.5, 50, 20, [piece(25)], 'vegan'],
  ['kheer', 'Kheer (rice)', 'payasam rice pudding', 140, 4, 21, 4.5, 0.2, 15, 50, [katori(150)]],
  ['gajar_halwa', 'Gajar ka Halwa', 'carrot halwa', 250, 4.5, 30, 13, 2, 25, 60, [katori(100)]],
  ['suji_halwa', 'Suji Halwa', 'sooji rawa sheera rava kesari', 330, 4, 45, 15, 1, 25, 30, [katori(100)]],
  ['besan_ladoo', 'Besan Ladoo', 'laddu', 480, 10, 50, 27, 3, 30, 20, [piece(35)]],
  ['motichoor_ladoo', 'Motichoor Ladoo', 'boondi laddu', 430, 6, 55, 21, 1, 38, 20, [piece(35)]],
  ['kaju_katli', 'Kaju Katli', 'kaju barfi', 470, 10, 55, 24, 1.5, 45, 15, [piece(15)]],
  ['barfi', 'Milk Barfi', 'burfi', 400, 9, 55, 16, 0, 45, 60, [piece(30)]],
  ['rasmalai', 'Rasmalai', 'ras malai', 220, 6.5, 26, 10, 0, 23, 60, [piece(70)]],
  ['shrikhand', 'Shrikhand', 'sweet hung curd', 250, 6, 38, 8, 0, 36, 40, [katori(100)]],
  ['ice_cream', 'Ice Cream (vanilla)', 'icecream kulfi', 207, 3.5, 24, 11, 0.7, 21, 80, [s('scoop', 65)]],
  ['dark_chocolate', 'Dark Chocolate (70%)', 'chocolate', 600, 8, 46, 43, 11, 24, 20, [s('square', 10)], 'vegan'],
  ['milk_chocolate', 'Milk Chocolate', 'dairy milk chocolate', 535, 7.7, 59, 30, 3.4, 52, 80, [s('bar', 40)]],

  // ---------- Dairy & drinks ----------
  ['dahi', 'Curd / Dahi (whole milk)', 'yogurt yoghurt dahi', 61, 3.5, 4.7, 3.3, 0, 4.7, 46, [katori(150)]],
  ['dahi_low_fat', 'Curd, low fat', 'toned dahi yogurt', 50, 4, 5.5, 1.5, 0, 5, 50, [katori(150)]],
  ['greek_yogurt', 'Greek Yogurt (plain, low fat)', 'hung curd skyr', 73, 9.5, 3.9, 1.9, 0, 3.6, 34, [cup(170)]],
  ['milk_toned', 'Milk, toned (3% fat)', 'doodh', 58, 3.1, 4.7, 3, 0, 4.7, 44, [glass(250), cup(150)]],
  ['milk_double_toned', 'Milk, double toned (1.5%)', 'doodh skim', 45, 3.2, 4.8, 1.5, 0, 4.8, 44, [glass(250)]],
  ['milk_whole', 'Milk, full cream', 'doodh', 61, 3.2, 4.8, 3.3, 0, 5, 43, [glass(250)]],
  ['milk_buffalo', 'Milk, buffalo', 'bhains doodh', 97, 3.75, 5.2, 6.9, 0, 5.2, 52, [glass(250)]],
  ['soy_milk', 'Soy Milk (unsweetened)', 'soya milk', 33, 2.9, 1.7, 1.6, 0.5, 0.5, 50, [glass(250)], 'vegan'],
  ['almond_milk', 'Almond Milk (unsweetened)', 'badam milk plant', 15, 0.6, 0.6, 1.1, 0.3, 0, 70, [glass(250)], 'vegan'],
  ['buttermilk', 'Buttermilk / Chaas', 'chhach salted mattha', 30, 1.6, 2.4, 1.5, 0, 2.4, 200, [glass(250)]],
  ['lassi_sweet', 'Lassi (sweet)', 'meethi lassi', 95, 3, 15, 2.5, 0, 14.5, 50, [glass(250)]],
  ['masala_chai', 'Masala Chai (milk + sugar)', 'tea chai', 45, 1.5, 7, 1.3, 0, 6.5, 20, [cup(150)]],
  ['chai_no_sugar', 'Chai (milk, no sugar)', 'tea phika', 25, 1.4, 2, 1.2, 0, 2, 20, [cup(150)]],
  ['coffee_milk', 'Coffee with milk + sugar', 'filter coffee', 55, 2, 8, 1.7, 0, 7.5, 25, [cup(150)]],
  ['black_coffee', 'Black Coffee', 'americano', 1, 0.1, 0, 0, 0, 0, 2, [cup(200)], 'vegan'],
  ['green_tea', 'Green Tea', 'tea', 1, 0, 0.2, 0, 0, 0, 1, [cup(200)], 'vegan'],
  ['nimbu_pani', 'Nimbu Pani (with sugar)', 'lemonade shikanji', 35, 0.1, 9, 0, 0.1, 8.5, 150, [glass(250)], 'vegan'],
  ['coconut_water', 'Coconut Water', 'nariyal pani', 19, 0.7, 3.7, 0.2, 1.1, 2.6, 105, [glass(250)], 'vegan'],
  ['cola', 'Cola / Soft Drink', 'coke pepsi soda', 42, 0, 10.6, 0, 0, 10.6, 4, [s('can', 330)], 'vegan'],
  ['orange_juice', 'Orange Juice (fresh)', 'santra juice', 45, 0.7, 10.4, 0.2, 0.2, 8.4, 1, [glass(250)], 'vegan'],
  ['sugarcane_juice', 'Sugarcane Juice', 'ganne ka ras', 60, 0.2, 15, 0, 0, 14, 10, [glass(250)], 'vegan'],
  ['whey', 'Whey Protein (generic)', 'protein powder shake', 400, 80, 8, 6, 0, 4, 300, [s('scoop', 30)]],
  ['plant_protein', 'Plant Protein Powder (generic)', 'pea protein vegan', 380, 75, 8, 7, 4, 2, 600, [s('scoop', 30)], 'vegan'],
  ['cheese_slice', 'Cheese Slice (processed)', 'amul cheese', 300, 18, 6, 23, 0, 5, 1200, [s('slice', 20)]],
  ['butter', 'Butter', 'makhan', 717, 0.9, 0.1, 81, 0, 0.1, 640, [tsp(5), tbsp(14)]],
  ['ghee', 'Ghee', 'clarified butter', 900, 0, 0, 99.8, 0, 0, 2, [tsp(5), tbsp(14)]],
  ['oil', 'Cooking Oil (any)', 'refined mustard sunflower groundnut olive tel', 884, 0, 0, 100, 0, 0, 0, [tsp(5), tbsp(14)], 'vegan'],
  ['cream', 'Fresh Cream', 'malai', 340, 2.1, 2.8, 36, 0, 2.9, 30, [tbsp(15)]],

  // ---------- Fruits ----------
  ['banana', 'Banana', 'kela', 89, 1.1, 23, 0.3, 2.6, 12, 1, [piece(118)], 'vegan'],
  ['apple', 'Apple', 'seb', 52, 0.3, 14, 0.2, 2.4, 10, 1, [piece(180)], 'vegan'],
  ['mango', 'Mango', 'aam', 60, 0.8, 15, 0.4, 1.6, 13.7, 1, [piece(200)], 'vegan'],
  ['orange', 'Orange', 'santra narangi', 47, 0.9, 12, 0.1, 2.4, 9.4, 0, [piece(130)], 'vegan'],
  ['papaya', 'Papaya', 'papita', 43, 0.5, 11, 0.3, 1.7, 7.8, 8, [katori(150)], 'vegan'],
  ['guava', 'Guava', 'amrood peru', 68, 2.6, 14, 1, 5.4, 9, 2, [piece(100)], 'vegan'],
  ['watermelon', 'Watermelon', 'tarbooz', 30, 0.6, 7.6, 0.2, 0.4, 6.2, 1, [katori(150)], 'vegan'],
  ['muskmelon', 'Muskmelon', 'kharbuja cantaloupe', 34, 0.8, 8, 0.2, 0.9, 7.9, 16, [katori(150)], 'vegan'],
  ['pomegranate', 'Pomegranate', 'anar', 83, 1.7, 19, 1.2, 4, 13.7, 3, [katori(100)], 'vegan'],
  ['grapes', 'Grapes', 'angoor', 69, 0.7, 18, 0.2, 0.9, 15.5, 2, [katori(100)], 'vegan'],
  ['pineapple', 'Pineapple', 'ananas', 50, 0.5, 13, 0.1, 1.4, 10, 1, [katori(150)], 'vegan'],
  ['chikoo', 'Chikoo', 'sapota sapodilla', 83, 0.4, 20, 1.1, 5.3, 14.7, 12, [piece(100)], 'vegan'],
  ['pear', 'Pear', 'nashpati', 57, 0.4, 15, 0.1, 3.1, 9.8, 1, [piece(180)], 'vegan'],
  ['strawberry', 'Strawberries', 'strawberry', 32, 0.7, 7.7, 0.3, 2, 4.9, 1, [katori(150)], 'vegan'],
  ['dates', 'Dates', 'khajoor', 282, 2.5, 75, 0.4, 8, 63, 2, [piece(8)], 'vegan'],
  ['raisins', 'Raisins', 'kishmish', 299, 3.1, 79, 0.5, 3.7, 59, 11, [tbsp(10)], 'vegan'],
  ['amla', 'Amla', 'indian gooseberry', 44, 0.9, 10, 0.6, 4.3, 0, 1, [piece(25)], 'vegan'],

  // ---------- Vegetables (raw) ----------
  ['potato_boiled', 'Potato (boiled)', 'aloo', 87, 1.9, 20, 0.1, 1.8, 0.9, 5, [piece(150)], 'vegan'],
  ['sweet_potato', 'Sweet Potato (boiled)', 'shakarkandi', 76, 1.4, 17.7, 0.1, 2.5, 5.7, 27, [piece(150)], 'vegan'],
  ['corn_boiled', 'Sweet Corn (boiled)', 'bhutta makka', 96, 3.4, 21, 1.5, 2.4, 4.5, 1, [cup(150), s('cob', 100)], 'vegan'],
  ['cucumber', 'Cucumber', 'kheera kakdi', 15, 0.7, 3.6, 0.1, 0.5, 1.7, 2, [piece(200)], 'vegan'],
  ['tomato', 'Tomato (raw)', 'tamatar', 18, 0.9, 3.9, 0.2, 1.2, 2.6, 5, [piece(120)], 'vegan'],
  ['carrot', 'Carrot', 'gajar', 41, 0.9, 9.6, 0.2, 2.8, 4.7, 69, [piece(70)], 'vegan'],
  ['onion', 'Onion (raw)', 'pyaz kanda', 40, 1.1, 9.3, 0.1, 1.7, 4.2, 4, [piece(110)], 'vegan'],
  ['broccoli', 'Broccoli', 'hari gobi', 34, 2.8, 6.6, 0.4, 2.6, 1.7, 33, [cup(90)], 'vegan'],
  ['spinach_raw', 'Spinach (raw)', 'palak', 23, 2.9, 3.6, 0.4, 2.2, 0.4, 79, [cup(30)], 'vegan'],
  ['mushroom', 'Mushroom', 'khumb', 22, 3.1, 3.3, 0.3, 1, 2, 5, [cup(70)], 'vegan'],
  ['green_peas', 'Green Peas', 'matar', 81, 5.4, 14.5, 0.4, 5.1, 5.7, 5, [katori(100)], 'vegan'],

  // ---------- Nuts & seeds ----------
  ['peanuts', 'Peanuts (raw)', 'moongphali groundnut', 567, 25.8, 16.1, 49.2, 8.5, 4.7, 18, [s('handful', 30)], 'vegan'],
  ['peanuts_roasted', 'Peanuts (roasted, salted)', 'moongphali', 585, 24, 21, 49.7, 8, 4.2, 410, [s('handful', 30)], 'vegan'],
  ['peanut_butter', 'Peanut Butter', 'pb', 588, 25, 20, 50, 6, 9, 430, [tbsp(16)], 'vegan'],
  ['almonds', 'Almonds', 'badam', 579, 21.2, 21.6, 49.9, 12.5, 4.4, 1, [piece(1.2), s('handful', 28)], 'vegan'],
  ['cashews', 'Cashews', 'kaju', 553, 18.2, 30, 43.9, 3.3, 5.9, 12, [piece(1.5), s('handful', 28)], 'vegan'],
  ['walnuts', 'Walnuts', 'akhrot', 654, 15.2, 13.7, 65.2, 6.7, 2.6, 2, [s('half', 2.5), s('handful', 28)], 'vegan'],
  ['pistachios', 'Pistachios', 'pista', 560, 20, 27, 45, 10.6, 7.7, 1, [s('handful', 28)], 'vegan'],
  ['chia_seeds', 'Chia Seeds', 'chia', 486, 16.5, 42, 30.7, 34.4, 0, 16, [tbsp(12)], 'vegan'],
  ['flax_seeds', 'Flax Seeds', 'alsi', 534, 18.3, 28.9, 42.2, 27.3, 1.6, 30, [tbsp(10)], 'vegan'],
  ['pumpkin_seeds', 'Pumpkin Seeds', 'kaddu ke beej', 559, 30, 10.7, 49, 6, 1.4, 7, [tbsp(10)], 'vegan'],
  ['sunflower_seeds', 'Sunflower Seeds', 'surajmukhi beej', 584, 20.8, 20, 51.5, 8.6, 2.6, 9, [tbsp(10)], 'vegan'],

  // ---------- Staples & condiments ----------
  ['sugar', 'Sugar', 'cheeni shakkar', 387, 0, 100, 0, 0, 100, 1, [tsp(4)], 'vegan'],
  ['jaggery', 'Jaggery', 'gur', 383, 0.4, 98, 0.1, 0, 85, 30, [tsp(5), piece(10)], 'vegan'],
  ['honey', 'Honey', 'shahad', 304, 0.3, 82, 0, 0.2, 82, 4, [tsp(7), tbsp(21)]],
  ['pickle', 'Pickle (oil based)', 'achaar achar', 180, 1.5, 6, 17, 2, 2, 2500, [tsp(10)], 'vegan'],
  ['papad', 'Papad (roasted)', 'papadum', 370, 25, 60, 3, 9, 1, 1750, [piece(12)], 'vegan'],
  ['ketchup', 'Tomato Ketchup', 'sauce', 101, 1, 27, 0.1, 0.3, 22, 900, [tbsp(17)], 'vegan'],
  ['mayonnaise', 'Mayonnaise (eggless)', 'mayo', 600, 1, 8, 62, 0, 4, 600, [tbsp(15)]],
  ['atta', 'Whole Wheat Flour (atta)', 'gehu flour', 340, 12, 69, 1.9, 11, 0.4, 2, [cup(120)], 'vegan'],
  ['besan', 'Gram Flour (besan)', 'chickpea flour', 387, 22, 58, 6.7, 11, 11, 64, [tbsp(10)], 'vegan'],

  // ---------- Eggs (eggetarian) ----------
  ['egg_boiled', 'Egg (boiled)', 'anda ande', 155, 12.6, 1.1, 10.6, 0, 1.1, 124, [piece(50)], 'egg'],
  ['egg_white', 'Egg White (boiled)', 'anda safedi', 52, 10.9, 0.7, 0.2, 0, 0.7, 166, [piece(33)], 'egg'],
  ['omelette', 'Omelette (masala)', 'anda omlet', 185, 11, 2.5, 14.5, 0.5, 1.5, 350, [s('2-egg', 120)], 'egg'],
  ['egg_bhurji', 'Egg Bhurji', 'anda bhurji scrambled', 190, 11.5, 3, 15, 0.8, 1.5, 380, [katori(120)], 'egg'],
  ['egg_curry', 'Egg Curry', 'anda curry', 150, 8, 5, 11, 1, 2, 400, [katori(150)], 'egg'],

  // ---------- Non-veg (for other users) ----------
  ['chicken_breast', 'Chicken Breast (cooked)', 'murgh', 165, 31, 0, 3.6, 0, 0, 74, [piece(120)], 'nonveg'],
  ['chicken_curry', 'Chicken Curry', 'murgh masala restaurant', 160, 15, 4, 9.5, 1, 2, 400, [katori(150)], 'nonveg'],
  ['butter_chicken', 'Butter Chicken', 'murgh makhani', 210, 14, 6, 14.5, 1, 3.5, 450, [katori(150)], 'nonveg'],
  ['chicken_biryani', 'Chicken Biryani', 'biriyani', 185, 9, 23, 6.5, 1, 1, 400, [plate(300)], 'nonveg'],
  ['tandoori_chicken', 'Tandoori Chicken', 'tikka', 190, 26, 3, 8, 0.5, 1.5, 500, [piece(100)], 'nonveg'],
  ['fish_curry', 'Fish Curry', 'machli macher jhol', 130, 13, 4, 7, 1, 1.5, 400, [katori(150)], 'nonveg'],
  ['mutton_curry', 'Mutton Curry', 'gosht rogan josh', 210, 16, 4, 14.5, 1, 1.5, 420, [katori(150)], 'nonveg'],
  ['prawns_curry', 'Prawn Curry', 'jhinga', 140, 15, 4, 7, 1, 1.5, 450, [katori(150)], 'nonveg'],
];

const CURATED: SeedFood[] = ROWS.map(
  ([id, name, aliases, kcal, protein, carbs, fat, fiber, sugar, sodium, servings, tag]) => ({
    id: `seed:${id}`,
    name,
    aliases,
    kcal,
    protein,
    carbs,
    fat,
    fiber,
    sugar,
    sodium,
    servings,
    tag: tag ?? 'veg',
  }),
);

/** Curated list + any extra foods imported with scripts/import-foods-csv.mjs. */
export const STARTER_FOODS: SeedFood[] = [...CURATED, ...INDIAN_FOODS, ...(extraFoods as SeedFood[])];
