import { Platform } from 'react-native';

// What desktop/preload.js offers when these screens run inside the Windows app.
type DesktopBridge = {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string | null) => Promise<void>;
  notify: (note: { title: string; body: string; path?: string }) => void;
  saveFile: (name: string, bytes: ArrayBuffer) => Promise<boolean>;
  onOpen: (listener: (target: string) => void) => () => void;
};

export const desktop: DesktopBridge | undefined =
  Platform.OS === 'web' ? (globalThis as { kavachDesktop?: DesktopBridge }).kavachDesktop : undefined;
