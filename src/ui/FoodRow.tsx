import { Pressable, View } from 'react-native';
import type { Food } from '../data/repos/foodRepo';
import { fmt } from '../domain/nutrition';
import type { Nutrients } from '../domain/types';
import type { Serving } from '../domain/units';
import { DietMark, SourceBadge } from './badges';
import { Body, styles } from './components';
import { Icon } from './text';
import { useColors } from './theme';

/** Calories for the amount people actually eat ("1 katori"), or per 100 g when no serving is known. */
export function servingSummary(per100g: Nutrients, servings: Serving[]) {
  const s = servings[0];
  const f = s ? s.grams / 100 : 1;
  return { amount: s ? `1 ${s.name}` : '100 g', kcal: per100g.kcal * f, protein: per100g.protein * f };
}

type Item = Pick<Food, 'name' | 'brand' | 'per100g' | 'servings' | 'source'> & Partial<Pick<Food, 'estimate' | 'isFavorite' | 'dietTag'>>;

export function FoodRow({ food, onPress }: { food: Item; onPress: () => void }) {
  const c = useColors();
  const s = servingSummary(food.per100g, food.servings);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { gap: 12, paddingVertical: 10, minHeight: 60, borderBottomWidth: 1, borderColor: c.border, opacity: pressed ? 0.6 : 1 }]}
    >
      {food.dietTag ? <DietMark tag={food.dietTag} /> : null}
      <View style={{ flex: 1 }}>
        <Body style={{ fontWeight: '600' }}>{food.name}</Body>
        <View style={[styles.row, { gap: 8, flexWrap: 'wrap' }]}>
          <Body muted style={{ fontSize: 14, lineHeight: 19 }}>
            {food.brand ? `${food.brand}, ` : ''}
            {s.amount}, {fmt(s.protein)} g protein
          </Body>
          <SourceBadge source={food.source} estimate={food.estimate} />
        </View>
      </View>
      {food.isFavorite ? <Icon name="star" size={16} color={c.star} /> : null}
      <View style={{ alignItems: 'flex-end' }}>
        <Body style={{ fontWeight: '700' }}>{fmt(s.kcal)}</Body>
        <Body muted style={{ fontSize: 13, lineHeight: 16 }}>kcal</Body>
      </View>
    </Pressable>
  );
}
