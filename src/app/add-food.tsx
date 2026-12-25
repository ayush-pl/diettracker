import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, FlatList, Pressable, ScrollView, View } from 'react-native';
import {
  cacheRemoteFood,
  favoriteFoods,
  foodsByIds,
  getFood,
  recentFoods,
  searchFoods,
  toggleFavorite,
  type Food,
} from '../data/repos/foodRepo';
import { computeLog, getLog, saveLog } from '../data/repos/logRepo';
import { toDateKey } from '../domain/dates';
import { suitsDiet } from '../domain/diet';
import { fmt } from '../domain/nutrition';
import { MAX_ENTRY_GRAMS, parseAmount } from '../domain/parse';
import { mealForHour, MEAL_TYPES, type MealType } from '../domain/types';
import { unitsForFood } from '../domain/units';
import { searchOnline, type RemoteFood } from '../services/foodApis';
import { depositPick } from '../state/pickerBus';
import { useRequiredProfile } from '../state/ProfileContext';
import { useSettings } from '../state/SettingsContext';
import { DietMark, SourceBadge } from '../ui/badges';
import { Body, BottomBar, Button, Card, Chip, IconButton, Label, Segmented, Stepper, styles, TextBox } from '../ui/components';
import { FoodRow } from '../ui/FoodRow';
import { Icon, Txt, type IconName } from '../ui/text';
import { useColors } from '../ui/theme';

const MEAL_OPTIONS = MEAL_TYPES.map((m) => ({ value: m, label: m[0].toUpperCase() + m.slice(1) }));

/** Shown before anything has been logged, so the first entry doesn't need typing. */
const EVERYDAY_FOODS = ['roti', 'rice_white', 'toor_dal_plain', 'masala_chai', 'dahi', 'mixed_veg', 'aloo_paratha', 'poha', 'idli', 'milk_toned', 'banana', 'egg_boiled', 'chicken_home'].map((id) => `seed:${id}`);
const STAPLE_INGREDIENTS = ['oil', 'ghee', 'onion', 'tomato', 'potato_raw', 'toor_dal_raw', 'rice_raw', 'atta', 'besan', 'paneer', 'dahi', 'ginger_garlic', 'chicken_raw', 'egg_boiled'].map((id) => `seed:${id}`);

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
  | { kind: 'status'; text: string; loading?: boolean }
  | { kind: 'hidden'; count: number };

export default function AddFood() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile } = useRequiredProfile();
  const { settings } = useSettings();
  const params = useLocalSearchParams<Params>();
  const pickMode = params.pick === '1';
  const fitsDiet = (f: Food) => suitsDiet(f, profile.dietType, settings.showAllDiets);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Food[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const [suggested, setSuggested] = useState<{ title: string; foods: Food[] }[]>([]);
  const [online, setOnline] = useState<{ query: string; foods: RemoteFood[]; errors: string[]; loading: boolean } | null>(
    null,
  );
  const [food, setFood] = useState<Food | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('g');
  const [moreUnits, setMoreUnits] = useState(false);
  const [saving, setSaving] = useState(false);
  const [meal, setMeal] = useState<MealType>(params.meal || mealForHour(new Date().getHours()));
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
      const [recent, favs, everyday] = await Promise.all([
        recentFoods(db),
        favoriteFoods(db),
        foodsByIds(db, pickMode ? STAPLE_INGREDIENTS : EVERYDAY_FOODS),
      ]);
      const known = new Set([...recent, ...favs].map((f) => f.id));
      const allowed = everyday.filter((f) => !known.has(f.id) && fitsDiet(f));
      setSuggested([
        { title: 'Favourites', foods: favs },
        { title: 'Recent', foods: recent.filter((f) => !favs.some((x) => x.id === f.id)) },
        { title: pickMode ? 'Common ingredients' : 'Everyday foods', foods: allowed },
      ].filter((s) => s.foods.length > 0));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, pickMode, settings.showAllDiets, profile.dietType]);

  // Back from the amount step returns to the search, not out to the diary
  const canGoBackToSearch = !!food && !params.logId;
  useFocusEffect(
    useCallback(() => {
      if (!canGoBackToSearch) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setFood(null);
        return true;
      });
      return () => sub.remove();
    }, [canGoBackToSearch]),
  );

  // Coming back from "Edit dish": show the new values
  const shownId = food?.id;
  useFocusEffect(
    useCallback(() => {
      if (shownId) getFood(db, shownId).then((f) => f && setFood(f));
    }, [db, shownId]),
  );

  // Local search (instant)
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      const r = await searchFoods(db, query, { limit: 80, preferRaw: pickMode });
      if (cancelled) return;
      setResults(r);
      setShowHidden(false);
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [db, query, pickMode]);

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
    const qty = parseAmount(quantity);
    const valid = Number.isFinite(qty) && qty > 0;
    const computed = valid ? computeLog({ date, meal, food, quantity: qty, unit }) : null;
    const tooMuch = !!computed && computed.grams > MAX_ENTRY_GRAMS;
    const preview = tooMuch ? null : computed;

    const onSave = async () => {
      if (!preview || saving) return;
      if (pickMode) {
        depositPick({ food, quantity: qty, unit });
        router.back();
        return;
      }
      setSaving(true); // a double tap must not log it twice
      await saveLog(db, profile.id, { date, meal, food, quantity: qty, unit }, params.logId);
      router.dismissTo('/(tabs)');
    };

    const servings = food.servings.length ? food.servings : [];
    const grams = { name: 'g', grams: 1 };
    const main = servings.some((s) => s.name === 'g') || (food.source === 'recipe' && !food.recipeYieldG) ? servings : [...servings, grams];
    const extra = unitsForFood(food.servings).filter((u) => !main.some((m) => m.name === u.name));
    // Without a cooked weight we only know what a share of the recipe contains, not what a katori of it does
    const sharesOnly = food.source === 'recipe' && !food.recipeYieldG;
    const showExtra = moreUnits || extra.some((u) => u.name === unit);
    const byWeight = unit === 'g' || unit === 'ml';
    const pickUnit = (name: string) => {
      const nowWeight = name === 'g' || name === 'ml';
      // "1 katori" must not turn into "1 g": convert when moving between weights and measures
      if (nowWeight && !byWeight && preview) setQuantity(fmt(preview.grams));
      else if (!nowWeight && byWeight && computed) {
        const size = [...main, ...extra].find((u) => u.name === name)!.grams;
        setQuantity(String(Math.max(0.25, Math.round((computed.grams / size) * 4) / 4)));
      }
      setUnit(name);
    };
    const quick = byWeight ? ['50', '100', '150', '200'] : ['0.5', '1', '1.5', '2', '3'];
    const LABEL: Record<string, string> = { '0.5': '½', '1.5': '1½' };

    return (
      <View style={{ flex: 1 }}>
        <Stack.Screen
          options={{
            title: pickMode ? 'Add ingredient' : params.logId ? 'Edit entry' : 'How much?',
            headerLeft: canGoBackToSearch
              ? () => <IconButton icon="arrow-back" label="Back to search" color={c.text} onPress={() => setFood(null)} />
              : undefined,
          }} />
        <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
          <View style={[styles.row, { gap: 10, alignItems: 'flex-start', marginBottom: 12 }]}>
            <View style={{ flex: 1 }}>
              <View style={[styles.row, { gap: 10 }]}>
                <DietMark tag={food.dietTag} size={16} />
                <Txt style={{ flex: 1, color: c.text, fontSize: 24, lineHeight: 30, fontWeight: '700' }}>{food.name}</Txt>
              </View>
              <View style={[styles.row, { gap: 8, flexWrap: 'wrap', marginTop: 4 }]}>
                {food.brand ? <Body muted style={{ fontSize: 15 }}>{food.brand}</Body> : null}
                <SourceBadge source={food.source} estimate={food.estimate} />
              </View>
            </View>
            <IconButton
              icon={food.isFavorite ? 'star' : 'star-outline'}
              color={c.star}
              label={food.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
              onPress={async () => {
                await toggleFavorite(db, food.id, !food.isFavorite);
                setFood({ ...food, isFavorite: !food.isFavorite });
              }}
            />
          </View>
          <Card>
            <Label>How much</Label>
            <Stepper value={quantity} onChange={setQuantity} step={byWeight ? 10 : 0.5} />
            <View style={[styles.chipRow, { marginTop: 10 }]}>
              {quick.map((v) => (
                <Chip key={v} label={LABEL[v] ?? v} selected={qty === Number(v)} onPress={() => setQuantity(v)} />
              ))}
            </View>
            <Label>Measure</Label>
            <View style={[styles.chipRow, { marginBottom: 0 }]}>
              {[...main, ...(showExtra ? (sharesOnly ? extra.filter((u) => u.name === unit) : extra) : [])].map((u) => (
                <Chip
                  key={u.name}
                  label={sharesOnly ? u.name : u.grams === 1 ? (u.name === 'g' ? 'grams' : u.name) : `${u.name}, ${fmt(u.grams, 1)} g`}
                  selected={u.name === unit}
                  onPress={() => pickUnit(u.name)}
                />
              ))}
              {!showExtra && !sharesOnly && extra.length > 0 && <Chip label="More" icon="chevron-down" onPress={() => setMoreUnits(true)} />}
            </View>
          </Card>
          {!pickMode && (
            <Card>
              <Label>Meal</Label>
              <Segmented value={meal} onChange={setMeal} options={MEAL_OPTIONS} />
            </Card>
          )}
          {food.estimate && (
            <View style={{ marginBottom: 8 }}>
              <Button
                title="Edit dish"
                icon="create-outline"
                variant="secondary"
                onPress={() => router.push({ pathname: '/home-dish', params: { id: food.id } })}
              />
            </View>
          )}
          {!params.logId && (
            <Button title="Choose another food" variant="secondary" onPress={() => setFood(null)} />
          )}
        </ScrollView>
        <BottomBar>
          {preview ? (
            <View style={[styles.row, { gap: 12, marginBottom: 10 }]}>
              <View>
                <Txt style={{ color: c.text, fontSize: 26, lineHeight: 30, fontWeight: '700' }}>{fmt(preview.nutrients.kcal)} kcal</Txt>
                {!sharesOnly && <Body muted style={{ fontSize: 14, lineHeight: 18 }}>{fmt(preview.grams)} g</Body>}
              </View>
              <View style={[styles.row, { flex: 1, justifyContent: 'flex-end', gap: 14 }]}>
                {([['Protein', preview.nutrients.protein], ['Carbs', preview.nutrients.carbs], ['Fat', preview.nutrients.fat]] as const).map(([l, v]) => (
                  <View key={l} style={{ alignItems: 'center' }}>
                    <Body style={{ fontWeight: '600' }}>{fmt(v, 1)} g</Body>
                    <Body muted style={{ fontSize: 13, lineHeight: 17 }}>{l}</Body>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Body style={{ color: c.danger, marginBottom: 10 }}>{tooMuch ? 'That is more than 5 kg. Check the amount.' : 'Enter an amount, like 1, 1.5 or 1/2.'}</Body>
          )}
          <Button
            title={pickMode ? 'Add to recipe' : params.logId ? 'Save changes' : 'Add to diary'}
            onPress={onSave}
            disabled={!preview || saving}
          />
        </BottomBar>
      </View>
    );
  }

  // ---------------- Search step ----------------
  const q = query.trim();
  const items: Item[] = [];
  if (!q) {
    for (const s of suggested) items.push({ kind: 'header', title: s.title }, ...s.foods.map((f) => ({ kind: 'local' as const, food: f })));
  } else {
    items.push({ kind: 'header', title: 'Foods' });
    const visible = showHidden ? results : results.filter(fitsDiet);
    const hidden = results.length - visible.length;
    // Say what the diet preference hides instead of a puzzling "no match"; first, when it hides the best match
    const hidesBest = hidden > 0 && !fitsDiet(results[0]);
    if (results.length === 0) items.push({ kind: 'status', text: 'No match. Check the spelling, or use one of the options below.' });
    if (hidesBest) items.push({ kind: 'hidden', count: hidden });
    items.push(...visible.map((f) => ({ kind: 'local' as const, food: f })));
    if (hidden > 0 && !hidesBest) items.push({ kind: 'hidden', count: hidden });
    if (settings.onlineSearch && q.length >= 3) {
      items.push({ kind: 'header', title: 'Online' });
      if (!online || online.query !== q || online.loading) items.push({ kind: 'status', text: 'Searching online…', loading: true });
      else {
        online.errors.forEach((e) => items.push({ kind: 'status', text: e }));
        if (online.foods.length === 0 && online.errors.length === 0) items.push({ kind: 'status', text: 'No online matches.' });
        items.push(...online.foods.map((f) => ({ kind: 'remote' as const, food: f })));
      }
    }
  }

  const describe = () => router.push({ pathname: '/home-dish', params: { name: q, meal, date } });
  const ways = (
    <View style={{ marginTop: 20 }}>
      <Label>{q ? `Can't find "${q}"?` : 'Not in the list?'}</Label>
      {!pickMode && (
        <WayRow
          icon="restaurant-outline"
          title="Describe a home dish"
          hint="No grams needed. Say what's in it, get an estimate."
          onPress={describe}
        />
      )}
      {!pickMode && (
        <WayRow
          icon="list-outline"
          title="Build a recipe"
          hint="Add each ingredient, then log your share."
          onPress={() => router.push({ pathname: '/recipe', params: { name: q, meal, date } })}
        />
      )}
      <WayRow
        icon="pricetag-outline"
        title="Enter calories yourself"
        hint="From a packet label, menu or another app."
        onPress={() => router.push({ pathname: '/custom-food', params: { name: q, meal, date, pick: pickMode ? '1' : '' } })}
      />
    </View>
  );

  return (
    <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 8, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
      <Stack.Screen options={{ title: pickMode ? 'Choose ingredient' : 'Add food', headerLeft: undefined }} />
      <View style={[styles.row, { gap: 8, marginBottom: 4 }]}>
        <TextBox
          autoFocus
          accessibilityLabel="Search foods"
          value={query}
          onChangeText={setQuery}
          placeholder={pickMode ? 'Search aloo, toor dal, oil…' : 'Search roti, dal, poha, brand…'}
          returnKeyType="search"
          autoCorrect={false}
          style={{ flex: 1, minWidth: 0 }}
        />
        <IconButton
          icon="barcode-outline"
          label="Scan barcode"
          filled
          onPress={() => router.push({ pathname: '/scan', params: { meal, date, pick: pickMode ? '1' : '' } })}
        />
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
        contentContainerStyle={{ paddingBottom: 32 }}
        renderItem={({ item }) => {
          if (item.kind === 'header')
            return (
              <View style={[styles.row, { marginTop: 14, minHeight: 30, justifyContent: 'space-between' }]}>
                <Label>{item.title}</Label>
                {/* The other ways to add sit below a long list; keep the most useful one in reach */}
                {q && !pickMode && item.title === 'Foods' ? (
                  <Pressable accessibilityRole="button" hitSlop={10} onPress={describe}>
                    <Txt style={{ color: c.primary, fontSize: 15, fontWeight: '600' }}>Not here? Describe it</Txt>
                  </Pressable>
                ) : null}
              </View>
            );
          if (item.kind === 'status')
            return (
              <View style={[styles.row, { gap: 8, paddingVertical: 8 }]}>
                {item.loading && <ActivityIndicator size="small" color={c.primary} />}
                <Body muted style={{ fontSize: 15 }}>{item.text}</Body>
              </View>
            );
          if (item.kind === 'hidden')
            return (
              <View style={{ marginTop: 10 }}>
                <Button
                  title={`Show ${item.count} outside your diet`}
                  variant="secondary"
                  onPress={() => setShowHidden(true)}
                />
              </View>
            );
          return item.kind === 'local' ? (
            <FoodRow food={item.food} onPress={() => selectFood(item.food)} />
          ) : (
            <FoodRow
              food={{ ...item.food, dietTag: item.food.dietTag ?? undefined }}
              onPress={() => pickRemote(item.food)}
            />
          );
        }}
        ListFooterComponent={ways}
      />
    </View>
  );
}

function WayRow({ icon, title, hint, onPress }: { icon: IconName; title: string; hint: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { gap: 14, padding: 14, borderRadius: 16, backgroundColor: c.card, marginTop: 8, opacity: pressed ? 0.6 : 1 }]}
    >
      <Icon name={icon} size={24} color={c.primary} />
      <View style={{ flex: 1 }}>
        <Body style={{ fontWeight: '600' }}>{title}</Body>
        <Body muted style={{ fontSize: 14, lineHeight: 19 }}>{hint}</Body>
      </View>
      <Icon name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  );
}
