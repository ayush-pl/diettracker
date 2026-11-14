import { Text, View } from 'react-native';
import type { FoodSource } from '../data/repos/foodRepo';
import type { DietTag } from '../domain/diet';
import { useColors } from './theme';

function Badge({ text, color }: { text: string; color: string }) {
  return (
    <View style={{ borderWidth: 1, borderColor: color, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 }}>
      <Text style={{ color, fontSize: 11, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

const SOURCE_LABEL: Record<FoodSource, string | null> = {
  bundled: null,
  custom: 'custom',
  recipe: 'recipe',
  off: 'Open Food Facts',
  usda: 'USDA',
};

export function SourceBadge({ source }: { source: FoodSource }) {
  const c = useColors();
  const label = SOURCE_LABEL[source];
  return label ? <Badge text={label} color={c.muted} /> : null;
}

/** Indian-style veg / non-veg marker. */
export function DietBadge({ tag }: { tag: DietTag }) {
  const c = useColors();
  if (tag === 'nonveg') return <Badge text="● non-veg" color={c.danger} />;
  if (tag === 'egg') return <Badge text="● egg" color={c.over} />;
  if (tag === 'vegan') return <Badge text="● vegan" color={c.fiber} />;
  return <Badge text="● veg" color={c.fiber} />;
}
