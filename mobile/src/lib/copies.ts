import type { Disk } from './disk';

const NAME = 'vf.copies';
const MAX_LENGTH = 3_000_000;
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

type Copy = { at: number; data: unknown };

/** The last answer to each request, kept on this device so screens still open without internet. */
export function createCopies(disk: Disk, saveAfter = 1500) {
  let copies = new Map<string, Copy>();
  // Goes up on sign-out, so an answer still on its way can't be saved for the next person.
  let session = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const save = () => {
    const kept: [string, Copy][] = [];
    let length = 0;
    for (const entry of [...copies].reverse()) {
      length += JSON.stringify(entry).length;
      if (length > MAX_LENGTH) break;
      kept.unshift(entry);
    }
    copies = new Map(kept);
    return disk.write(NAME, JSON.stringify(kept)).catch(() => {});
  };

  return {
    session: () => session,
    load: async () => {
      try {
        const saved = JSON.parse((await disk.read(NAME)) ?? '[]') as [string, Copy][];
        copies = new Map([...saved.filter(([, c]) => c.at > Date.now() - KEEP_MS), ...copies]);
      } catch {
        // Unreadable: start again from the server.
      }
    },
    get: (key: string) => copies.get(key),
    put: (key: string, data: unknown, from: number) => {
      if (from !== session) return;
      copies.delete(key);
      copies.set(key, { at: Date.now(), data });
      timer ??= setTimeout(() => {
        timer = undefined;
        void save();
      }, saveAfter);
    },
    clear: () => {
      session += 1;
      copies = new Map();
      clearTimeout(timer);
      timer = undefined;
      return disk.write(NAME, null).catch(() => {});
    },
  };
}

export type Copies = ReturnType<typeof createCopies>;
