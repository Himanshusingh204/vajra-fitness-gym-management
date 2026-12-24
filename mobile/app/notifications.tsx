import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getNotifications, markAllRead, markRead } from '@/api/more';
import { Button } from '@/components/Button';
import { ListRow, StatusPill } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { QueryList } from '@/components/QueryList';
import { formatDate, formatTime } from '@/lib/format';

export default function Notifications() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ['notifications'], queryFn: getNotifications });
  const [filter, setFilter] = useState<string>();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });
  const read = useMutation({ mutationFn: markRead, onSuccess: refresh });
  const readAll = useMutation({ mutationFn: markAllRead, onSuccess: refresh });

  return (
    <QueryList
      edges={['bottom']}
      query={list}
      items={list.data?.notifications.filter((n) => !filter || !n.isRead)}
      keyExtractor={(n) => n.id}
      header={
        list.data?.notifications.length ? (
          <>
            <Chips label="Show" options={['Unread']} value={filter} onChange={setFilter} all="All" text={(o) => `${o} ${list.data.unreadCount}`} />
            {list.data.unreadCount ? <Button compact variant="secondary" label="Mark all as read" onPress={() => readAll.mutate()} loading={readAll.isPending} /> : null}
          </>
        ) : null
      }
      renderItem={(n) => (
        <ListRow
          icon="notifications-outline"
          title={n.title}
          subtitle={`${n.message}\n${formatDate(n.createdAt)}, ${formatTime(n.createdAt)}`}
          subtitleLines={8}
          right={n.isRead ? undefined : <StatusPill status="New" tone="accent" />}
          onPress={n.isRead ? undefined : () => read.mutate(n.id)}
          accessibilityHint="Marks it as read"
        />
      )}
      empty={{ title: filter ? 'Nothing unread' : 'No notifications', body: 'Reminders and updates from your gym appear here.' }}
    />
  );
}
