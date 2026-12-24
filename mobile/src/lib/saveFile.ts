import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { api } from '../api/session';
import { desktop } from './desktop';

const MIME = { pdf: 'application/pdf', csv: 'text/csv' };

// Downloads a PDF or CSV that needs the bearer token. The Windows app asks where
// to save it and opens it; a phone shows the share sheet.
// Returns false where neither is possible (a plain browser).
export async function saveFile(path: string, name: string, type: keyof typeof MIME): Promise<boolean> {
  const phone = Platform.OS !== 'web' && (await Sharing.isAvailableAsync());
  if (!desktop && !phone) return false;
  const bytes = await api.getBytes(path);
  if (desktop) {
    await desktop.saveFile(`${name}.${type}`, bytes);
    return true;
  }
  const file = new File(Paths.cache, `${name}.${type}`);
  file.create({ overwrite: true });
  file.write(new Uint8Array(bytes));
  await Sharing.shareAsync(file.uri, { mimeType: MIME[type], dialogTitle: name });
  return true;
}
