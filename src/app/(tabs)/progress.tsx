import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import {
  addPhoto,
  deleteMeasurement,
  deletePhoto,
  deleteWeight,
  listPhotos,
  logWeight,
  MEASUREMENT_FIELDS,
  measurementHistory,
  saveMeasurements,
  weightHistory,
  type MeasurementEntry,
  type Measurements,
  type ProgressPhoto,
  type WeightEntry,
} from '../../data/repos/bodyRepo';
import { formatDateLabel, toDateKey } from '../../domain/dates';
import { bmi, bmiCategory } from '../../domain/energy';
import { fmt } from '../../domain/nutrition';
import { deletePhotoFile, pickProgressPhoto } from '../../services/photos';
import { useRequiredProfile } from '../../state/ProfileContext';
import { Body, Button, Card, Field, Label, styles, Title } from '../../ui/components';
import { showDialog } from '../../ui/dialog';
import { Txt } from '../../ui/text';
import { useColors } from '../../ui/theme';

/** Bar chart of the last 30 weigh-ins with a dashed target line. */
function WeightChart({ entries, target }: { entries: WeightEntry[]; target: number | null }) {
  const c = useColors();
  const pts = entries.slice(0, 30).reverse();
  if (pts.length < 2) return <Body muted>Log at least two weigh-ins to see a trend.</Body>;
  const values = pts.map((p) => p.weightKg);
  const min = Math.min(...values, target ?? Infinity) - 0.5;
  const max = Math.max(...values, target ?? -Infinity) + 0.5;
  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <View>
      <View style={{ height: 140 }}>
        <View style={[styles.row, { alignItems: 'flex-end', height: '100%', gap: 3 }]}>
          {pts.map((p) => (
            <View
              key={p.id}
              style={{ flex: 1, height: `${pct(p.weightKg)}%`, minHeight: 4, backgroundColor: c.primary, borderRadius: 3 }}
            />
          ))}
        </View>
        {target != null && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: `${pct(target)}%`,
              borderTopWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: c.over,
            }}
          />
        )}
      </View>
      <View style={[styles.row, { justifyContent: 'space-between', marginTop: 4 }]}>
        <Body muted style={{ fontSize: 12 }}>{formatDateLabel(pts[0].date)}</Body>
        {target != null && <Body muted style={{ fontSize: 12, color: c.over }}>- - target {fmt(target, 1)} kg</Body>}
        <Body muted style={{ fontSize: 12 }}>{formatDateLabel(pts[pts.length - 1].date)}</Body>
      </View>
    </View>
  );
}

/** Asian Indian cut-offs, which are lower than the international ones. */
const BMI_LABELS = { underweight: 'below healthy range', normal: 'in healthy range', overweight: 'above healthy range', obese: 'well above healthy range' };

const EMPTY_MEASUREMENTS: Record<keyof Measurements, string> = {
  waistCm: '',
  chestCm: '',
  hipsCm: '',
  armCm: '',
  thighCm: '',
  neckCm: '',
  bodyFatPct: '',
};

export default function Progress() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile, refresh } = useRequiredProfile();
  const [history, setHistory] = useState<WeightEntry[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementEntry[]>([]);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [input, setInput] = useState('');
  const [mInput, setMInput] = useState(EMPTY_MEASUREMENTS);
  const [showMeasureForm, setShowMeasureForm] = useState(false);

  const load = useCallback(async () => {
    const [w, m, p] = await Promise.all([weightHistory(db), measurementHistory(db), listPhotos(db)]);
    setHistory(w);
    setMeasurements(m);
    setPhotos(p);
  }, [db]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const latest = history[0]?.weightKg ?? profile.weightKg;
  const first = history[history.length - 1]?.weightKg ?? latest;
  const b = bmi(latest, profile.heightCm);
  const toGo = profile.targetWeightKg != null ? latest - profile.targetWeightKg : null;

  async function onLogWeight() {
    const w = parseFloat(input.replace(',', '.'));
    if (!(w >= 25 && w <= 300)) return showDialog('Enter a weight between 25 and 300 kg');
    await logWeight(db, profile.id, toDateKey(), w);
    setInput('');
    await Promise.all([load(), refresh()]);
  }

  async function onSaveMeasurements() {
    const parsed = Object.fromEntries(
      Object.entries(mInput).map(([k, v]) => {
        const n = parseFloat(v.replace(',', '.'));
        return [k, Number.isFinite(n) && n > 0 ? n : null];
      }),
    ) as unknown as Measurements;
    if (Object.values(parsed).every((v) => v === null)) return showDialog('Enter at least one measurement');
    if (parsed.bodyFatPct != null && (parsed.bodyFatPct < 2 || parsed.bodyFatPct > 70)) return showDialog('Enter a body fat between 2 and 70 %');
    await saveMeasurements(db, profile.id, toDateKey(), parsed);
    setMInput(EMPTY_MEASUREMENTS);
    setShowMeasureForm(false);
    load();
  }

  async function onAddPhoto(source: 'camera' | 'library') {
    try {
      const uri = await pickProgressPhoto(source);
      if (uri) {
        await addPhoto(db, profile.id, toDateKey(), uri);
        load();
      }
    } catch (e) {
      showDialog('Could not add photo', (e as Error).message);
    }
  }

  const lastM = measurements[0];
  const prevM = measurements[1];

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Card>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <View>
            <Label>Current</Label>
            <Txt style={{ fontSize: 30, fontWeight: '800', color: c.text }}>{fmt(latest, 1)} kg</Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Body muted>
              BMI {fmt(b, 1)}, {BMI_LABELS[bmiCategory(b)]}
            </Body>
            <Body muted>
              Change {latest - first > 0 ? '+' : ''}
              {fmt(latest - first, 1)} kg
            </Body>
            {toGo != null && <Body muted>{toGo > 0 ? `${fmt(toGo, 1)} kg to go` : 'Target reached'}</Body>}
          </View>
        </View>
      </Card>

      <Card>
        <Title>Log weight</Title>
        <Field label="Today's weight (kg)" value={input} onChangeText={setInput} keyboardType="decimal-pad" />
        <Button title="Save weigh-in" onPress={onLogWeight} disabled={!input} />
      </Card>

      <Card>
        <Title>Trend</Title>
        <WeightChart entries={history} target={profile.targetWeightKg} />
      </Card>

      <Card>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Title>Measurements</Title>
          <Pressable accessibilityRole="button" onPress={() => setShowMeasureForm((v) => !v)} style={{ minHeight: 44, justifyContent: 'center', paddingLeft: 16 }}>
            <Txt style={{ color: c.primary, fontWeight: '600' }}>{showMeasureForm ? 'Cancel' : '+ Add'}</Txt>
          </Pressable>
        </View>
        {showMeasureForm && (
          <View>
            <View style={[styles.row, { flexWrap: 'wrap', gap: 10 }]}>
              {MEASUREMENT_FIELDS.map((f) => (
                <View key={f.key} style={{ width: '47%' }}>
                  <Field
                    label={`${f.label} (${f.unit})`}
                    value={mInput[f.key]}
                    onChangeText={(t) => setMInput((m) => ({ ...m, [f.key]: t }))}
                    keyboardType="decimal-pad"
                  />
                </View>
              ))}
            </View>
            <Button title="Save measurements" onPress={onSaveMeasurements} />
          </View>
        )}
        {!showMeasureForm && !lastM && <Body muted>Track waist, chest, arms and more — they often change before the scale does.</Body>}
        {!showMeasureForm && lastM && (
          <View>
            <Body muted style={{ marginBottom: 6 }}>Latest: {formatDateLabel(lastM.date)}</Body>
            {MEASUREMENT_FIELDS.filter((f) => lastM[f.key] != null).map((f) => {
              const v = lastM[f.key]!;
              const p = prevM?.[f.key];
              const diff = p != null ? v - p : null;
              return (
                <View key={f.key} style={[styles.row, { justifyContent: 'space-between', paddingVertical: 4 }]}>
                  <Body>{f.label}</Body>
                  <Body>
                    {fmt(v, 1)} {f.unit}
                    {diff != null && diff !== 0 ? `  (${diff > 0 ? '+' : ''}${fmt(diff, 1)})` : ''}
                  </Body>
                </View>
              );
            })}
            <Pressable
              onLongPress={() =>
                showDialog('Delete these measurements?', lastM.date, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                      await deleteMeasurement(db, lastM.id);
                      load();
                    },
                  },
                ])
              }
            >
              <Body muted style={{ fontSize: 12, marginTop: 6 }}>Long-press here to delete the latest entry.</Body>
            </Pressable>
          </View>
        )}
      </Card>

      <Card>
        <Title>Progress photos</Title>
        <Body muted style={{ fontSize: 13, marginBottom: 8 }}>Stored privately on this phone only.</Body>
        <View style={[styles.row, { flexWrap: 'wrap', gap: 8, marginBottom: 12 }]}>
          {photos.map((p) => (
            <Pressable
              key={p.id}
              onLongPress={() =>
                showDialog('Delete photo?', formatDateLabel(p.date), [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                      await deletePhoto(db, p.id);
                      deletePhotoFile(p.uri);
                      load();
                    },
                  },
                ])
              }
            >
              <Image source={{ uri: p.uri }} style={{ width: 96, height: 128, borderRadius: 8 }} contentFit="cover" />
              <Body muted style={{ fontSize: 11, textAlign: 'center' }}>{formatDateLabel(p.date)}</Body>
            </Pressable>
          ))}
        </View>
        <View style={[styles.row, { gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Button title="Take photo" variant="secondary" onPress={() => onAddPhoto('camera')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="From gallery" variant="secondary" onPress={() => onAddPhoto('library')} />
          </View>
        </View>
      </Card>

      <Card>
        <Title>Weight history</Title>
        {history.length === 0 && <Body muted>No weigh-ins yet.</Body>}
        {history.map((h) => (
          <Pressable
            key={h.id}
            onLongPress={() =>
              showDialog('Delete weigh-in?', `${h.date} · ${h.weightKg} kg`, [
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
            style={[styles.row, { justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderColor: c.border }]}
          >
            <Body>{formatDateLabel(h.date)}</Body>
            <Body>{fmt(h.weightKg, 1)} kg</Body>
          </Pressable>
        ))}
      </Card>
    </ScrollView>
  );
}
