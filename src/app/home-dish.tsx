import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { deleteFood, getFood, saveFood } from '../data/repos/foodRepo';
import { allowedDietTags } from '../domain/diet';
import {
  DISH_INGREDIENTS,
  DISH_KINDS,
  dishDiet,
  dishName,
  estimateDish,
  estimateRange,
  offerIngredient,
  type DishKind,
  type Richness,
  type Share,
} from '../domain/estimate';
import { fmt, scaleNutrients } from '../domain/nutrition';
import { useRequiredProfile } from '../state/ProfileContext';
import { useSettings } from '../state/SettingsContext';
import { Body, BottomBar, Button, Card, Chip, Field, IconButton, Label, Segmented, styles, Title } from '../ui/components';
import { showDialog } from '../ui/dialog';
import { Txt } from '../ui/text';
import { useColors } from '../ui/theme';

const SHARES: { value: Share; label: string }[] = [
  { value: 'little', label: 'A little' },
  { value: 'some', label: 'Some' },
  { value: 'lots', label: 'Mostly this' },
];
const RICHNESS: { value: Richness; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'light', label: 'Light' },
  { value: 'normal', label: 'Normal' },
  { value: 'rich', label: 'Oily' },
];
const GROUPS = ['Vegetables', 'Protein', 'Dal and beans', 'Grains, milk and nuts'] as const;

/** Log a home-cooked dish without knowing grams or nutrition values. */
export default function HomeDish() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile } = useRequiredProfile();
  const { settings } = useSettings();
  const params = useLocalSearchParams<{ id?: string; name?: string; meal?: string; date?: string; manage?: string }>();

  const [name, setName] = useState(params.name ?? '');
  const [kind, setKind] = useState<DishKind>('dry_sabzi');
  const [richness, setRichness] = useState<Richness>('normal');
  const [ghee, setGhee] = useState(false);
  const [ingredients, setIngredients] = useState<{ id: string; share: Share }[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!params.id) return;
    getFood(db, params.id).then((f) => {
      if (!f?.estimate) return;
      setName(f.name);
      setKind(f.estimate.kind);
      setRichness(f.estimate.richness);
      setGhee(f.estimate.ghee);
      setIngredients(f.estimate.ingredients.filter((i) => DISH_INGREDIENTS[i.id]));
    });
  }, [db, params.id]);

  const allowed = allowedDietTags(profile.dietType, settings.showAllDiets);
  const dish = { kind, richness, ghee, ingredients };
  const per100g = estimateDish(dish);
  const serving = DISH_KINDS[kind].servings[0];
  const one = scaleNutrients(per100g, serving.grams);
  const [low, high] = estimateRange(one.kcal);
  // Naming it is optional: "Aloo gobi sabzi" is good enough
  const autoName = dishName(kind, ingredients.map((i) => i.id));

  const toggle = (id: string) =>
    setIngredients((list) => (list.some((i) => i.id === id) ? list.filter((i) => i.id !== id) : [...list, { id, share: 'some' }]));

  async function onSave() {
    if (saving) return;
    setSaving(true);
    try {
      const id = await saveFood(
        db,
        profile.id,
        { name: name.trim() || autoName, per100g, servings: DISH_KINDS[kind].servings, dietTag: dishDiet(dish), estimate: dish, source: 'custom' },
        params.id,
      );
      if (params.id || params.manage) router.back();
      else router.dismissTo({ pathname: '/add-food', params: { foodId: id, meal: params.meal ?? '', date: params.date ?? '' } });
    } finally {
      setSaving(false);
    }
  }

  function onDelete() {
    showDialog('Delete this dish?', 'Past diary entries keep their values.', [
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
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: params.id ? 'Edit dish' : 'Describe a dish' }} />
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <Field label="What do you call it? (optional)" value={name} onChangeText={setName} placeholder={autoName} />

        <Label>What kind of dish is it?</Label>
        <View style={[styles.row, { flexWrap: 'wrap', gap: 8, marginBottom: 20 }]}>
          {(Object.keys(DISH_KINDS) as DishKind[]).map((k) => {
            const on = k === kind;
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setKind(k)}
                style={{ flexBasis: '47%', flexGrow: 1, minHeight: 60, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center', backgroundColor: on ? c.primary : c.card }}
              >
                <Txt style={{ color: on ? c.primaryText : c.text, fontSize: 16, lineHeight: 21, fontWeight: '600' }}>{DISH_KINDS[k].label}</Txt>
                <Txt style={{ color: on ? c.primaryText : c.muted, fontSize: 14, lineHeight: 18 }}>{DISH_KINDS[k].hint}</Txt>
              </Pressable>
            );
          })}
        </View>

        <Title>What&apos;s in it?</Title>
        <Body muted style={{ marginBottom: 12 }}>Tap the main things. Skip masala and spices, they&apos;re already counted.</Body>

        {ingredients.length > 0 && (
          <Card>
            {ingredients.map((i) => (
              <View key={i.id} style={{ marginBottom: 10 }}>
                <View style={[styles.row, { justifyContent: 'space-between' }]}>
                  <Body style={{ fontWeight: '600' }}>{DISH_INGREDIENTS[i.id].label}</Body>
                  <IconButton icon="close" size={20} color={c.muted} label={`Remove ${DISH_INGREDIENTS[i.id].label}`} onPress={() => toggle(i.id)} />
                </View>
                <Segmented
                  label={DISH_INGREDIENTS[i.id].label}
                  value={i.share}
                  onChange={(share) => setIngredients((list) => list.map((x) => (x.id === i.id ? { ...x, share } : x)))}
                  options={SHARES}
                />
              </View>
            ))}
          </Card>
        )}

        {GROUPS.map((g) => {
          const options = Object.entries(DISH_INGREDIENTS).filter(
            ([id, i]) => i.group === g && offerIngredient(id, kind, profile.dietType === 'jain' && !settings.showAllDiets) && (!allowed || allowed.includes(i.tag)) && !ingredients.some((x) => x.id === id),
          );
          if (options.length === 0) return null;
          return (
            <View key={g}>
              <Label>{g}</Label>
              <View style={styles.chipRow}>
                {options.map(([id, i]) => (
                  <Chip key={id} label={i.label} icon="add" onPress={() => toggle(id)} />
                ))}
              </View>
            </View>
          );
        })}

        <Card>
          <Label>{kind === 'sweet' ? 'How much ghee or oil?' : 'How oily was it?'}</Label>
          <Segmented value={richness} onChange={setRichness} options={RICHNESS} />
          {richness !== 'none' && profile.dietType !== 'vegan' && (
            <View style={{ marginTop: 14 }}>
              <Label>Cooked in</Label>
              <Segmented
                value={ghee ? 'ghee' : 'oil'}
                onChange={(v) => setGhee(v === 'ghee')}
                options={[{ value: 'oil', label: 'Oil' }, { value: 'ghee', label: 'Ghee or butter' }]}
              />
            </View>
          )}
        </Card>
        {params.id && <Button title="Delete dish" variant="danger" onPress={onDelete} />}
      </ScrollView>
      <BottomBar>
        <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 10, gap: 12 }]}>
          <View>
            <Txt style={{ color: c.text, fontSize: 24, lineHeight: 28, fontWeight: '700' }}>About {fmt(one.kcal)} kcal</Txt>
            <Body muted style={{ fontSize: 14, lineHeight: 18 }}>in 1 {serving.name}, likely {low} to {high}</Body>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Body style={{ fontWeight: '600' }}>{fmt(one.protein)} g</Body>
            <Body muted style={{ fontSize: 14, lineHeight: 18 }}>protein</Body>
          </View>
        </View>
        <Button title={params.id || params.manage ? 'Save dish' : 'Next: how much did you eat?'} onPress={onSave} disabled={saving} />
      </BottomBar>
    </View>
  );
}
