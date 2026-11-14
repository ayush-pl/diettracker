import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { saveProfile } from '../data/repos/profileRepo';
import { logWeight } from '../data/repos/bodyRepo';
import { toDateKey } from '../domain/dates';
import { ACTIVITY_LABELS, calculateTargets, defaultWaterGoalMl, GOAL_LABELS } from '../domain/energy';
import type { ActivityLevel, DietType, GoalType, Sex } from '../domain/types';
import { useProfile } from '../state/ProfileContext';
import { Body, Button, Card, ChipGroup, Field, Label, styles, Title } from '../ui/components';
import { useColors } from '../ui/theme';

const num = (s: string) => {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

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

  const stats = { age: num(age), heightCm: num(height), weightKg: num(weight) };
  const valid =
    stats.age >= 13 && stats.age <= 100 &&
    stats.heightCm >= 100 && stats.heightCm <= 250 &&
    stats.weightKg >= 25 && stats.weightKg <= 300;

  const preview = useMemo(
    () => (valid ? calculateTargets({ sex, ...stats, activityLevel: activity, goal, highProtein }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [valid, sex, age, height, weight, activity, goal, highProtein],
  );

  async function onSave() {
    if (!valid) return;
    setSaving(true);
    try {
      const t = num(target);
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
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      {!existing && (
        <Card>
          <Title>Welcome 👋</Title>
          <Body muted>
            No account needed — everything stays on this phone. You can connect to the cloud later from Settings.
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
        <View style={[styles.row, { gap: 10 }]}>
          <View style={{ flex: 1 }}>
            <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" placeholder="years" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Height (cm)" value={height} onChangeText={setHeight} keyboardType="decimal-pad" placeholder="cm" />
          </View>
        </View>
        <View style={[styles.row, { gap: 10 }]}>
          <View style={{ flex: 1 }}>
            <Field label="Weight (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="kg" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Target (kg)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="optional" />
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
          <Switch value={highProtein} onValueChange={setHighProtein} />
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
            BMR {preview.bmr} kcal · TDEE {preview.tdee} kcal
          </Body>
          <Body style={{ fontSize: 28, fontWeight: '700', marginVertical: 8 }}>{preview.kcal} kcal</Body>
          <Body>
            Protein {preview.protein} g · Carbs {preview.carbs} g · Fat {preview.fat} g · Fiber {preview.fiber} g
          </Body>
        </Card>
      )}

      <Button title={existing ? 'Save changes' : 'Start tracking'} onPress={onSave} disabled={!valid || saving} />
    </ScrollView>
  );
}
