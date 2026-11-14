import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import {
  cacheRemoteFood,
  favoriteFoods,
  getFood,
  recentFoods,
  searchFoods,
  toggleFavorite,
  type Food,
} from '../data/repos/foodRepo';
import { computeLog, getLog, saveLog } from '../data/repos/logRepo';
import { toDateKey } from '../domain/dates';
import { allowedDietTags } from '../domain/diet';
import { fmt, scaleNutrients } from '../domain/nutrition';
import { MEAL_TYPES, type MealType } from '../domain/types';
import { toGrams, unitsForFood } from '../domain/units';
import { searchOnline, type RemoteFood } from '../services/foodApis';
import { depositPick } from '../state/pickerBus';
import { useRequiredProfile } from '../state/ProfileContext';
import { useSettings } from '../state/SettingsContext';
import { Body, Button, Card, Chip, ChipGroup, Field, Label, styles, Title } from '../ui/components';
import { DietBadge, SourceBadge } from '../ui/badges';
import { useColors } from '../ui/theme';

const MEAL_OPTIONS = MEAL_TYPES.map((m) => ({ value: m, label: m[0].toUpperCase() + m.slice(1) }));

type Params = {
  meal?: MealType;
  date?: string;
  logId?: string;
  foodId?: string;
  /** "1" = choose a food + amount for a recipe instead of logging it */
  pick?: string;
};

type Item =
  | { kind: 'header'; title: string }
  | { kind: 'local'; food: Food }
  | { kind: 'remote'; food: RemoteFood }
  | { kind: 'status'; text: string; loading?: boolean };

export default function AddFood() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile } = useRequiredProfile();
  const { settings } = useSettings();
  const params = useLocalSearchParams<Params>();
  const pickMode = params.pick === '1';
  const dietTags = allowedDietTags(profile.dietType, settings.showAllDiets);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Food[]>([]);
  const [suggested, setSuggested] = useState<{ title: string; foods: Food[] }[]>([]);
  const [online, setOnline] = useState<{ query: string; foods: RemoteFood[]; errors: string[]; loading: boolean } | null>(
    null,
  );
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

  // Editing an existing entry, or arriving with a food chosen elsewhere (scanner, new custom food)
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

  // Local search (instant)
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      const r = await searchFoods(db, query, { dietTags });
      if (!cancelled) setResults(r);
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, query, settings.showAllDiets, profile.dietType]);

  // Online search (debounced, optional)
  useEffect(() => {
    const q = query.trim();
    if (!settings.onlineSearch || q.length < 3) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setOnline({ query: q, foods: [], errors: [], loading: true });
      const r = await searchOnline(q, settings.usdaApiKey);
      if (!cancelled) setOnline({ query: q, ...r, loading: false });
    }, 700);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, settings.onlineSearch, settings.usdaApiKey]);

  async function pickRemote(r: RemoteFood) {
    const cached = await cacheRemoteFood(db, r.source, r.remoteId, {
      name: r.name,
      brand: r.brand,
      barcode: r.barcode,
      per100g: r.per100g,
      servings: r.servings,
      dietTag: r.dietTag ?? 'veg',
    });
    selectFood(cached);
  }

  // ---------------- Amount step ----------------
  if (food) {
    const qty = parseFloat(quantity.replace(',', '.'));
    const valid = Number.isFinite(qty) && qty > 0;
    const preview = valid ? computeLog({ date, meal, food, quantity: qty, unit }) : null;

    const onSave = async () => {
      if (!preview) return;
      if (pickMode) {
        depositPick({ food, quantity: qty, unit });
        router.back();
        return;
      }
      await saveLog(db, profile.id, { date, meal, food, quantity: qty, unit }, params.logId);
      router.dismissTo('/(tabs)');
    };

    const per = food.servings[0];
    const perServing = per ? scaleNutrients(food.per100g, toGrams(1, per.name, food.servings)) : null;

    return (
      <View style={{ flex: 1, padding: 16 }}>
        <Stack.Screen options={{ title: pickMode ? 'Add ingredient' : params.logId ? 'Edit entry' : 'Add food' }} />
        <Card>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <View style={{ flex: 1 }}>
              <Title>{food.name}</Title>
              <View style={[styles.row, { gap: 6, marginBottom: 6 }]}>
                <SourceBadge source={food.source} />
                <DietBadge tag={food.dietTag} />
                {food.brand ? <Body muted style={{ fontSize: 13 }}>{food.brand}</Body> : null}
              </View>
            </View>
            <Pressable
              hitSlop={10}
              accessibilityLabel={food.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              onPress={async () => {
                await toggleFavorite(db, food.id, !food.isFavorite);
                setFood({ ...food, isFavorite: !food.isFavorite });
              }}
            >
              <Text style={{ fontSize: 24, color: c.carbs }}>{food.isFavorite ? '★' : '☆'}</Text>
            </Pressable>
          </View>
          <Body muted>
            Per 100 g: {fmt(food.per100g.kcal)} kcal · P {fmt(food.per100g.protein, 1)} · C {fmt(food.per100g.carbs, 1)} · F{' '}
            {fmt(food.per100g.fat, 1)}
          </Body>
          {per && perServing && (
            <Body muted>
              Per {per.name} ({fmt(per.grams)} g): {fmt(perServing.kcal)} kcal · P {fmt(perServing.protein, 1)} g
            </Body>
          )}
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
          {!pickMode && (
            <>
              <Label>Meal</Label>
              <ChipGroup value={meal} onChange={setMeal} options={MEAL_OPTIONS} />
            </>
          )}
        </Card>
        {preview && (
          <Card>
            <Body style={{ fontSize: 26, fontWeight: '700' }}>{fmt(preview.nutrients.kcal)} kcal</Body>
            <Body muted>
              {fmt(preview.grams)} g · Protein {fmt(preview.nutrients.protein, 1)} g · Carbs {fmt(preview.nutrients.carbs, 1)} g
              · Fat {fmt(preview.nutrients.fat, 1)} g · Fiber {fmt(preview.nutrients.fiber, 1)} g
            </Body>
          </Card>
        )}
        <Button
          title={pickMode ? 'Add to recipe' : params.logId ? 'Save' : 'Add to diary'}
          onPress={onSave}
          disabled={!preview}
        />
        {!params.logId && (
          <View style={{ marginTop: 8 }}>
            <Button title="Choose another food" variant="secondary" onPress={() => setFood(null)} />
          </View>
        )}
      </View>
    );
  }

  // ---------------- Search step ----------------
  const q = query.trim();
  const items: Item[] = [];
  if (!q) {
    for (const s of suggested) items.push({ kind: 'header', title: s.title }, ...s.foods.map((f) => ({ kind: 'local' as const, food: f })));
  } else {
    items.push({ kind: 'header', title: 'On this phone' });
    if (results.length === 0) items.push({ kind: 'status', text: 'No matches on this phone.' });
    items.push(...results.map((f) => ({ kind: 'local' as const, food: f })));
    if (settings.onlineSearch && q.length >= 3) {
      items.push({ kind: 'header', title: 'Online (Open Food Facts · USDA)' });
      if (!online || online.query !== q || online.loading) items.push({ kind: 'status', text: 'Searching online…', loading: true });
      else {
        online.errors.forEach((e) => items.push({ kind: 'status', text: e }));
        if (online.foods.length === 0 && online.errors.length === 0) items.push({ kind: 'status', text: 'No online matches.' });
        items.push(...online.foods.map((f) => ({ kind: 'remote' as const, food: f })));
      }
    }
  }

  return (
    <View style={{ flex: 1, padding: 16 }}>
      <Stack.Screen options={{ title: pickMode ? 'Choose ingredient' : 'Add food' }} />
      <View style={[styles.row, { gap: 8, marginBottom: 12 }]}>
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Search dal, roti, paneer, brand…"
          placeholderTextColor={c.muted}
          style={[styles.input, { flex: 1, color: c.text, borderColor: c.border, backgroundColor: c.card }]}
        />
        <Pressable
          accessibilityLabel="Scan barcode"
          onPress={() =>
            router.push({ pathname: '/scan', params: { meal, date, pick: pickMode ? '1' : '' } })
          }
          style={[styles.input, { borderColor: c.primary, backgroundColor: c.card, justifyContent: 'center' }]}
        >
          <Text style={{ color: c.primary, fontWeight: '700' }}>▦ Scan</Text>
        </Pressable>
      </View>
      <FlatList
        data={items}
        keyExtractor={(item, i) =>
          item.kind === 'header'
            ? `h-${item.title}`
            : item.kind === 'local'
              ? `l-${item.food.id}-${i}`
              : item.kind === 'remote'
                ? `r-${item.food.source}-${item.food.remoteId}-${i}`
                : `s-${i}`
        }
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Body muted>Start typing to search foods, or scan a packet&apos;s barcode.</Body>}
        renderItem={({ item }) => {
          if (item.kind === 'header')
            return (
              <View style={{ marginTop: 12 }}>
                <Label>{item.title}</Label>
              </View>
            );
          if (item.kind === 'status')
            return (
              <View style={[styles.row, { gap: 8, paddingVertical: 8 }]}>
                {item.loading && <ActivityIndicator size="small" />}
                <Body muted style={{ fontSize: 13 }}>{item.text}</Body>
              </View>
            );
          const f = item.food;
          return (
            <Pressable
              onPress={() => (item.kind === 'local' ? selectFood(item.food) : pickRemote(item.food))}
              style={{ paddingVertical: 10, borderBottomWidth: 0.5, borderColor: c.border }}
            >
              <Body>
                {item.kind === 'local' && item.food.isFavorite ? '★ ' : ''}
                {f.name}
                {f.brand ? ` · ${f.brand}` : ''}
              </Body>
              <View style={[styles.row, { gap: 6, marginTop: 2 }]}>
                <Body muted style={{ fontSize: 13 }}>
                  {fmt(f.per100g.kcal)} kcal / 100 g · P {fmt(f.per100g.protein, 1)} g
                </Body>
                <SourceBadge source={item.kind === 'local' ? item.food.source : item.food.source} />
                {f.dietTag === 'nonveg' || f.dietTag === 'egg' ? <DietBadge tag={f.dietTag} /> : null}
              </View>
            </Pressable>
          );
        }}
        ListFooterComponent={
          <View style={{ marginTop: 16, gap: 8 }}>
            <Button
              title="+ Create custom food"
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/custom-food', params: { name: query, meal, date, pick: pickMode ? '1' : '' } })
              }
            />
            {!pickMode && (
              <Button title="+ Create recipe" variant="secondary" onPress={() => router.push('/recipe')} />
            )}
          </View>
        }
      />
    </View>
  );
}
