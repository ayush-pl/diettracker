import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { deleteFood } from '../data/repos/foodRepo';
import { getRecipe, saveRecipe, type RecipeIngredient } from '../data/repos/recipeRepo';
import { fmt } from '../domain/nutrition';
import { amountLabel, parseAmount } from '../domain/parse';
import { computeRecipe } from '../domain/recipes';
import { toGrams } from '../domain/units';
import { takePick } from '../state/pickerBus';
import { useRequiredProfile } from '../state/ProfileContext';
import { Body, BottomBar, Button, Card, Field, IconButton, Label, Stepper, styles, Title } from '../ui/components';
import { showDialog } from '../ui/dialog';
import { Txt } from '../ui/text';
import { useColors } from '../ui/theme';

/** Build a home recipe from ingredients; it is saved as a food you can log by the serving. */
export default function Recipe() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile } = useRequiredProfile();
  const { id, ...params } = useLocalSearchParams<{ id?: string; name?: string; meal?: string; date?: string }>();

  const [name, setName] = useState(params.name ?? '');
  const [servings, setServings] = useState('4');
  const [cooked, setCooked] = useState('');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
  const [saving, setSaving] = useState(false);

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

  const nServings = parseAmount(servings);
  const cookedG = parseAmount(cooked);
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

  const problem = !name.trim()
    ? 'Give the recipe a name.'
    : ingredients.length === 0
      ? 'Add at least one ingredient.'
      : !(nServings > 0)
        ? 'Enter how many servings it makes.'
        : cooked.trim() && !(cookedG > 0)
          ? 'Cooked weight isn\'t a number. Leave it blank if you didn\'t weigh it.'
          : null;

  /** Step an ingredient up or down by a natural amount for its unit. */
  const bump = (idx: number, dir: 1 | -1) =>
    setIngredients((list) =>
      list.map((ing, i) => {
        if (i !== idx) return ing;
        const step = ing.unit === 'g' || ing.unit === 'ml' ? 10 : 0.5;
        return { ...ing, quantity: Math.max(step, ing.quantity + dir * step) };
      }),
    );

  async function onSave() {
    if (!valid || problem || saving) return;
    setSaving(true);
    try {
      const recipeId = await saveRecipe(
        db,
        profile.id,
        { name, servings: nServings, cookedWeightGrams: cookedG > 0 ? cookedG : null, ingredients },
        id,
      );
      // Came from the diary: go straight on to logging it
      if (!id && params.date) router.dismissTo({ pathname: '/add-food', params: { foodId: recipeId, meal: params.meal ?? '', date: params.date } });
      else router.back();
    } finally {
      setSaving(false);
    }
  }

  function onDelete() {
    if (!id) return;
    showDialog('Delete recipe?', 'Past diary entries keep their values.', [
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
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: id ? 'Edit recipe' : 'New recipe' }} />
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <Card>
          <Field label="Recipe name" value={name} onChangeText={setName} placeholder="e.g. Home rajma" />
          <Label>Servings it makes</Label>
          <Stepper value={servings} onChange={setServings} step={1} label="Servings" />
          <Body muted style={styles.hint}>If four people shared it equally, that&apos;s 4.</Body>
        </Card>

        <Card>
          <Title>Ingredients</Title>
          <Body muted style={{ marginBottom: 4 }}>Rough amounts are fine: 2 medium aloo, 1 katori dal, 2 tbsp oil.</Body>
          {ingredients.map((ing, idx) => {
            const label = amountLabel(ing.quantity, ing.unit);
            const g = fmt(toGrams(ing.quantity, ing.unit, ing.food.servings));
            return (
              <View key={`${ing.food.id}-${idx}`} style={[styles.row, { paddingVertical: 6, borderTopWidth: 1, borderColor: c.border }]}>
                <View style={{ flex: 1 }}>
                  <Body style={{ fontWeight: '600' }}>{ing.food.name}</Body>
                  <Body muted style={{ fontSize: 14, lineHeight: 19 }}>{ing.unit === 'g' ? label : `${label}, ${g} g`}</Body>
                </View>
                <IconButton icon="remove" label={`Less ${ing.food.name}`} onPress={() => bump(idx, -1)} />
                <IconButton icon="add" label={`More ${ing.food.name}`} onPress={() => bump(idx, 1)} />
                <IconButton
                  icon="close"
                  color={c.muted}
                  size={20}
                  label={`Remove ${ing.food.name}`}
                  onPress={() => setIngredients((list) => list.filter((_, i) => i !== idx))}
                />
              </View>
            );
          })}
          <View style={{ marginTop: 10 }}>
            <Button title="Add ingredient" icon="add" variant="secondary" onPress={() => router.push({ pathname: '/add-food', params: { pick: '1' } })} />
          </View>
        </Card>

        <Card>
          <Field
            label="Cooked weight in grams (optional)"
            value={cooked}
            onChangeText={setCooked}
            keyboardType="decimal-pad"
            hint="Only matters if you'll log it by weight. Servings are right without it."
          />
        </Card>
        {id && <Button title="Delete recipe" variant="danger" onPress={onDelete} />}
      </ScrollView>
      <BottomBar>
        {nutrition && (
          <View style={{ marginBottom: 10 }}>
            <Txt style={{ color: c.text, fontSize: 24, lineHeight: 28, fontWeight: '700' }}>{fmt(nutrition.perServing.kcal)} kcal a serving</Txt>
            <Body muted style={{ fontSize: 14, lineHeight: 19 }}>
              {fmt(nutrition.perServing.protein, 1)} g protein, {fmt(nutrition.perServing.carbs, 1)} g carbs, {fmt(nutrition.perServing.fat, 1)} g fat. Whole dish {fmt(nutrition.totals.kcal)} kcal.
            </Body>
          </View>
        )}
        {problem ? <Body muted style={{ marginBottom: 8, fontSize: 15 }}>{problem}</Body> : null}
        <Button title="Save recipe" onPress={onSave} disabled={!!problem || !valid || saving} />
      </BottomBar>
    </View>
  );
}
