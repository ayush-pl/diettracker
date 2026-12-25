import { StyleSheet, View } from 'react-native';
import { fmt } from '../domain/nutrition';
import { ProgressBar } from './components';
import { Txt } from './text';
import { useColors } from './theme';

export interface Bowl {
  label: string;
  value: number;
  max: number;
  color: string;
}

/** The day as a thali: calories on the plate, one katori per nutrient that fills up as you eat. */
export function Thali({ size, eaten, goal, bowls }: { size: number; eaten: number; goal: number; bowls: [Bowl, Bowl, Bowl, Bowl] }) {
  const c = useColors();
  const left = goal - eaten;
  const over = left < 0;
  const bowl = size * 0.2;
  const slot = size * 0.25;
  // Centre of each katori, as a fraction of the plate: two at the sides, two along the top
  const spots = [[0.17, 0.44], [0.37, 0.18], [0.63, 0.18], [0.83, 0.44]];

  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, backgroundColor: c.plate, borderColor: c.rim,
        borderWidth: size * 0.022, alignSelf: 'center',
      }}
    >
      <View style={[StyleSheet.absoluteFill, { margin: size * 0.012, borderRadius: size / 2, borderWidth: 1, borderColor: c.border }]} />
      {bowls.map((b, i) => {
        const level = b.max > 0 ? Math.min(1, b.value / b.max) : 0;
        const inner = size * (1 - 0.044);
        return (
          <View
            key={b.label}
            accessible
            accessibilityLabel={`${b.label}: ${fmt(b.value)} of ${b.max} grams`}
            style={{ position: 'absolute', width: slot, left: spots[i][0] * inner - slot / 2, top: spots[i][1] * inner - bowl / 2, alignItems: 'center' }}
          >
            <View style={{ width: bowl, height: bowl, borderRadius: bowl / 2, backgroundColor: c.bowl, borderWidth: 3, borderColor: c.rim, overflow: 'hidden', justifyContent: 'flex-end' }}>
              <View style={{ height: `${level * 100}%`, backgroundColor: b.color }} />
            </View>
            <Txt numberOfLines={1} style={{ color: c.text, fontSize: 14, lineHeight: 18, fontWeight: '600', marginTop: 2 }}>{b.label}</Txt>
            <Txt numberOfLines={1} style={{ color: c.muted, fontSize: 13, lineHeight: 16 }}>{fmt(b.value)}/{b.max} g</Txt>
          </View>
        );
      })}
      <View style={{ position: 'absolute', left: '26%', right: '26%', top: '47%', alignItems: 'center' }}>
        <Txt adjustsFontSizeToFit numberOfLines={1} style={{ color: over ? c.over : c.text, fontSize: size * 0.17, lineHeight: size * 0.19, fontWeight: '700' }}>
          {fmt(Math.abs(left))}
        </Txt>
        <Txt style={{ color: over ? c.over : c.text, fontSize: 16, lineHeight: 20, fontWeight: '600' }}>{over ? 'kcal over' : 'kcal left'}</Txt>
        <View style={{ width: '100%', marginTop: 10 }}>
          <ProgressBar value={eaten} max={goal} color={over ? c.over : c.primary} />
        </View>
        <Txt style={{ color: c.muted, fontSize: 14, lineHeight: 18, marginTop: 6 }}>{fmt(eaten)} of {fmt(goal)}</Txt>
      </View>
    </View>
  );
}
