import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { deleteWeight, logWeight, weightHistory, type WeightEntry } from '../../data/repos/bodyRepo';
import { formatDateLabel, toDateKey } from '../../domain/dates';
import { bmi, bmiCategory } from '../../domain/energy';
import { fmt } from '../../domain/nutrition';
import { useRequiredProfile } from '../../state/ProfileContext';
import { Body, Button, Card, Field, Label, styles, Title } from '../../ui/components';
import { useColors } from '../../ui/theme';

/** Minimal bar chart of the last N weigh-ins (no chart library needed yet). */
function WeightChart({ entries }: { entries: WeightEntry[] }) {
  const c = useColors();
  const pts = entries.slice(0, 30).reverse();
  if (pts.length < 2) return <Body muted>Log at least two weigh-ins to see a trend.</Body>;
  const min = Math.min(...pts.map((p) => p.weightKg)) - 0.5;
  const max = Math.max(...pts.map((p) => p.weightKg)) + 0.5;
  return (
    <View>
      <View style={[styles.row, { alignItems: 'flex-end', height: 120, gap: 3 }]}>
        {pts.map((p) => (
          <View
            key={p.id}
            style={{
              flex: 1,
              height: `${((p.weightKg - min) / (max - min)) * 100}%`,
              minHeight: 4,
              backgroundColor: c.primary,
              borderRadius: 3,
            }}
          />
        ))}
      </View>
      <View style={[styles.row, { justifyContent: 'space-between', marginTop: 4 }]}>
        <Body muted style={{ fontSize: 12 }}>{formatDateLabel(pts[0].date)}</Body>
        <Body muted style={{ fontSize: 12 }}>{formatDateLabel(pts[pts.length - 1].date)}</Body>
      </View>
    </View>
  );
}

export default function Progress() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile, refresh } = useRequiredProfile();
  const [history, setHistory] = useState<WeightEntry[]>([]);
  const [input, setInput] = useState('');

  const load = useCallback(async () => setHistory(await weightHistory(db)), [db]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const latest = history[0]?.weightKg ?? profile.weightKg;
  const first = history[history.length - 1]?.weightKg ?? latest;
  const b = bmi(latest, profile.heightCm);
  const toGo = profile.targetWeightKg != null ? latest - profile.targetWeightKg : null;

  async function onLog() {
    const w = parseFloat(input.replace(',', '.'));
    if (!(w >= 25 && w <= 300)) return Alert.alert('Enter a weight between 25 and 300 kg');
    await logWeight(db, profile.id, toDateKey(), w);
    setInput('');
    await Promise.all([load(), refresh()]);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      <Card>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <View>
            <Label>Current</Label>
            <Text style={{ fontSize: 30, fontWeight: '800', color: c.text }}>{fmt(latest, 1)} kg</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Body muted>
              BMI {fmt(b, 1)} ({bmiCategory(b)})
            </Body>
            <Body muted>
              Change {latest - first > 0 ? '+' : ''}
              {fmt(latest - first, 1)} kg
            </Body>
            {toGo != null && <Body muted>{toGo > 0 ? `${fmt(toGo, 1)} kg to go` : 'Target reached 🎉'}</Body>}
          </View>
        </View>
      </Card>

      <Card>
        <Title>Log weight</Title>
        <Field label="Today's weight (kg)" value={input} onChangeText={setInput} keyboardType="decimal-pad" />
        <Button title="Save weigh-in" onPress={onLog} disabled={!input} />
      </Card>

      <Card>
        <Title>Trend</Title>
        <WeightChart entries={history} />
      </Card>

      <Card>
        <Title>History</Title>
        {history.length === 0 && <Body muted>No weigh-ins yet.</Body>}
        {history.map((h) => (
          <Pressable
            key={h.id}
            onLongPress={() =>
              Alert.alert('Delete weigh-in?', `${h.date} · ${h.weightKg} kg`, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    await deleteWeight(db, h.id);
                    load();
                  },
                },
              ])
            }
            style={[styles.row, { justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 0.5, borderColor: c.border }]}
          >
            <Body>{formatDateLabel(h.date)}</Body>
            <Body>{fmt(h.weightKg, 1)} kg</Body>
          </Pressable>
        ))}
      </Card>
    </ScrollView>
  );
}
