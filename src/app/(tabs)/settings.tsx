import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, ScrollView, Share } from 'react-native';
import { deleteAllData, exportAll } from '../../data/repos/backupRepo';
import { saveProfile } from '../../data/repos/profileRepo';
import { ACTIVITY_LABELS, GOAL_LABELS } from '../../domain/energy';
import { useRequiredProfile } from '../../state/ProfileContext';
import { Body, Button, Card, Field, Title } from '../../ui/components';

export default function Settings() {
  const db = useSQLiteContext();
  const { profile, targets, refresh } = useRequiredProfile();
  const [water, setWater] = useState(String(profile.waterGoalMl));

  async function onExport() {
    const json = JSON.stringify(await exportAll(db), null, 2);
    await Share.share({ title: 'DietTracker backup', message: json });
  }

  function onDeleteAll() {
    Alert.alert('Delete all data?', 'This permanently erases your profile and every log on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete everything',
        style: 'destructive',
        onPress: async () => {
          await deleteAllData(db);
          await refresh(); // tabs layout redirects to onboarding once the profile is gone
        },
      },
    ]);
  }

  async function onSaveWater() {
    const ml = parseInt(water, 10);
    if (!(ml >= 500 && ml <= 6000)) return Alert.alert('Enter a goal between 500 and 6000 ml');
    await saveProfile(db, { ...profile, waterGoalMl: ml });
    await refresh();
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      <Card>
        <Title>{profile.name || 'Your profile'}</Title>
        <Body muted>
          {profile.age} y · {profile.heightCm} cm · {profile.weightKg} kg
          {profile.targetWeightKg ? ` → ${profile.targetWeightKg} kg` : ''}
        </Body>
        <Body muted>{GOAL_LABELS[profile.goal]} · {ACTIVITY_LABELS[profile.activityLevel]}</Body>
        <Body muted style={{ marginBottom: 12 }}>
          Targets: {targets.kcal} kcal · P {targets.protein} g · C {targets.carbs} g · F {targets.fat} g
        </Body>
        <Button title="Edit profile & goals" variant="secondary" onPress={() => router.push('/onboarding')} />
      </Card>

      <Card>
        <Title>Hydration</Title>
        <Field label="Daily water goal (ml)" value={water} onChangeText={setWater} keyboardType="number-pad" />
        <Button title="Save" variant="secondary" onPress={onSaveWater} />
      </Card>

      <Card>
        <Title>Cloud sync</Title>
        <Body muted style={{ marginBottom: 12 }}>
          Your data lives only on this phone — no account needed. Optional cloud backup & sync (Supabase) is coming
          in a later update; until then use Export to keep a backup.
        </Body>
        <Button title="Connect to cloud (coming soon)" variant="secondary" disabled onPress={() => {}} />
      </Card>

      <Card>
        <Title>Your data</Title>
        <Button title="Export backup (JSON)" variant="secondary" onPress={onExport} />
        <Body muted style={{ marginVertical: 8 }}> </Body>
        <Button title="Delete all data" variant="danger" onPress={onDeleteAll} />
      </Card>
    </ScrollView>
  );
}
