import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import type { Profile } from '../../domain/types';

interface ProfileRow {
  id: string;
  name: string;
  sex: Profile['sex'];
  age: number;
  height_cm: number;
  weight_kg: number;
  target_weight_kg: number | null;
  activity_level: Profile['activityLevel'];
  goal: Profile['goal'];
  diet_type: Profile['dietType'];
  high_protein: number;
  allergies: string;
  water_goal_ml: number;
}

const fromRow = (r: ProfileRow): Profile => ({
  id: r.id,
  name: r.name,
  sex: r.sex,
  age: r.age,
  heightCm: r.height_cm,
  weightKg: r.weight_kg,
  targetWeightKg: r.target_weight_kg,
  activityLevel: r.activity_level,
  goal: r.goal,
  dietType: r.diet_type,
  highProtein: r.high_protein === 1,
  allergies: r.allergies,
  waterGoalMl: r.water_goal_ml,
});

/** There is exactly one local profile; its id doubles as the local user_id for all rows. */
export async function getProfile(db: SQLiteDatabase): Promise<Profile | null> {
  const row = await db.getFirstAsync<ProfileRow>('SELECT * FROM profile LIMIT 1');
  return row ? fromRow(row) : null;
}

export async function saveProfile(db: SQLiteDatabase, p: Omit<Profile, 'id'> & { id?: string }): Promise<Profile> {
  const existing = await getProfile(db);
  const id = existing?.id ?? p.id ?? randomUUID();
  await db.runAsync(
    `INSERT INTO profile (id, name, sex, age, height_cm, weight_kg, target_weight_kg, activity_level, goal,
                          diet_type, high_protein, allergies, water_goal_ml, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, sex = excluded.sex, age = excluded.age, height_cm = excluded.height_cm,
       weight_kg = excluded.weight_kg, target_weight_kg = excluded.target_weight_kg,
       activity_level = excluded.activity_level, goal = excluded.goal, diet_type = excluded.diet_type,
       high_protein = excluded.high_protein, allergies = excluded.allergies,
       water_goal_ml = excluded.water_goal_ml, updated_at = excluded.updated_at`,
    id, p.name, p.sex, p.age, p.heightCm, p.weightKg, p.targetWeightKg, p.activityLevel, p.goal,
    p.dietType, p.highProtein ? 1 : 0, p.allergies, p.waterGoalMl, new Date().toISOString(),
  );
  return { ...p, id };
}

/** Keep the profile's current weight in sync with the latest weigh-in. */
export async function setProfileWeight(db: SQLiteDatabase, weightKg: number): Promise<void> {
  await db.runAsync('UPDATE profile SET weight_kg = ?, updated_at = ?', weightKg, new Date().toISOString());
}
