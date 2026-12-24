import { describe, expect, it } from 'vitest';
import { dueTasks, parseTasks, reminderTime, sortTasks, type Task } from './taskList';

const now = new Date(2026, 11, 24, 10, 0);
const task = (id: string, extra: Partial<Task> = {}): Task => ({ id, text: id, done: false, ...extra });

describe('tasks', () => {
  it('reads saved tasks and ignores damaged data', () => {
    expect(parseTasks(null)).toEqual([]);
    expect(parseTasks('{oops')).toEqual([]);
    expect(parseTasks(JSON.stringify([task('a'), { id: 1 }, null]))).toEqual([task('a')]);
  });

  it('reminds once, and not for finished tasks', () => {
    const past = new Date(2026, 11, 24, 9).toISOString();
    const later = new Date(2026, 11, 24, 11).toISOString();
    const list = [task('due', { remindAt: past }), task('later', { remindAt: later }), task('done', { remindAt: past, done: true }), task('told', { remindAt: past, reminded: true }), task('plain')];
    expect(dueTasks(list, now).map((t) => t.id)).toEqual(['due']);
    expect(sortTasks(list).map((t) => t.id)).toEqual(['due', 'told', 'later', 'plain', 'done']);
  });

  it('works out reminder times', () => {
    expect(reminderTime('none', now)).toBeUndefined();
    expect(new Date(reminderTime('hour', now)!).getHours()).toBe(11);
    expect(new Date(reminderTime('evening', now)!)).toEqual(new Date(2026, 11, 24, 18));
    expect(new Date(reminderTime('evening', new Date(2026, 11, 24, 20))!)).toEqual(new Date(2026, 11, 25, 18));
    expect(new Date(reminderTime('tomorrow', new Date(2026, 11, 31, 10))!)).toEqual(new Date(2027, 0, 1, 9));
  });
});
