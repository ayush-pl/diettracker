import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { saveProfile } from '../data/repos/profileRepo';
import { logWeight } from '../data/repos/bodyRepo';
import { toDateKey } from '../domain/dates';
import { ACTIVITY_LABELS, calculateTargets, defaultWaterGoalMl, GOAL_LABELS } from '../domain/energy';
import { parseAmount } from '../domain/parse';
import type { ActivityLevel, DietType, GoalType, Sex } from '../domain/types';
import { useProfile } from '../state/ProfileContext';
import { Body, Button, Card, ChipGroup, Field, Label, styles, Title, Toggle } from '../ui/components';
import { useColors } from '../ui/theme';

/** "5.8" and "5'8" both mean 5 ft 8 in when people type a height. */
function feetToCm(text: string) {
  const [ft, inches = '0'] = text.split(/[^0-9]+/);
  return Math.round((Number(ft) * 12 + Math.min(11, Number(inches) || 0)) * 2.54);
}

export default function Onboarding() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile: existing, refresh } = useProfile();

  const [name, setName] = useState(existing?.name ?? '');
  const [sex, setSex] = useState<Sex>(existing?.sex ?? 'male');
  const [age, setAge] = useState(existing ? String(existing.age) : '');
  const [height, setHeight] = useState(existing ? String(existing.heightCm) : '');
  const [weight, setWeight] = useState(existing ? String(existing.weightKg) : '');
  const [target, setTarget] = useState(existing?.targetWeightKg ? String(existing.targetWeightKg) : '');
  const [activity, setActivity] = useState<ActivityLevel>(existing?.activityLevel ?? 'light');
  const [goal, setGoal] = useState<GoalType>(existing?.goal ?? 'recomp');
  const [diet, setDiet] = useState<DietType>(existing?.dietType ?? 'vegetarian');
  const [highProtein, setHighProtein] = useState(existing?.highProtein ?? true);
  const [allergies, setAllergies] = useState(existing?.allergies ?? '');
  const [saving, setSaving] = useState(false);

  const stats = { age: parseAmount(age), heightCm: parseAmount(height), weightKg: parseAmount(weight) };
  const t = parseAmount(target);
  const between = (v: number, lo: number, hi: number) => v >= lo && v <= hi;
  // Below BMI 16 is dangerous underweight, never a goal to steer someone towards
  const lowestTarget = Math.ceil(16 * (stats.heightCm / 100) ** 2);
  const errors = {
    age: age && !between(stats.age, 13, 100) ? 'Enter an age from 13 to 100.' : undefined,
    height: !height || between(stats.heightCm, 100, 250)
      ? undefined
      : between(stats.heightCm, 3, 8)
        ? `That looks like feet. ${height} ft is about ${feetToCm(height)} cm.`
        : 'Enter your height in cm, e.g. 170.',
    weight: weight && !between(stats.weightKg, 25, 300) ? 'Enter a weight from 25 to 300 kg.' : undefined,
    target: !target || (t >= lowestTarget && t <= 300) || !between(stats.heightCm, 100, 250)
      ? undefined
      : t < lowestTarget ? `Too low for your height. Choose ${lowestTarget} kg or more.` : 'Enter a weight in kg.',
  };
  const missing = !age || !height || !weight;
  const valid = !missing && !Object.values(errors).some(Boolean);

  const preview = useMemo(
    () => (valid ? calculateTargets({ sex, ...stats, activityLevel: activity, goal, highProtein }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [valid, sex, age, height, weight, activity, goal, highProtein],
  );

  async function onSave() {
    if (!valid) return;
    setSaving(true);
    try {
      const saved = await saveProfile(db, {
        name: name.trim(),
        sex,
        ...stats,
        targetWeightKg: Number.isFinite(t) ? t : null,
        activityLevel: activity,
        goal,
        dietType: diet,
        highProtein,
        allergies: allergies.trim(),
        waterGoalMl: existing?.waterGoalMl ?? defaultWaterGoalMl(stats.weightKg),
      });
      if (!existing || existing.weightKg !== stats.weightKg) {
        await logWeight(db, saved.id, toDateKey(), stats.weightKg);
      }
      await refresh();
      if (existing) router.back();
      else router.replace('/(tabs)');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      {!existing && (
        <Card>
          <Title>Welcome to DietTracker</Title>
          <Body muted>
            A few details set your daily targets. There&apos;s no account, and everything stays on this phone.
          </Body>
        </Card>
      )}

      <Card>
        <Field label="Name (optional)" value={name} onChangeText={setName} placeholder="What should we call you?" />
        <Label>Sex (for calorie formula)</Label>
        <ChipGroup
          value={sex}
          onChange={setSex}
          options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]}
        />
        <View style={[styles.row, { gap: 10, alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Field label="Age" hint={errors.age} value={age} onChangeText={setAge} keyboardType="number-pad" placeholder="years" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Height (cm)" hint={errors.height} value={height} onChangeText={setHeight} keyboardType="decimal-pad" placeholder="cm" />
          </View>
        </View>
        <View style={[styles.row, { gap: 10, alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Field label="Weight (kg)" hint={errors.weight} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="kg" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Target (kg)" hint={errors.target} value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="optional" />
          </View>
        </View>
      </Card>

      <Card>
        <Label>Activity level</Label>
        <ChipGroup
          value={activity}
          onChange={setActivity}
          options={(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((k) => ({ value: k, label: ACTIVITY_LABELS[k] }))}
        />
        <Label>Goal</Label>
        <ChipGroup
          value={goal}
          onChange={setGoal}
          options={(Object.keys(GOAL_LABELS) as GoalType[]).map((k) => ({ value: k, label: GOAL_LABELS[k] }))}
        />
        <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 4 }]}>
          <Body>High-protein targets</Body>
          <Toggle label="High-protein targets" value={highProtein} onChange={setHighProtein} />
        </View>
      </Card>

      <Card>
        <Label>Diet</Label>
        <ChipGroup
          value={diet}
          onChange={setDiet}
          options={[
            { value: 'vegetarian', label: 'Vegetarian' },
            { value: 'eggetarian', label: 'Eggetarian' },
            { value: 'vegan', label: 'Vegan' },
            { value: 'jain', label: 'Jain' },
            { value: 'non_vegetarian', label: 'Non-veg' },
          ]}
        />
        <Field label="Allergies / foods to avoid" value={allergies} onChangeText={setAllergies} placeholder="e.g. peanuts, lactose" />
      </Card>

      {preview && (
        <Card>
          <Title>Your daily targets</Title>
          <Body muted>
            You burn about {preview.tdee} kcal a day.
          </Body>
          <Body style={{ fontSize: 28, fontWeight: '700', marginVertical: 8 }}>{preview.kcal} kcal</Body>
          <Body>
            {preview.protein} g protein, {preview.carbs} g carbs, {preview.fat} g fat, {preview.fiber} g fibre
          </Body>
        </Card>
      )}

      {!valid && (
        <Body muted style={{ textAlign: 'center', marginBottom: 8 }}>
          {missing ? 'Fill in age, height and weight to continue.' : 'Fix the highlighted fields above to continue.'}
        </Body>
      )}
      <Button title={existing ? 'Save changes' : 'Start tracking'} onPress={onSave} disabled={!valid || saving} />
    </ScrollView>
  );
}
