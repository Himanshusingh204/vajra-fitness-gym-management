import { useSyncExternalStore } from 'react';
import { api } from '../api/session';
import { isUnreachable } from '../api/errors';
import { disk } from './disk';
import { createOutbox, type OutboxItem } from './outbox';

export const outbox = createOutbox(disk);
export const useOutbox = () => useSyncExternalStore(outbox.subscribe, outbox.items);

export const newId = () =>
  'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

const sendItem = ({ method = 'post', path, body }: Pick<OutboxItem, 'method' | 'path' | 'body'>) => api[method](path, body);

export const flushOutbox = () => outbox.flush(sendItem);

/** Sends a change now, or keeps it for later when the server can't be reached. */
export async function sendOrKeep(item: Omit<OutboxItem, 'at'>, whenLate: (at: string) => Record<string, unknown>): Promise<'sent' | 'kept'> {
  try {
    await sendItem(item);
    return 'sent';
  } catch (err) {
    if (!isUnreachable(err)) throw err;
    const at = new Date().toISOString();
    await outbox.add({ ...item, body: { ...item.body, ...whenLate(at) }, at });
    return 'kept';
  }
}
