import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { deleteFood, getFood, saveFood } from '../data/repos/foodRepo';
import type { DietTag } from '../domain/diet';
import { fmt, perServingToPer100g, ZERO_NUTRIENTS } from '../domain/nutrition';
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

const DIET_OPTIONS: { value: DietTag; label: string }[] = [
  { value: 'veg', label: 'Veg' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'egg', label: 'Egg' },
  { value: 'nonveg', label: 'Non-veg' },
];

const num = (s: string | undefined) => {
  const v = parseFloat((s ?? '').replace(',', '.'));
  return Number.isFinite(v) ? v : NaN;
};

/** Create or edit a custom food. Values can be entered per serving (as on most Indian labels) or per 100 g. */
export default function CustomFood() {
  const db = useSQLiteContext();
  const { profile } = useRequiredProfile();
  const params = useLocalSearchParams<{ id?: string; name?: string; barcode?: string; meal?: string; date?: string; pick?: string }>();

  const [name, setName] = useState(params.name ?? '');
  const [brand, setBrand] = useState('');
  const [barcode, setBarcode] = useState(params.barcode ?? '');
  const [dietTag, setDietTag] = useState<DietTag>(profile.dietType === 'vegan' ? 'vegan' : 'veg');
  const [basis, setBasis] = useState<'100g' | 'serving'>('serving');
  const [servingName, setServingName] = useState('serving');
  const [servingGrams, setServingGrams] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});

  // Edit mode: load existing values (shown per 100 g)
  useEffect(() => {
    if (!params.id) return;
    getFood(db, params.id).then((f) => {
      if (!f) return;
      setName(f.name);
      setBrand(f.brand ?? '');
      setBarcode(f.barcode ?? '');
      setDietTag(f.dietTag);
      setBasis('100g');
      if (f.servings[0]) {
        setServingName(f.servings[0].name);
        setServingGrams(String(f.servings[0].grams));
      }
      setValues(Object.fromEntries(FIELDS.map((k) => [k.key, fmt(f.per100g[k.key], 2)])));
    });
  }, [db, params.id]);

  const grams = num(servingGrams);
  const kcal = num(values.kcal);
  const valid = name.trim().length > 0 && kcal >= 0 && (basis === '100g' || grams > 0);

  async function onSave() {
    if (!valid) return;
    const entered: Nutrients = { ...ZERO_NUTRIENTS };
    for (const f of FIELDS) entered[f.key] = Math.max(0, num(values[f.key]) || 0);
    const per100g = basis === 'serving' ? perServingToPer100g(entered, grams) : entered;
    const servings = grams > 0 ? [{ name: servingName.trim() || 'serving', grams }] : [];
    const id = await saveFood(
      db,
      profile.id,
      { name, brand: brand.trim() || null, barcode: barcode.trim() || null, per100g, servings, dietTag, source: 'custom' },
      params.id,
    );
    if (params.id) {
      router.back();
      return;
    }
    // Back to the add-food screen underneath (popTo updates its params), which then asks for the amount
    router.dismissTo({
      pathname: '/add-food',
      params: { foodId: id, meal: params.meal ?? '', date: params.date ?? '', pick: params.pick ?? '' },
    });
  }

  function onDelete() {
    if (!params.id) return;
    Alert.alert('Delete this food?', 'Past diary entries keep their values.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteFood(db, params.id!);
          router.back();
        },
      },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: params.id ? 'Edit food' : 'Create food' }} />
      <Card>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Mom's besan ladoo" />
        <Field label="Brand (optional)" value={brand} onChangeText={setBrand} />
        <Field label="Barcode (optional)" value={barcode} onChangeText={setBarcode} keyboardType="number-pad" />
        <Label>Type</Label>
        <ChipGroup value={dietTag} onChange={setDietTag} options={DIET_OPTIONS} />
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
      {params.id && (
        <View style={{ marginTop: 8 }}>
          <Button title="Delete food" variant="danger" onPress={onDelete} />
        </View>
      )}
    </ScrollView>
  );
}
