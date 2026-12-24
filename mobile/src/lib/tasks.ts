import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../providers/AuthProvider';
import { storage } from './storage';
import type { Task } from './taskList';
import { parseTasks } from './taskList';

// A person's own to-do list. It stays on this computer and is never sent to the gym or the website.
export function useTasks() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const id = user?.id;
  const queryKey = ['tasks', id];
  const { data: tasks = [] } = useQuery({
    queryKey,
    queryFn: async () => parseTasks(await storage.get(`tasks.${id}`)),
    enabled: !!id,
    staleTime: Infinity,
  });
  const update = (change: (tasks: Task[]) => Task[]) => {
    const next = change(queryClient.getQueryData<Task[]>(queryKey) ?? tasks);
    queryClient.setQueryData(queryKey, next);
    return storage.set(`tasks.${id}`, JSON.stringify(next));
  };
  return { tasks, update };
}
