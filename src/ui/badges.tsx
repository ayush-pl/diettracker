import { View } from 'react-native';
import type { Food, FoodSource } from '../data/repos/foodRepo';
import type { DietTag } from '../domain/diet';
import { Txt } from './text';
import { useColors } from './theme';

const SOURCE_LABEL: Record<FoodSource, string | null> = {
  bundled: null,
  custom: 'Yours',
  recipe: 'Your recipe',
  off: 'Open Food Facts',
  usda: 'USDA',
};

export function SourceBadge({ source, estimate }: Pick<Food, 'source'> & { estimate?: Food['estimate'] }) {
  const c = useColors();
  const label = estimate ? 'Your estimate' : SOURCE_LABEL[source];
  if (!label) return null;
  return (
    <View style={{ backgroundColor: c.track, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
      <Txt style={{ color: c.muted, fontSize: 12, fontWeight: '600' }}>{label}</Txt>
    </View>
  );
}

const DIET: Record<DietTag, { label: string; color: 'veg' | 'egg' | 'nonveg' }> = {
  vegan: { label: 'Vegan', color: 'veg' },
  veg: { label: 'Vegetarian', color: 'veg' },
  egg: { label: 'Contains egg', color: 'egg' },
  nonveg: { label: 'Non-vegetarian', color: 'nonveg' },
};

/** The dot-in-a-square printed on every Indian food packet. */
export function DietMark({ tag, size = 14 }: { tag: DietTag; size?: number }) {
  const c = useColors();
  const { label, color } = DIET[tag];
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={{ width: size, height: size, borderWidth: 1.5, borderRadius: 2, borderColor: c[color], alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ width: size * 0.45, height: size * 0.45, borderRadius: size, backgroundColor: c[color] }} />
    </View>
  );
}
