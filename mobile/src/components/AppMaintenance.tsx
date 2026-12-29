import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/session';
import { Button } from './Button';
import { Screen } from './Screen';
import { EmptyState } from './States';

// The admin's switch for the apps (Maintenance on the website). Without internet the last answer is not used.
const getNotice = async () => {
  const entries = await api.request<{ key: string; value: string }[]>('GET', '/public/site-content', { copy: false });
  return { message: entries.find((e) => e.key === 'maintenance_app')?.value ?? null };
};

export function AppMaintenance({ children }: { children: ReactNode }) {
  const notice = useQuery({ queryKey: ['app-maintenance'], queryFn: getNotice, refetchInterval: 5 * 60_000, retry: false });
  const message = notice.isError ? null : (notice.data?.message ?? null);
  if (message === null) return children;
  return (
    <Screen>
      <EmptyState icon="construct-outline" title="We'll be back soon" body={message || 'We are working on the app. Please try again in a little while.'} />
      <Button label="Try again" onPress={() => notice.refetch()} loading={notice.isRefetching} />
    </Screen>
  );
}
