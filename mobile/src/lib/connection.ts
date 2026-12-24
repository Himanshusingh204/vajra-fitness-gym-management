import { useSyncExternalStore } from 'react';

type State = { offline: boolean; lastOnline: number | null };
let state: State = { offline: false, lastOnline: null };
const listeners = new Set<() => void>();

/** Every request reports whether it reached the server. */
export const reportReach = (reached: boolean, copyAt?: number) => {
  const lastOnline = reached ? Date.now() : Math.max(state.lastOnline ?? 0, copyAt ?? 0) || null;
  const changed = state.offline === reached || (!reached && lastOnline !== state.lastOnline);
  state = { offline: !reached, lastOnline };
  if (changed) listeners.forEach((l) => l());
};

export const isOffline = () => state.offline;

export const useConnection = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => state,
  );
