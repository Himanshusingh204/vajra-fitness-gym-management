import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { desktop } from './desktop';

export type Disk = { read: (name: string) => Promise<string | null>; write: (name: string, value: string | null) => Promise<void> };

const memory = new Map<string, string>();

// For values too big for the phone's keychain. The Windows app encrypts them; on a phone they
// sit in the app's private folder. Saved screens go in the cache folder, which phones don't back up.
const phoneFile = (name: string) => new File(name.startsWith('outbox.') ? Paths.document : Paths.cache, `${name}.json`);

export const disk: Disk = {
  read: async (name) => {
    if (desktop) return desktop.get(name);
    if (Platform.OS === 'web') return memory.get(name) ?? null;
    const file = phoneFile(name);
    return file.exists ? file.text() : null;
  },
  write: async (name, value) => {
    if (desktop) return desktop.set(name, value);
    if (Platform.OS === 'web') {
      if (value === null) memory.delete(name);
      else memory.set(name, value);
      return;
    }
    const file = phoneFile(name);
    if (value === null) {
      if (file.exists) file.delete();
      return;
    }
    file.create({ overwrite: true });
    file.write(value);
  },
};
