import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { deleteFood } from '../data/repos/foodRepo';
import { getRecipe, saveRecipe, type RecipeIngredient } from '../data/repos/recipeRepo';
import { fmt } from '../domain/nutrition';
import { computeRecipe } from '../domain/recipes';
import { toGrams } from '../domain/units';
import { takePick } from '../state/pickerBus';
import { useRequiredProfile } from '../state/ProfileContext';
import { Body, Button, Card, Field, Label, styles, Title } from '../ui/components';
import { useColors } from '../ui/theme';

const num = (s: string) => {
  const v = parseFloat(s.replace(',', '.'));
  return Number.isFinite(v) ? v : NaN;
};

/** Build a home recipe from ingredients; it is saved as a food you can log by the serving. */
export default function Recipe() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile } = useRequiredProfile();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const [name, setName] = useState('');
  const [servings, setServings] = useState('4');
  const [cooked, setCooked] = useState('');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);

  useEffect(() => {
    if (!id) return;
    getRecipe(db, id).then((r) => {
      if (!r) return;
      setName(r.input.name);
      setServings(String(r.input.servings));
      setCooked(r.input.cookedWeightGrams ? String(r.input.cookedWeightGrams) : '');
      setIngredients(r.input.ingredients);
    });
  }, [db, id]);

  // Collect an ingredient chosen in the add-food screen (picker mode)
  useFocusEffect(
    useCallback(() => {
      const picked = takePick();
      if (picked) setIngredients((list) => [...list, picked]);
    }, []),
  );

  const nServings = num(servings);
  const cookedG = num(cooked);
  let nutrition: ReturnType<typeof computeRecipe> | null = null;
  try {
    if (ingredients.length && nServings > 0) {
      nutrition = computeRecipe(
        ingredients.map((i) => ({ per100g: i.food.per100g, grams: toGrams(i.quantity, i.unit, i.food.servings) })),
        nServings,
        cookedG > 0 ? cookedG : null,
      );
    }
  } catch {
    nutrition = null;
  }
  const valid = name.trim().length > 0 && nutrition !== null;

  async function onSave() {
    if (!valid) return;
    await saveRecipe(
      db,
      profile.id,
      { name, servings: nServings, cookedWeightGrams: cookedG > 0 ? cookedG : null, ingredients },
      id,
    );
    router.back();
  }

  function onDelete() {
    if (!id) return;
    Alert.alert('Delete recipe?', 'Past diary entries keep their values.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteFood(db, id);
          router.back();
        },
      },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: id ? 'Edit recipe' : 'New recipe' }} />
      <Card>
        <Field label="Recipe name" value={name} onChangeText={setName} placeholder="e.g. Home rajma" />
        <View style={[styles.row, { gap: 10 }]}>
          <View style={{ flex: 1 }}>
            <Field label="Servings" value={servings} onChangeText={setServings} keyboardType="decimal-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Cooked weight (g)" value={cooked} onChangeText={setCooked} keyboardType="decimal-pad" placeholder="optional" />
          </View>
        </View>
        <Body muted style={{ fontSize: 13 }}>
          Weigh the finished dish for the most accurate per-gram values; otherwise the raw ingredient weight is used.
        </Body>
      </Card>

      <Card>
        <Title>Ingredients</Title>
        {ingredients.length === 0 && <Body muted>No ingredients yet.</Body>}
        {ingredients.map((ing, idx) => (
          <View
            key={`${ing.food.id}-${idx}`}
            style={[styles.row, { justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 0.5, borderColor: c.border }]}
          >
            <View style={{ flex: 1 }}>
              <Body>{ing.food.name}</Body>
              <Body muted style={{ fontSize: 13 }}>
                {fmt(ing.quantity, 2)} {ing.unit} · {fmt(toGrams(ing.quantity, ing.unit, ing.food.servings))} g
              </Body>
            </View>
            <Pressable
              hitSlop={10}
              accessibilityLabel={`Remove ${ing.food.name}`}
              onPress={() => setIngredients((list) => list.filter((_, i) => i !== idx))}
            >
              <Text style={{ color: c.danger, fontSize: 18 }}>✕</Text>
            </Pressable>
          </View>
        ))}
        <View style={{ marginTop: 8 }}>
          <Button title="+ Add ingredient" variant="secondary" onPress={() => router.push({ pathname: '/add-food', params: { pick: '1' } })} />
        </View>
      </Card>

      {nutrition && (
        <Card>
          <Label>Per serving ({fmt(nutrition.servingGrams)} g)</Label>
          <Body style={{ fontSize: 26, fontWeight: '700' }}>{fmt(nutrition.perServing.kcal)} kcal</Body>
          <Body muted>
            Protein {fmt(nutrition.perServing.protein, 1)} g · Carbs {fmt(nutrition.perServing.carbs, 1)} g · Fat{' '}
            {fmt(nutrition.perServing.fat, 1)} g · Fiber {fmt(nutrition.perServing.fiber, 1)} g
          </Body>
          <Body muted style={{ marginTop: 6, fontSize: 13 }}>
            Whole dish: {fmt(nutrition.totals.kcal)} kcal · {fmt(nutrition.yieldGrams)} g
          </Body>
        </Card>
      )}

      <Button title="Save recipe" onPress={onSave} disabled={!valid} />
      {id && (
        <View style={{ marginTop: 8 }}>
          <Button title="Delete recipe" variant="danger" onPress={onDelete} />
        </View>
      )}
    </ScrollView>
  );
}
