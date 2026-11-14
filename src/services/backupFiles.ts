import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { exportAll, exportFoodLogCsv, importAll, parseBackup } from '../data/repos/backupRepo';
import { toDateKey } from '../domain/dates';

async function shareText(fileName: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
}

/** Save/share a full JSON backup (e.g. to Google Drive, email, Files). */
export async function shareJsonBackup(db: SQLiteDatabase) {
  const backup = await exportAll(db);
  await shareText(`diettracker-backup-${toDateKey()}.json`, JSON.stringify(backup), 'application/json');
}

export async function shareFoodLogCsv(db: SQLiteDatabase) {
  await shareText(`diettracker-food-log-${toDateKey()}.csv`, await exportFoodLogCsv(db), 'text/csv');
}

/** Ask the user for a backup file and restore it. Returns false if they cancelled. */
export async function pickAndRestoreBackup(db: SQLiteDatabase): Promise<boolean> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  if (picked.canceled) return false;
  const backup = parseBackup(await picked.result.text());
  await importAll(db, backup);
  return true;
}
