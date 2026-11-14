#!/usr/bin/env node
/**
 * Convert a nutrition CSV you are licensed to use (e.g. your own IFCT 2017 / INDB extract) into
 * src/data/seed/extraFoods.json, which is bundled with the app and merged into the food database.
 *
 * Usage: node scripts/import-foods-csv.mjs path/to/foods.csv
 *
 * Required columns (header row, any order):  id,name,kcal,protein,carbs,fat
 * Optional columns: aliases,fiber,sugar,sodium_mg,serving_name,serving_grams,tag (vegan|veg|egg|nonveg)
 * All nutrient values are per 100 g.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== '')) rows.push(row);
  return rows;
}

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/import-foods-csv.mjs path/to/foods.csv');
  process.exit(1);
}
const [header, ...data] = parseCsv(readFileSync(resolve(file), 'utf8'));
const col = Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), i]));
for (const req of ['id', 'name', 'kcal', 'protein', 'carbs', 'fat']) {
  if (!(req in col)) { console.error(`Missing required column: ${req}`); process.exit(1); }
}
const get = (r, k) => (k in col ? (r[col[k]] ?? '').trim() : '');
const num = (r, k) => { const v = parseFloat(get(r, k)); return Number.isFinite(v) ? v : 0; };
const TAGS = new Set(['vegan', 'veg', 'egg', 'nonveg']);

const seen = new Set();
const foods = [];
for (const r of data) {
  const id = get(r, 'id').replace(/[^a-z0-9_]/gi, '_').toLowerCase();
  if (!id || seen.has(id)) { console.warn(`Skipping row with empty/duplicate id: ${get(r, 'name')}`); continue; }
  seen.add(id);
  const servingG = num(r, 'serving_grams');
  const tag = get(r, 'tag').toLowerCase();
  foods.push({
    id: `extra:${id}`,
    name: get(r, 'name'),
    aliases: get(r, 'aliases'),
    kcal: num(r, 'kcal'),
    protein: num(r, 'protein'),
    carbs: num(r, 'carbs'),
    fat: num(r, 'fat'),
    fiber: num(r, 'fiber'),
    sugar: num(r, 'sugar'),
    sodium: num(r, 'sodium_mg'),
    servings: servingG > 0 ? [{ name: get(r, 'serving_name') || 'serving', grams: servingG }] : [],
    tag: TAGS.has(tag) ? tag : 'veg',
  });
}
writeFileSync(resolve('src/data/seed/extraFoods.json'), JSON.stringify(foods, null, 1) + '\n');
console.log(`Wrote ${foods.length} foods to src/data/seed/extraFoods.json — rebuild the app to include them.`);
