import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/** Progress photos live in the app's private document directory (never uploaded unless cloud sync is enabled later). */
function photoDir(): Directory {
  const dir = new Directory(Paths.document, 'progress-photos');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** Let the user take or pick a photo; returns a permanent local URI, or null if cancelled. */
export async function pickProgressPhoto(source: 'camera' | 'library'): Promise<string | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [3, 4] };
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission is needed to take a progress photo.');
  }
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (result.canceled || !result.assets?.[0]) return null;

  const picked = new File(result.assets[0].uri);
  const ext = picked.extension || '.jpg';
  const dest = new File(photoDir(), `${Date.now()}${ext}`);
  await picked.copy(dest);
  return dest.uri;
}

export function deletePhotoFile(uri: string): void {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

/** Remove every stored progress photo (used by "Delete all data"). */
export function deleteAllPhotoFiles(): void {
  try {
    const dir = new Directory(Paths.document, 'progress-photos');
    if (dir.exists) dir.delete();
  } catch {
    // ignore
  }
}
