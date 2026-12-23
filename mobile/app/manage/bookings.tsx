import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { updateBooking } from '@/api/gym';
import { getGymBookings } from '@/api/more';
import { Button } from '@/components/Button';
import { Card, StatusPill } from '@/components/Card';
import { QueryList } from '@/components/QueryList';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatDate } from '@/lib/format';

export default function Bookings() {
  const gymId = useWorkGym()!;
  const queryClient = useQueryClient();
  const bookings = useQuery({ queryKey: ['gym', gymId, 'bookings'], queryFn: () => getGymBookings(gymId), enabled: !!gymId });
  const confirm = useMutation({
    mutationFn: (id: string) => updateBooking(id, 'CONFIRMED'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'bookings'] }),
  });
  const items = bookings.data && [...bookings.data].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

  return (
    <QueryList
      edges={['bottom']}
      query={bookings}
      items={items}
      keyExtractor={(b) => b.id}
      header={<FormError error={confirm.error} />}
      renderItem={(b) => (
        <Card>
          <Text variant="label">{b.user.username} with {b.trainer.username}</Text>
          <Text muted>{formatDate(b.date)} at {b.time}</Text>
          <StatusPill status={b.status} />
          {b.status === 'PENDING' && <Button compact label="Confirm" onPress={() => confirm.mutate(b.id)} loading={confirm.isPending && confirm.variables === b.id} />}
        </Card>
      )}
      empty={{ title: 'No bookings yet', body: 'Sessions members book with your trainers appear here.' }}
    />
  );
}
