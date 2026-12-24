import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

// The browser fires this once, often before the download page is open, so it is kept here.
let saved: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const set = (event: InstallPromptEvent | null) => {
  saved = event;
  listeners.forEach((notify) => notify());
};

export const listenForInstallPrompt = () => {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    set(e as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => set(null));
};

/** Returns a function that opens the browser's install dialog, or null when it isn't available. */
export const useInstallPrompt = () => {
  const event = useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => saved,
  );
  if (!event) return null;
  return async () => {
    await event.prompt();
    set(null);
  };
};
