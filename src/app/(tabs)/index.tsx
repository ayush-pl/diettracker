import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { addWater, undoLastWater, waterForDate } from '../../data/repos/bodyRepo';
import { copyMeal, deleteLog, duplicateLog, logsForDate, type FoodLog } from '../../data/repos/logRepo';
import { addDays, formatDateLabel, toDateKey } from '../../domain/dates';
import { fmt, sumNutrients } from '../../domain/nutrition';
import { MEAL_TYPES, type MealType } from '../../domain/types';
import { useRequiredProfile } from '../../state/ProfileContext';
import { Body, Card, Label, ProgressBar, styles, Title } from '../../ui/components';
import { useColors } from '../../ui/theme';

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
};

export default function Today() {
  const db = useSQLiteContext();
  const c = useColors();
  const { profile, targets } = useRequiredProfile();
  const [date, setDate] = useState(toDateKey());
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [water, setWater] = useState(0);

  const load = useCallback(async () => {
    const [l, w] = await Promise.all([logsForDate(db, date), waterForDate(db, date)]);
    setLogs(l);
    setWater(w);
  }, [db, date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const totals = sumNutrients(logs);
  const remaining = targets.kcal - totals.kcal;

  function onEntryPress(log: FoodLog) {
    const actions = ['Edit', 'Duplicate to today', 'Delete', 'Cancel'] as const;
    const run = async (a: (typeof actions)[number]) => {
      if (a === 'Edit') router.push({ pathname: '/add-food', params: { logId: log.id } });
      if (a === 'Duplicate to today') await duplicateLog(db, log.id, toDateKey());
      if (a === 'Delete') await deleteLog(db, log.id);
      load();
    };
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: [...actions], destructiveButtonIndex: 2, cancelButtonIndex: 3, title: log.foodName },
        (i) => run(actions[i]),
      );
    } else {
      Alert.alert(log.foodName, `${fmt(log.quantity, 2)} ${log.unit} · ${fmt(log.kcal)} kcal`, [
        { text: 'Delete', style: 'destructive', onPress: () => run('Delete') },
        { text: 'Duplicate to today', onPress: () => run('Duplicate to today') },
        { text: 'Edit', onPress: () => run('Edit') },
      ], { cancelable: true });
    }
  }

  async function onCopyYesterday(meal: MealType) {
    const n = await copyMeal(db, addDays(date, -1), meal, date);
    if (n === 0) Alert.alert('Nothing to copy', `No ${MEAL_LABELS[meal].toLowerCase()} logged the day before.`);
    load();
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      {/* Date switcher */}
      <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 12 }]}>
        <Pressable hitSlop={12} onPress={() => setDate(addDays(date, -1))}>
          <Text style={{ color: c.primary, fontSize: 22 }}>‹</Text>
        </Pressable>
        <Pressable onPress={() => setDate(toDateKey())}>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '600' }}>{formatDateLabel(date)}</Text>
        </Pressable>
        <Pressable hitSlop={12} onPress={() => setDate(addDays(date, 1))}>
          <Text style={{ color: c.primary, fontSize: 22 }}>›</Text>
        </Pressable>
      </View>

      {/* Calories */}
      <Card>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <View>
            <Label>{remaining >= 0 ? 'Remaining' : 'Over by'}</Label>
            <Text style={{ fontSize: 34, fontWeight: '800', color: remaining >= 0 ? c.text : c.over }}>
              {fmt(Math.abs(remaining))}
            </Text>
            <Body muted>kcal</Body>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Body muted>Goal {targets.kcal}</Body>
            <Body muted>Eaten {fmt(totals.kcal)}</Body>
          </View>
        </View>
        <View style={{ marginTop: 12 }}>
          <ProgressBar value={totals.kcal} max={targets.kcal} color={c.primary} />
        </View>
      </Card>

      {/* Macros */}
      <Card>
        {([
          ['Protein', totals.protein, targets.protein, c.protein],
          ['Carbs', totals.carbs, targets.carbs, c.carbs],
          ['Fat', totals.fat, targets.fat, c.fat],
          ['Fiber', totals.fiber, targets.fiber, c.fiber],
        ] as const).map(([label, value, max, color]) => (
          <View key={label} style={{ marginBottom: 10 }}>
            <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 4 }]}>
              <Body>{label}</Body>
              <Body muted>
                {fmt(value)} / {max} g · {value <= max ? `${fmt(max - value)} g left` : `${fmt(value - max)} g over`}
              </Body>
            </View>
            <ProgressBar value={value} max={max} color={color} />
          </View>
        ))}
      </Card>

      {/* Meals */}
      {MEAL_TYPES.map((meal) => {
        const items = logs.filter((l) => l.meal === meal);
        const kcal = sumNutrients(items).kcal;
        return (
          <Card key={meal}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Title>{MEAL_LABELS[meal]}</Title>
              <Body muted>
                {fmt(kcal)} kcal{totals.kcal > 0 && kcal > 0 ? ` · ${fmt((kcal / totals.kcal) * 100)}%` : ''}
              </Body>
            </View>
            {items.map((l) => (
              <Pressable
                key={l.id}
                onPress={() => onEntryPress(l)}
                style={[styles.row, { justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 0.5, borderColor: c.border }]}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Body>{l.foodName}</Body>
                  <Body muted style={{ fontSize: 13 }}>
                    {fmt(l.quantity, 2)} {l.unit} · P {fmt(l.protein)} C {fmt(l.carbs)} F {fmt(l.fat)}
                  </Body>
                </View>
                <Body>{fmt(l.kcal)}</Body>
              </Pressable>
            ))}
            <View style={[styles.row, { gap: 16, marginTop: 8 }]}>
              <Pressable onPress={() => router.push({ pathname: '/add-food', params: { meal, date } })}>
                <Text style={{ color: c.primary, fontWeight: '600' }}>+ Add food</Text>
              </Pressable>
              {items.length === 0 && (
                <Pressable onPress={() => onCopyYesterday(meal)}>
                  <Text style={{ color: c.muted }}>Copy previous day</Text>
                </Pressable>
              )}
            </View>
          </Card>
        );
      })}

      {/* Water */}
      <Card>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Title>Water 💧</Title>
          <Body muted>
            {fmt(water / 1000, 2)} / {fmt(profile.waterGoalMl / 1000, 2)} L
          </Body>
        </View>
        <ProgressBar value={water} max={profile.waterGoalMl} color={c.water} />
        <View style={[styles.row, { gap: 16, marginTop: 12 }]}>
          {[250, 500].map((ml) => (
            <Pressable
              key={ml}
              onPress={async () => {
                await addWater(db, profile.id, date, ml);
                load();
              }}
            >
              <Text style={{ color: c.water, fontWeight: '600' }}>+{ml} ml</Text>
            </Pressable>
          ))}
          {water > 0 && (
            <Pressable
              onPress={async () => {
                await undoLastWater(db, date);
                load();
              }}
            >
              <Text style={{ color: c.muted }}>Undo</Text>
            </Pressable>
          )}
        </View>
      </Card>
    </ScrollView>
  );
}
