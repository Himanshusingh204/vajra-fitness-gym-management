import { useEffect, useRef } from 'react';
import type { Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getNotifications } from '../api/more';
import type { Me } from '../api/types';
import { desktop } from '../lib/desktop';
import { quickPath } from '../lib/sidebar';
import { dueTasks } from '../lib/taskList';
import { useTasks } from '../lib/tasks';
import { useOpenSection } from './Sidebar';

// Turns new gym notifications and due tasks into Windows ones, also while the window is hidden.
export function DesktopAlerts({ user }: { user: Me }) {
  const open = useOpenSection();
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
  });

  // What was already there when the app started is not news.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!data) return;
    const known = seen.current;
    seen.current = new Set([...(known ?? []), ...data.notifications.map((n) => n.id)]);
    if (!known) return;
    const fresh = data.notifications.filter((n) => !n.isRead && !known.has(n.id));
    if (fresh.length > 3) desktop?.notify({ title: 'Kavach Fitness', body: `${fresh.length} new notifications`, path: '/notifications' });
    else fresh.forEach((n) => desktop?.notify({ title: n.title, body: n.message, path: '/notifications' }));
  }, [data]);

  const { tasks, update } = useTasks();
  useEffect(() => {
    const check = () => {
      const due = dueTasks(tasks);
      if (!due.length) return;
      due.forEach((t) => desktop?.notify({ title: 'Reminder', body: t.text, path: '/tasks' }));
      const ids = new Set(due.map((t) => t.id));
      update((list) => list.map((t) => (ids.has(t.id) ? { ...t, reminded: true } : t)));
    };
    check();
    const timer = setInterval(check, 15_000);
    return () => clearInterval(timer);
  });

  useEffect(() => desktop?.onOpen((target) => open((target === 'quick' ? quickPath(user.role) : target) as Href)), [open, user.role]);
  return null;
}
