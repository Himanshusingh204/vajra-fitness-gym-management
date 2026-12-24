export type Task = { id: string; text: string; done: boolean; remindAt?: string; reminded?: boolean };

export function parseTasks(saved: string | null): Task[] {
  try {
    const list: unknown = JSON.parse(saved ?? '[]');
    return Array.isArray(list) ? list.filter((t): t is Task => typeof t?.id === 'string' && typeof t?.text === 'string') : [];
  } catch {
    return [];
  }
}

export const dueTasks = (tasks: Task[], now = new Date()): Task[] =>
  tasks.filter((t) => !t.done && !t.reminded && !!t.remindAt && new Date(t.remindAt) <= now);

// Open tasks first, soonest reminder on top; finished ones at the end.
export const sortTasks = (tasks: Task[]): Task[] =>
  [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.remindAt ?? '9').localeCompare(b.remindAt ?? '9'));

export type RemindIn = 'none' | 'hour' | 'evening' | 'tomorrow';

export function reminderTime(when: RemindIn, now = new Date()): string | undefined {
  if (when === 'none') return undefined;
  const at = new Date(now);
  if (when === 'hour') at.setHours(at.getHours() + 1);
  else {
    // After six in the evening, "6 pm" means tomorrow's.
    if (when === 'tomorrow' || now.getHours() >= 18) at.setDate(at.getDate() + 1);
    at.setHours(when === 'evening' ? 18 : 9, 0, 0, 0);
  }
  return at.toISOString();
}
