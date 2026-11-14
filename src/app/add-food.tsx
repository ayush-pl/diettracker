import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { favoriteFoods, getFood, recentFoods, searchFoods, toggleFavorite, type Food } from '../data/repos/foodRepo';
import { computeLog, getLog, saveLog } from '../data/repos/logRepo';
import { toDateKey } from '../domain/dates';
import { fmt } from '../domain/nutrition';
import { MEAL_TYPES, type MealType } from '../domain/types';
import { unitsForFood } from '../domain/units';
import { useRequiredProfile } from '../state/ProfileContext';
import { Body, Button, Card, Chip, ChipGroup, Field, Label, styles, Title } from '../ui/components';
import { useColors } from '../ui/theme';

const MEAL_OPTIONS = MEAL_TYPES.map((m) => ({ value: m, label: m[0].toUpperCase() + m.slice(1) }));

export default function AddFood() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile } = useRequiredProfile();
  const params = useLocalSearchParams<{ meal?: MealType; date?: string; logId?: string; foodId?: string }>();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Food[]>([]);
  const [suggested, setSuggested] = useState<{ title: string; foods: Food[] }[]>([]);
  const [food, setFood] = useState<Food | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('g');
  const [meal, setMeal] = useState<MealType>(params.meal || 'breakfast');
  const [date, setDate] = useState(params.date || toDateKey());

  const selectFood = useCallback((f: Food) => {
    setFood(f);
    const first = f.servings[0];
    setUnit(first ? first.name : 'g');
    setQuantity(first ? '1' : '100');
  }, []);

  // Editing an existing entry, or arriving with a just-created custom food
  useEffect(() => {
    (async () => {
      if (params.logId) {
        const log = await getLog(db, params.logId);
        const f = log && (await getFood(db, log.foodId));
        if (log && f) {
          setFood(f);
          setQuantity(String(log.quantity));
          setUnit(log.unit);
          setMeal(log.meal);
          setDate(log.date);
        }
      } else if (params.foodId) {
        const f = await getFood(db, params.foodId);
        if (f) selectFood(f);
      }
    })();
  }, [db, params.logId, params.foodId, selectFood]);

  useEffect(() => {
    (async () => {
      const [recent, favs] = await Promise.all([recentFoods(db), favoriteFoods(db)]);
      setSuggested([
        { title: 'Favorites', foods: favs },
        { title: 'Recent', foods: recent },
      ].filter((s) => s.foods.length > 0));
    })();
  }, [db]);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      const r = await searchFoods(db, query);
      if (!cancelled) setResults(r);
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [db, query]);

  if (food) {
    const qty = parseFloat(quantity.replace(',', '.'));
    const preview = Number.isFinite(qty) && qty > 0 ? computeLog({ date, meal, food, quantity: qty, unit }) : null;

    const onSave = async () => {
      if (!preview) return;
      await saveLog(db, profile.id, { date, meal, food, quantity: qty, unit }, params.logId);
      router.dismissTo('/(tabs)');
    };

    return (
      <View style={{ flex: 1, padding: 16 }}>
        <Stack.Screen options={{ title: params.logId ? 'Edit entry' : 'Add food' }} />
        <Card>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <View style={{ flex: 1 }}>
              <Title>{food.name}</Title>
            </View>
            <Pressable
              hitSlop={10}
              onPress={async () => {
                await toggleFavorite(db, food.id, !food.isFavorite);
                setFood({ ...food, isFavorite: !food.isFavorite });
              }}
            >
              <Text style={{ fontSize: 22 }}>{food.isFavorite ? '★' : '☆'}</Text>
            </Pressable>
          </View>
          <Body muted>
            Per 100 g: {fmt(food.per100g.kcal)} kcal · P {fmt(food.per100g.protein, 1)} · C {fmt(food.per100g.carbs, 1)} · F{' '}
            {fmt(food.per100g.fat, 1)}
          </Body>
        </Card>
        <Card>
          <Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" selectTextOnFocus />
          <Label>Unit</Label>
          <View style={styles.chipRow}>
            {unitsForFood(food.servings).map((u) => (
              <Chip
                key={u.name}
                label={u.grams === 1 ? u.name : `${u.name} (${fmt(u.grams)} g)`}
                selected={u.name === unit}
                onPress={() => setUnit(u.name)}
              />
            ))}
          </View>
          <Label>Meal</Label>
          <ChipGroup value={meal} onChange={setMeal} options={MEAL_OPTIONS} />
        </Card>
        {preview && (
          <Card>
            <Body style={{ fontSize: 26, fontWeight: '700' }}>{fmt(preview.nutrients.kcal)} kcal</Body>
            <Body muted>
              {fmt(preview.grams)} g · Protein {fmt(preview.nutrients.protein, 1)} g · Carbs {fmt(preview.nutrients.carbs, 1)} g · Fat{' '}
              {fmt(preview.nutrients.fat, 1)} g · Fiber {fmt(preview.nutrients.fiber, 1)} g
            </Body>
          </Card>
        )}
        <Button title={params.logId ? 'Save' : 'Add to diary'} onPress={onSave} disabled={!preview} />
        {!params.logId && (
          <View style={{ marginTop: 8 }}>
            <Button title="Choose another food" variant="secondary" onPress={() => setFood(null)} />
          </View>
        )}
      </View>
    );
  }

  const sections = query.trim() ? [{ title: 'Results', foods: results }] : suggested;
  const data = sections.flatMap((s) => [{ header: s.title } as const, ...s.foods.map((f) => ({ food: f }))]);

  return (
    <View style={{ flex: 1, padding: 16 }}>
      <TextInput
        autoFocus
        value={query}
        onChangeText={setQuery}
        placeholder="Search dal, roti, paneer…"
        placeholderTextColor={c.muted}
        style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.card, marginBottom: 12 }]}
      />
      <FlatList
        data={data}
        keyExtractor={(item, i) => ('header' in item ? `h-${item.header}` : `${item.food.id}-${i}`)}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Body muted>{query.trim() ? 'No matches. Create it as a custom food below.' : 'Start typing to search foods.'}</Body>
        }
        renderItem={({ item }) =>
          'header' in item ? (
            <View style={{ marginTop: 8 }}>
              <Label>{item.header}</Label>
            </View>
          ) : (
            <Pressable
              onPress={() => selectFood(item.food)}
              style={{ paddingVertical: 10, borderBottomWidth: 0.5, borderColor: c.border }}
            >
              <Body>
                {item.food.isFavorite ? '★ ' : ''}
                {item.food.name}
                {item.food.brand ? ` · ${item.food.brand}` : ''}
              </Body>
              <Body muted style={{ fontSize: 13 }}>
                {fmt(item.food.per100g.kcal)} kcal / 100 g · P {fmt(item.food.per100g.protein, 1)} g
                {item.food.source === 'custom' ? ' · custom' : ''}
              </Body>
            </Pressable>
          )
        }
        ListFooterComponent={
          <View style={{ marginTop: 16 }}>
            <Button
              title="+ Create custom food"
              variant="secondary"
              onPress={() => router.push({ pathname: '/custom-food', params: { name: query, meal, date } })}
            />
          </View>
        }
      />
    </View>
  );
}
