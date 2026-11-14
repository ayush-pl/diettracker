import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { createFood } from '../data/repos/foodRepo';
import { perServingToPer100g, ZERO_NUTRIENTS } from '../domain/nutrition';
import type { Nutrients } from '../domain/types';
import { useRequiredProfile } from '../state/ProfileContext';
import { Body, Button, Card, ChipGroup, Field, Label, styles } from '../ui/components';

const FIELDS: { key: keyof Nutrients; label: string }[] = [
  { key: 'kcal', label: 'Calories (kcal)' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
  { key: 'fiber', label: 'Fiber (g)' },
  { key: 'sugar', label: 'Sugar (g)' },
  { key: 'sodium', label: 'Sodium (mg)' },
  { key: 'cholesterol', label: 'Cholesterol (mg)' },
];

export default function CustomFood() {
  const db = useSQLiteContext();
  const { profile } = useRequiredProfile();
  const params = useLocalSearchParams<{ name?: string; meal?: string; date?: string }>();

  const [name, setName] = useState(params.name ?? '');
  const [brand, setBrand] = useState('');
  const [basis, setBasis] = useState<'100g' | 'serving'>('serving');
  const [servingName, setServingName] = useState('serving');
  const [servingGrams, setServingGrams] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});

  const n = (s: string | undefined) => {
    const v = parseFloat((s ?? '').replace(',', '.'));
    return Number.isFinite(v) ? v : 0;
  };
  const grams = n(servingGrams);
  const valid = name.trim().length > 0 && n(values.kcal) >= 0 && values.kcal !== undefined && values.kcal !== '' &&
    (basis === '100g' || grams > 0);

  async function onSave() {
    if (!valid) return;
    const entered: Nutrients = { ...ZERO_NUTRIENTS };
    for (const f of FIELDS) entered[f.key] = n(values[f.key]);
    const per100g = basis === 'serving' ? perServingToPer100g(entered, grams) : entered;
    const servings = grams > 0 ? [{ name: servingName.trim() || 'serving', grams }] : [];
    const id = await createFood(db, profile.id, { name, brand: brand.trim() || null, per100g, servings });
    // Continue straight to logging the new food
    router.replace({ pathname: '/add-food', params: { foodId: id, meal: params.meal ?? '', date: params.date ?? '' } });
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      <Card>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Mom's besan ladoo" />
        <Field label="Brand (optional)" value={brand} onChangeText={setBrand} />
        <Label>Nutrition values are</Label>
        <ChipGroup
          value={basis}
          onChange={setBasis}
          options={[{ value: 'serving', label: 'Per serving' }, { value: '100g', label: 'Per 100 g' }]}
        />
        <View style={[styles.row, { gap: 10 }]}>
          <View style={{ flex: 1 }}>
            <Field label="Serving name" value={servingName} onChangeText={setServingName} placeholder="piece, katori…" />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label={basis === 'serving' ? 'Serving size (g)' : 'Serving (g, optional)'}
              value={servingGrams}
              onChangeText={setServingGrams}
              keyboardType="decimal-pad"
            />
          </View>
        </View>
      </Card>
      <Card>
        {FIELDS.map((f) => (
          <Field
            key={f.key}
            label={f.label}
            value={values[f.key] ?? ''}
            onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))}
            keyboardType="decimal-pad"
          />
        ))}
        <Body muted>Only name and calories are required.</Body>
      </Card>
      <Button title="Save food" onPress={onSave} disabled={!valid} />
    </ScrollView>
  );
}
