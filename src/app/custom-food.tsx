import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { deleteFood, getFood, saveFood } from '../data/repos/foodRepo';
import type { DietTag } from '../domain/diet';
import { fmt, perServingToPer100g, scaleNutrients, ZERO_NUTRIENTS } from '../domain/nutrition';
import { parseAmount } from '../domain/parse';
import type { Nutrients } from '../domain/types';
import { useRequiredProfile } from '../state/ProfileContext';
import { Body, BottomBar, Button, Card, Chip, ChipGroup, Field, Label, Segmented, styles } from '../ui/components';
import { showDialog } from '../ui/dialog';

type FieldDef = { key: keyof Nutrients; label: string };
const MACROS: FieldDef[] = [
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
  { key: 'fiber', label: 'Fibre (g)' },
];
const DETAILS: FieldDef[] = [
  { key: 'sugar', label: 'Sugar (g)' },
  { key: 'sodium', label: 'Sodium (mg)' },
  { key: 'cholesterol', label: 'Cholesterol (mg)' },
];
const FIELDS: FieldDef[] = [{ key: 'kcal', label: 'Calories (kcal)' }, ...MACROS, ...DETAILS];

const DIET_OPTIONS: { value: DietTag; label: string }[] = [
  { value: 'veg', label: 'Veg' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'egg', label: 'Egg' },
  { value: 'nonveg', label: 'Non-veg' },
];

/** Typical weights, so nobody has to own a kitchen scale. The weight stays editable. */
const SERVINGS = [
  { name: 'katori', grams: 150 },
  { name: 'plate', grams: 250 },
  { name: 'piece', grams: 50 },
  { name: 'glass', grams: 250 },
  { name: 'packet', grams: 50 },
];

/** Create or edit a food from known calories: a packet label, a menu, another app. */
export default function CustomFood() {
  const db = useSQLiteContext();
  const { profile } = useRequiredProfile();
  const params = useLocalSearchParams<{
    id?: string; name?: string; barcode?: string; meal?: string; date?: string; pick?: string; manage?: string;
  }>();

  const [name, setName] = useState(params.name ?? '');
  const [brand, setBrand] = useState('');
  const [barcode, setBarcode] = useState(params.barcode ?? '');
  const [dietTag, setDietTag] = useState<DietTag>(profile.dietType === 'vegan' ? 'vegan' : 'veg');
  const [basis, setBasis] = useState<'100g' | 'serving'>(params.barcode ? '100g' : 'serving');
  const [servingName, setServingName] = useState('katori');
  const [servingGrams, setServingGrams] = useState('150');
  const [values, setValues] = useState<Record<string, string>>({});
  const [more, setMore] = useState(!!params.barcode);
  const [saving, setSaving] = useState(false);

  // Edit mode: show the food the way it is eaten, i.e. per serving when it has one
  useEffect(() => {
    if (!params.id) return;
    getFood(db, params.id).then((f) => {
      if (!f) return;
      const s = f.servings[0];
      setName(f.name);
      setBrand(f.brand ?? '');
      setBarcode(f.barcode ?? '');
      setDietTag(f.dietTag);
      setBasis(s ? 'serving' : '100g');
      setServingName(s?.name ?? 'serving');
      setServingGrams(s ? String(s.grams) : '');
      const shown = s ? scaleNutrients(f.per100g, s.grams) : f.per100g;
      setValues(Object.fromEntries(FIELDS.map((k) => [k.key, shown[k.key] ? fmt(shown[k.key], 2) : ''])));
      setMore(true);
    });
  }, [db, params.id]);

  const grams = parseAmount(servingGrams);
  const kcal = parseAmount(values.kcal);
  const val = (k: keyof Nutrients) => parseAmount(values[k]) || 0;
  const macroGrams = val('protein') + val('carbs') + val('fat');
  const basisGrams = basis === 'serving' ? grams : 100;
  const badField = FIELDS.find((f) => values[f.key]?.trim() && Number.isNaN(parseAmount(values[f.key])));
  // 9 kcal/g (pure fat) is the most any food can have
  const problem = !name.trim()
    ? 'Give it a name.'
    : Number.isNaN(kcal)
      ? 'Enter the calories.'
      : badField
        ? `${badField.label} isn't a number.`
        : basis === 'serving' && !(grams > 0)
          ? 'Enter roughly how much the serving weighs.'
          : macroGrams > basisGrams * 1.02
            ? `Protein, carbs and fat add up to ${fmt(macroGrams)} g, more than the ${fmt(basisGrams)} g of food.`
            : kcal > basisGrams * 9.1
              ? `${fmt(kcal)} kcal is too much for ${fmt(basisGrams)} g of food.`
              : null;

  // Only a nudge: labels round, and alcohol or sweeteners carry calories of their own
  const fromMacros = val('protein') * 4 + val('carbs') * 4 + val('fat') * 9;
  const mismatch = !problem && val('protein') > 0 && val('carbs') > 0 && val('fat') > 0 && Math.abs(fromMacros - kcal) > Math.max(40, kcal * 0.35);

  async function onSave() {
    if (problem || saving) return;
    setSaving(true);
    try {
      const entered: Nutrients = { ...ZERO_NUTRIENTS };
      for (const f of FIELDS) entered[f.key] = val(f.key);
      const per100g = basis === 'serving' ? perServingToPer100g(entered, grams) : entered;
      const servings = grams > 0 ? [{ name: servingName.trim() || 'serving', grams }] : [];
      const id = await saveFood(
        db,
        profile.id,
        { name, brand: brand.trim() || null, barcode: barcode.trim() || null, per100g, servings, dietTag, source: 'custom' },
        params.id,
      );
      if (params.id || params.manage) {
        router.back();
        return;
      }
      // Back to the add-food screen underneath (dismissTo updates its params), which then asks for the amount
      router.dismissTo({
        pathname: '/add-food',
        params: { foodId: id, meal: params.meal ?? '', date: params.date ?? '', pick: params.pick ?? '' },
      });
    } finally {
      setSaving(false);
    }
  }

  function onDelete() {
    if (!params.id) return;
    showDialog('Delete this food?', 'Past diary entries keep their values.', [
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

  const nutrient = (f: FieldDef) => (
    <View key={f.key} style={{ flexBasis: '45%', flexGrow: 1 }}>
      <Field
        label={f.label}
        value={values[f.key] ?? ''}
        onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))}
        keyboardType="decimal-pad"
      />
    </View>
  );
  const per = basis === '100g' ? '100 g' : `1 ${servingName.trim() || 'serving'}`;

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: params.id ? 'Edit food' : 'Enter calories' }} />
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <Card>
          <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Besan ladoo" />
          <Label>I know the calories for</Label>
          <Segmented
            value={basis}
            onChange={setBasis}
            options={[{ value: 'serving', label: 'One serving' }, { value: '100g', label: '100 g' }]}
          />
          {basis === 'serving' && (
            <View style={{ marginTop: 16 }}>
              <Label>One serving is a</Label>
              <View style={styles.chipRow}>
                {SERVINGS.map((s) => (
                  <Chip
                    key={s.name}
                    label={s.name}
                    selected={s.name === servingName}
                    onPress={() => {
                      setServingName(s.name);
                      setServingGrams(String(s.grams));
                    }}
                  />
                ))}
              </View>
              <Field
                label="It weighs about (g)"
                value={servingGrams}
                onChangeText={setServingGrams}
                keyboardType="decimal-pad"
                hint="Not sure? Leave the usual weight. Calories per serving stay exactly as you enter them."
              />
            </View>
          )}
        </Card>
        <Card>
          <Field
            label={`Calories in ${per}`}
            value={values.kcal ?? ''}
            onChangeText={(t) => setValues((v) => ({ ...v, kcal: t }))}
            keyboardType="decimal-pad"
            placeholder="kcal"
          />
          <Body muted style={{ marginBottom: 10 }}>If you know them (blank counts as 0):</Body>
          <View style={[styles.row, { flexWrap: 'wrap', columnGap: 12 }]}>{MACROS.map(nutrient)}</View>
          <Label>Type</Label>
          <ChipGroup value={dietTag} onChange={setDietTag} options={DIET_OPTIONS} />
          {more ? (
            <>
              <View style={[styles.row, { flexWrap: 'wrap', columnGap: 12 }]}>{DETAILS.map(nutrient)}</View>
              <Field label="Serving name" value={servingName} onChangeText={setServingName} placeholder="piece, katori…" />
              <Field label="Brand" value={brand} onChangeText={setBrand} />
              <Field label="Barcode" value={barcode} onChangeText={setBarcode} keyboardType="number-pad" />
            </>
          ) : (
            <Button title="Add sugar, sodium, brand…" variant="secondary" onPress={() => setMore(true)} />
          )}
        </Card>
        {params.id && <Button title="Delete food" variant="danger" onPress={onDelete} />}
      </ScrollView>
      <BottomBar>
        {problem ? <Body muted style={{ marginBottom: 8, fontSize: 15 }}>{problem}</Body> : null}
        {mismatch ? (
          <Body muted style={{ marginBottom: 8, fontSize: 15 }}>
            These macros usually make about {fmt(fromMacros)} kcal. Worth a second look.
          </Body>
        ) : null}
        <Button title="Save food" onPress={onSave} disabled={!!problem || saving} />
      </BottomBar>
    </View>
  );
}
