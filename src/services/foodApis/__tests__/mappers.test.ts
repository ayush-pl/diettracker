import { mapOffProduct } from '../openFoodFacts';
import { mapUsdaFood } from '../usda';

describe('Open Food Facts mapper', () => {
  // Trimmed real response for Amul Malai Paneer
  const paneer = {
    code: '8901262180146',
    product_name: 'Amul Malai Paneer',
    brands: 'Amul',
    serving_quantity: '50',
    ingredients_analysis_tags: ['en:palm-oil-free', 'en:non-vegan', 'en:vegetarian'],
    nutriments: {
      'energy-kcal_100g': 312,
      proteins_100g: 20,
      carbohydrates_100g: 4,
      fat_100g: 24,
      sugars_100g: 4,
      sodium_100g: 0.024,
      cholesterol_100g: 0.07,
    },
  };

  it('maps nutrients per 100 g, units and diet tag', () => {
    const f = mapOffProduct(paneer)!;
    expect(f.remoteId).toBe('8901262180146');
    expect(f.barcode).toBe('8901262180146');
    expect(f.brand).toBe('Amul');
    expect(f.per100g.kcal).toBe(312);
    expect(f.per100g.protein).toBe(20);
    expect(f.per100g.sodium).toBeCloseTo(24);
    expect(f.per100g.cholesterol).toBeCloseTo(70);
    expect(f.servings).toEqual([{ name: 'serving', grams: 50 }]);
    expect(f.dietTag).toBe('veg');
  });

  it('falls back to kJ and salt, handles array brands', () => {
    const f = mapOffProduct({
      code: '1',
      product_name: 'X',
      brands: ['Haldiram'],
      nutriments: { energy_100g: 2092, salt_100g: 1 },
    })!;
    expect(f.per100g.kcal).toBeCloseTo(500);
    expect(f.per100g.sodium).toBeCloseTo(400);
    expect(f.brand).toBe('Haldiram');
    expect(f.dietTag).toBeNull();
  });

  it('rejects products without calories or name', () => {
    expect(mapOffProduct({ code: '1', product_name: 'X', nutriments: {} })).toBeNull();
    expect(mapOffProduct({ code: '1', nutriments: { 'energy-kcal_100g': 10 } })).toBeNull();
  });

  it('detects non-veg', () => {
    const f = mapOffProduct({ ...paneer, ingredients_analysis_tags: ['en:non-vegetarian'] })!;
    expect(f.dietTag).toBe('nonveg');
  });
});

describe('USDA mapper', () => {
  it('maps FDC nutrient ids and prefers kcal id 1008', () => {
    const f = mapUsdaFood({
      fdcId: 173757,
      description: 'CHICKPEAS (GARBANZO BEANS), MATURE SEEDS, COOKED, BOILED, WITHOUT SALT',
      dataType: 'SR Legacy',
      foodNutrients: [
        { nutrientId: 1008, unitName: 'KCAL', value: 164 },
        { nutrientId: 1062, unitName: 'kJ', value: 686 },
        { nutrientId: 2047, unitName: 'KCAL', value: 170 },
        { nutrientId: 1003, unitName: 'G', value: 8.86 },
        { nutrientId: 1005, unitName: 'G', value: 27.4 },
        { nutrientId: 1004, unitName: 'G', value: 2.59 },
        { nutrientId: 1079, unitName: 'G', value: 7.6 },
        { nutrientId: 2000, unitName: 'G', value: 4.8 },
        { nutrientId: 1093, unitName: 'MG', value: 7 },
        { nutrientId: 1253, unitName: 'MG', value: 0 },
      ],
    })!;
    expect(f.name).toBe('Chickpeas (Garbanzo Beans), Mature Seeds, Cooked, Boiled, Without Salt');
    expect(f.per100g).toEqual({ kcal: 164, protein: 8.86, carbs: 27.4, fat: 2.59, fiber: 7.6, sugar: 4.8, sodium: 7, cholesterol: 0 });
    expect(f.servings).toEqual([]);
  });

  it('uses branded serving size in grams', () => {
    const f = mapUsdaFood({
      fdcId: 1,
      description: 'Protein Bar',
      brandOwner: 'Acme',
      gtinUpc: '0123',
      servingSize: 60,
      servingSizeUnit: 'g',
      foodNutrients: [{ nutrientId: 2048, unitName: 'KCAL', value: 380 }],
    })!;
    expect(f.per100g.kcal).toBe(380);
    expect(f.brand).toBe('Acme');
    expect(f.barcode).toBe('0123');
    expect(f.servings).toEqual([{ name: 'serving', grams: 60 }]);
  });

  it('rejects foods without energy', () => {
    expect(mapUsdaFood({ fdcId: 1, description: 'Water', foodNutrients: [] })).toBeNull();
  });
});
