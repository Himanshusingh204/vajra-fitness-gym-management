import { ApiError, friendlyMessage, isUnreachable } from '../api/errors';
import type { Disk } from './disk';

export type OutboxItem = {
  id: string;
  kind: 'checkIn' | 'expense' | 'tracker';
  method?: 'post' | 'put';
  label: string;
  path: string;
  body: Record<string, unknown>;
  at: string;
  // Why the server refused it. Those wait for the person to decide.
  error?: string;
};

/** Changes made without internet, per person, sent in order once the server can be reached. */
export function createOutbox(disk: Disk) {
  let owner: string | null = null;
  let items: readonly OutboxItem[] = [];
  let sending: Promise<number> | null = null;
  const listeners = new Set<() => void>();

  const update = (next: readonly OutboxItem[]) => {
    items = next;
    listeners.forEach((l) => l());
    return owner ? disk.write(`outbox.${owner}`, next.length ? JSON.stringify(next) : null) : Promise.resolve();
  };

  const sendAll = async (send: (item: OutboxItem) => Promise<unknown>) => {
    const from = owner;
    let sent = 0;
    for (const item of items.filter((i) => !i.error)) {
      let error: string | undefined;
      try {
        await send(item);
      } catch (err) {
        const refused = err instanceof ApiError && !isUnreachable(err) && err.status >= 400 && err.status < 500 && ![401, 408, 429].includes(err.status);
        if (!refused) break;
        // Already checked in that day, which is what we wanted.
        if (!(item.kind === 'checkIn' && err.status === 409)) error = friendlyMessage(err);
      }
      if (owner !== from) break;
      if (!error) sent += 1;
      await update(error ? items.map((i) => (i.id === item.id ? { ...i, error } : i)) : items.filter((i) => i.id !== item.id));
    }
    return sent;
  };

  return {
    items: () => items,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    open: async (userId: string) => {
      if (owner === userId) return;
      owner = userId;
      items = [];
      let saved: OutboxItem[] = [];
      try {
        saved = JSON.parse((await disk.read(`outbox.${userId}`)) ?? '[]') as OutboxItem[];
      } catch {
        // Unreadable file: nothing to send.
      }
      if (owner !== userId) return;
      items = [...saved, ...items];
      listeners.forEach((l) => l());
    },
    // Signing out leaves the file, so it is sent when the same person signs in again.
    close: () => {
      owner = null;
      items = [];
      listeners.forEach((l) => l());
    },
    add: (item: OutboxItem) => update([...items, item]),
    remove: (id: string) => update(items.filter((i) => i.id !== id)),
    retry: (id: string) => update(items.map((i) => (i.id === id ? { ...i, error: undefined } : i))),
    /** Resolves to how many went through. */
    flush: (send: (item: OutboxItem) => Promise<unknown>) => {
      sending ??= sendAll(send).finally(() => {
        sending = null;
      });
      return sending;
    },
  };
}
