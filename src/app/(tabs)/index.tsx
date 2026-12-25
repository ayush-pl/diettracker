import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { addWater, undoLastWater, waterForDate } from '../../data/repos/bodyRepo';
import { copyMeal, deleteLog, duplicateLog, logsForDate, type FoodLog } from '../../data/repos/logRepo';
import { addDays, formatDateLabel, toDateKey } from '../../domain/dates';
import { fmt, sumNutrients } from '../../domain/nutrition';
import { amountLabel } from '../../domain/parse';
import { MEAL_TYPES, type MealType } from '../../domain/types';
import { useRequiredProfile } from '../../state/ProfileContext';
import { Body, Card, IconButton, ProgressBar, styles, Title } from '../../ui/components';
import { showDialog } from '../../ui/dialog';
import { Icon, Txt } from '../../ui/text';
import { Thali } from '../../ui/Thali';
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
  const { width, height } = useWindowDimensions();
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
  const isToday = date === toDateKey();

  function onEntryPress(log: FoodLog) {
    const run = async (a: 'Edit' | 'Duplicate to today' | 'Delete') => {
      if (a === 'Edit') router.push({ pathname: '/add-food', params: { logId: log.id } });
      if (a === 'Duplicate to today') await duplicateLog(db, log.id, toDateKey());
      if (a === 'Delete') await deleteLog(db, log.id);
      load();
    };
    showDialog(log.foodName, `${amountLabel(log.quantity, log.unit)}, ${fmt(log.kcal)} kcal`, [
      { text: 'Edit', onPress: () => run('Edit') },
      { text: 'Duplicate to today', onPress: () => run('Duplicate to today') },
      { text: 'Delete', style: 'destructive', onPress: () => run('Delete') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function onCopyYesterday(meal: MealType) {
    const n = await copyMeal(db, addDays(date, -1), meal, date);
    if (n === 0) showDialog('Nothing to copy', `No ${MEAL_LABELS[meal].toLowerCase()} logged the day before.`);
    load();
  }

  const waterButton = (label: string, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.chip, { borderColor: c.water, opacity: pressed ? 0.6 : 1 }]}
    >
      <Txt style={{ color: c.water, fontSize: 15, fontWeight: '600' }}>{label}</Txt>
    </Pressable>
  );

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      {/* Date switcher */}
      <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 8 }]}>
        <IconButton icon="chevron-back" label="Previous day" onPress={() => setDate(addDays(date, -1))} />
        <Pressable
          accessibilityRole="button"
          accessibilityHint={isToday ? undefined : 'Goes back to today'}
          onPress={() => setDate(toDateKey())}
          style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}
        >
          <Txt style={{ color: c.text, fontSize: 22, lineHeight: 26, fontWeight: '700' }}>{formatDateLabel(date)}</Txt>
          {!isToday && <Txt style={{ color: c.primary, fontSize: 14, fontWeight: '600' }}>Back to today</Txt>}
        </Pressable>
        <IconButton icon="chevron-forward" label="Next day" onPress={() => setDate(addDays(date, 1))} />
      </View>

      <Thali
        size={Math.min(width - 32, height < 700 ? 290 : 340)}
        eaten={totals.kcal}
        goal={targets.kcal}
        bowls={[
          { label: 'Protein', value: totals.protein, max: targets.protein, color: c.protein },
          { label: 'Carbs', value: totals.carbs, max: targets.carbs, color: c.carbs },
          { label: 'Fat', value: totals.fat, max: targets.fat, color: c.fat },
          { label: 'Fibre', value: totals.fiber, max: targets.fiber, color: c.fiber },
        ]}
      />
      <View style={{ height: 16 }} />

      {/* Meals */}
      <Card style={{ paddingVertical: 4 }}>
        {MEAL_TYPES.map((meal, i) => {
          const items = logs.filter((l) => l.meal === meal);
          const kcal = sumNutrients(items).kcal;
          const add = () => router.push({ pathname: '/add-food', params: { meal, date } });
          return (
            <View key={meal} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: c.border }}>
              <View style={[styles.row, { gap: 8 }]}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Add food to ${MEAL_LABELS[meal]}`} onPress={add} style={[styles.row, { flex: 1, minHeight: 44, gap: 10 }]}>
                  <Txt style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{MEAL_LABELS[meal]}</Txt>
                  {items.length > 0 && <Body muted style={{ fontSize: 15 }}>{fmt(kcal)} kcal</Body>}
                </Pressable>
                {items.length === 0 && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Copy previous day's ${MEAL_LABELS[meal].toLowerCase()}`}
                    onPress={() => onCopyYesterday(meal)}
                    style={[styles.row, { minHeight: 44, gap: 6, paddingHorizontal: 8 }]}
                  >
                    <Icon name="copy-outline" size={16} color={c.muted} />
                    <Txt style={{ color: c.muted, fontSize: 14 }}>Same as day before</Txt>
                  </Pressable>
                )}
                <IconButton icon="add" label={`Add ${MEAL_LABELS[meal].toLowerCase()}`} onPress={add} filled />
              </View>
              {items.map((l) => (
                <Pressable
                  key={l.id}
                  accessibilityRole="button"
                  onPress={() => onEntryPress(l)}
                  style={({ pressed }) => [styles.row, { gap: 12, paddingVertical: 6, minHeight: 48, opacity: pressed ? 0.6 : 1 }]}
                >
                  <View style={{ flex: 1 }}>
                    <Body>{l.foodName}</Body>
                    <Body muted style={{ fontSize: 14, lineHeight: 18 }}>
                      {amountLabel(l.quantity, l.unit)}, {fmt(l.protein)} g protein
                    </Body>
                  </View>
                  <Body style={{ fontWeight: '600', width: 52, textAlign: 'right' }}>{fmt(l.kcal)}</Body>
                </Pressable>
              ))}
            </View>
          );
        })}
      </Card>

      {/* Water */}
      <Card>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Title>Water</Title>
          <Body muted>
            {fmt(water / 1000, 2)} of {fmt(profile.waterGoalMl / 1000, 2)} L
          </Body>
        </View>
        <ProgressBar value={water} max={profile.waterGoalMl} color={c.water} />
        <View style={[styles.row, { gap: 8, marginTop: 14 }]}>
          {[250, 500].map((ml) =>
            waterButton(`+ ${ml} ml`, async () => {
              await addWater(db, profile.id, date, ml);
              load();
            }),
          )}
          {water > 0 && (
            <Pressable
              accessibilityRole="button"
              onPress={async () => {
                await undoLastWater(db, date);
                load();
              }}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}
            >
              <Txt style={{ color: c.muted, fontSize: 15 }}>Undo</Txt>
            </Pressable>
          )}
        </View>
      </Card>
    </ScrollView>
  );
}
