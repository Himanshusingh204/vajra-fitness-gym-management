import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { desktop } from './desktop';

const memory = new Map<string, string>();

// The keychain or keystore on a phone, an encrypted file in the Windows app.
// A plain browser has neither, so there it lasts until the page reloads.
export const storage = {
  get: async (key: string): Promise<string | null> => {
    if (desktop) return desktop.get(key);
    if (Platform.OS === 'web') return memory.get(key) ?? null;
    return SecureStore.getItemAsync(key);
  },
  set: async (key: string, value: string | null): Promise<void> => {
    if (desktop) return desktop.set(key, value);
    if (Platform.OS === 'web') {
      if (value === null) memory.delete(key);
      else memory.set(key, value);
      return;
    }
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  },
};
