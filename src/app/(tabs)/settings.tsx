import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState, type ReactNode } from 'react';
import { Alert, ScrollView, Switch, View } from 'react-native';
import { deleteAllData } from '../../data/repos/backupRepo';
import { saveProfile } from '../../data/repos/profileRepo';
import { getSettings } from '../../data/repos/settingsRepo';
import { ACTIVITY_LABELS, GOAL_LABELS } from '../../domain/energy';
import { reminderHours } from '../../domain/reminders';
import { canUseAppLock, unlock } from '../../services/appLock';
import { pickAndRestoreBackup, shareFoodLogCsv, shareJsonBackup } from '../../services/backupFiles';
import { deleteAllPhotoFiles } from '../../services/photos';
import { scheduleWaterReminders } from '../../services/reminders';
import { useRequiredProfile } from '../../state/ProfileContext';
import { useSettings } from '../../state/SettingsContext';
import { Body, Button, Card, ChipGroup, Field, Label, styles, Title } from '../../ui/components';

function ToggleRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 10, gap: 12 }]}>
      <View style={{ flex: 1 }}>
        <Body>{label}</Body>
        {hint ? <Body muted style={{ fontSize: 13 }}>{hint}</Body> : null}
      </View>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

const Gap = () => <View style={{ height: 8 }} />;
const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card>
    <Title>{title}</Title>
    {children}
  </Card>
);

const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'am' : 'pm'}`;

export default function Settings() {
  const db = useSQLiteContext();
  const { profile, targets, refresh } = useRequiredProfile();
  const { settings, update, reload } = useSettings();
  const [water, setWater] = useState(String(profile.waterGoalMl));
  const [usdaKey, setUsdaKey] = useState(settings.usdaApiKey);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, errorTitle: string) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert(errorTitle, (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  async function onSaveWater() {
    const ml = parseInt(water, 10);
    if (!(ml >= 500 && ml <= 6000)) return Alert.alert('Enter a goal between 500 and 6000 ml');
    await saveProfile(db, { ...profile, waterGoalMl: ml });
    await refresh();
    Alert.alert('Saved', `Daily water goal: ${ml} ml`);
  }

  async function applyReminders(patch: Partial<typeof settings>) {
    const next = { ...settings, ...patch };
    const ok = await scheduleWaterReminders({
      enabled: next.waterReminders,
      startHour: next.waterReminderStartHour,
      endHour: next.waterReminderEndHour,
      everyHours: next.waterReminderEveryHours,
    });
    if (!ok) {
      Alert.alert('Notifications are off', 'Allow notifications for DietTracker in Android settings to get reminders.');
      await update({ waterReminders: false });
      return;
    }
    await update(patch);
  }

  async function onToggleLock(v: boolean) {
    if (v) {
      if (!(await canUseAppLock())) {
        return Alert.alert('No screen lock', 'Set up a fingerprint, face unlock or PIN on your phone first.');
      }
      if (!(await unlock())) return;
    }
    await update({ appLock: v });
  }

  function onRestore() {
    Alert.alert(
      'Restore a backup?',
      'Everything currently on this phone (profile, diary, weights, custom foods) will be replaced by the backup.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Choose file',
          onPress: () =>
            run(async () => {
              if (await pickAndRestoreBackup(db)) {
                await Promise.all([refresh(), reload()]);
                const restored = await getSettings(db);
                await scheduleWaterReminders({
                  enabled: restored.waterReminders,
                  startHour: restored.waterReminderStartHour,
                  endHour: restored.waterReminderEndHour,
                  everyHours: restored.waterReminderEveryHours,
                });
                Alert.alert('Restored', 'Your backup has been restored.');
              }
            }, 'Restore failed'),
        },
      ],
    );
  }

  function onDeleteAll() {
    Alert.alert('Delete all data?', 'This permanently erases your profile, diary, photos and every log on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete everything',
        style: 'destructive',
        onPress: async () => {
          await scheduleWaterReminders({ enabled: false, startHour: 0, endHour: 0, everyHours: 1 }).catch(() => {});
          await deleteAllData(db);
          deleteAllPhotoFiles();
          await reload();
          await refresh(); // tabs layout redirects to onboarding once the profile is gone
        },
      },
    ]);
  }

  const reminderCount = reminderHours(
    settings.waterReminderStartHour,
    settings.waterReminderEndHour,
    settings.waterReminderEveryHours,
  ).length;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Card>
        <Title>{profile.name || 'Your profile'}</Title>
        <Body muted>
          {profile.age} y · {profile.heightCm} cm · {profile.weightKg} kg
          {profile.targetWeightKg ? ` → ${profile.targetWeightKg} kg` : ''}
        </Body>
        <Body muted>
          {GOAL_LABELS[profile.goal]} · {ACTIVITY_LABELS[profile.activityLevel]}
        </Body>
        <Body muted style={{ marginBottom: 12 }}>
          Targets: {targets.kcal} kcal · P {targets.protein} g · C {targets.carbs} g · F {targets.fat} g · Fiber{' '}
          {targets.fiber} g
        </Body>
        <Button title="Edit profile & goals" variant="secondary" onPress={() => router.push('/onboarding')} />
        <Gap />
        <Button title="My foods & recipes" variant="secondary" onPress={() => router.push('/my-foods')} />
      </Card>

      <Section title="Food search">
        <ToggleRow
          label="Show foods outside my diet"
          hint={`Your diet: ${profile.dietType.replace('_', '-')}. Off = hide non-matching foods.`}
          value={settings.showAllDiets}
          onChange={(v) => update({ showAllDiets: v })}
        />
        <ToggleRow
          label="Search online"
          hint="Also search Open Food Facts and USDA when online."
          value={settings.onlineSearch}
          onChange={(v) => update({ onlineSearch: v })}
        />
        <Field
          label="USDA API key (optional)"
          value={usdaKey}
          onChangeText={setUsdaKey}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Free from api.data.gov — blank uses a shared demo key"
        />
        <Button title="Save key" variant="secondary" onPress={() => update({ usdaApiKey: usdaKey.trim() })} />
      </Section>

      <Section title="Hydration">
        <Field label="Daily water goal (ml)" value={water} onChangeText={setWater} keyboardType="number-pad" />
        <Button title="Save goal" variant="secondary" onPress={onSaveWater} />
        <View style={{ height: 16 }} />
        <ToggleRow
          label="Water reminders"
          hint={settings.waterReminders ? `${reminderCount} reminders a day` : 'Get a nudge to drink water'}
          value={settings.waterReminders}
          onChange={(v) => applyReminders({ waterReminders: v })}
        />
        {settings.waterReminders && (
          <>
            <Label>Every</Label>
            <ChipGroup
              value={String(settings.waterReminderEveryHours)}
              onChange={(v) => applyReminders({ waterReminderEveryHours: Number(v) })}
              options={[1, 2, 3].map((h) => ({ value: String(h), label: `${h} h` }))}
            />
            <Label>From</Label>
            <ChipGroup
              value={String(settings.waterReminderStartHour)}
              onChange={(v) => applyReminders({ waterReminderStartHour: Number(v) })}
              options={[6, 7, 8, 9, 10].map((h) => ({ value: String(h), label: hourLabel(h) }))}
            />
            <Label>Until</Label>
            <ChipGroup
              value={String(settings.waterReminderEndHour)}
              onChange={(v) => applyReminders({ waterReminderEndHour: Number(v) })}
              options={[19, 20, 21, 22, 23].map((h) => ({ value: String(h), label: hourLabel(h) }))}
            />
          </>
        )}
      </Section>

      <Section title="Privacy">
        <ToggleRow
          label="App lock"
          hint="Require fingerprint / face / PIN to open the app."
          value={settings.appLock}
          onChange={onToggleLock}
        />
      </Section>

      <Section title="Cloud sync">
        <Body muted style={{ marginBottom: 12 }}>
          Your data lives only on this phone — no account needed. Optional cloud sync (Supabase) is planned for a later
          update; until then, export a backup regularly (e.g. to Google Drive).
        </Body>
        <Button title="Connect to cloud (coming soon)" variant="secondary" disabled onPress={() => {}} />
      </Section>

      <Section title="Your data">
        <Button title="Export full backup (JSON)" variant="secondary" disabled={busy} onPress={() => run(() => shareJsonBackup(db), 'Export failed')} />
        <Gap />
        <Button title="Export food diary (CSV)" variant="secondary" disabled={busy} onPress={() => run(() => shareFoodLogCsv(db), 'Export failed')} />
        <Gap />
        <Button title="Restore from backup" variant="secondary" disabled={busy} onPress={onRestore} />
        <View style={{ height: 20 }} />
        <Button title="Delete all data" variant="danger" disabled={busy} onPress={onDeleteAll} />
      </Section>
    </ScrollView>
  );
}
