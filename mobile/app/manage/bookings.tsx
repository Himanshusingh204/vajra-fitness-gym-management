import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { updateBooking } from '@/api/gym';
import { getGymBookings } from '@/api/more';
import type { BookingStatus } from '@/api/types';
import { Button } from '@/components/Button';
import { Card, StatusPill } from '@/components/Card';
import { Chips, countBy } from '@/components/Chips';
import { Field } from '@/components/Field';
import { QueryList } from '@/components/QueryList';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatDate, statusLabel } from '@/lib/format';
import { space } from '@/theme';

export default function Bookings() {
  const gymId = useWorkGym()!;
  const queryClient = useQueryClient();
  const bookings = useQuery({ queryKey: ['gym', gymId, 'bookings'], queryFn: () => getGymBookings(gymId), enabled: !!gymId });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>();
  const change = useMutation({
    mutationFn: ({ id, to }: { id: string; to: BookingStatus }) => updateBooking(id, to),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'bookings'] }),
  });
  const q = search.trim().toLowerCase();
  const counts = countBy(bookings.data, (b) => b.status);
  const items = bookings.data?.filter((b) => (!status || b.status === status) && `${b.user.username} ${b.trainer.username}`.toLowerCase().includes(q)).sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

  const action = (id: string, to: BookingStatus, label: string, variant?: 'danger') => (
    <Button compact label={label} variant={variant} onPress={() => change.mutate({ id, to })} loading={change.isPending && change.variables.id === id && change.variables.to === to} />
  );

  return (
    <QueryList
      edges={['bottom']}
      query={bookings}
      items={items}
      keyExtractor={(b) => b.id}
      header={
        <>
          <Field label="Search" placeholder="Member or trainer" value={search} onChangeText={setSearch} autoCorrect={false} />
          <Chips label="Status" options={[...counts.keys()]} value={status} onChange={setStatus} all={`All ${bookings.data?.length ?? 0}`} text={(s) => `${statusLabel(s)} ${counts.get(s)}`} />
          <FormError error={change.error} />
        </>
      }
      renderItem={(b) => (
        <Card>
          <Text variant="label">{b.user.username} with {b.trainer.username}</Text>
          <Text muted>{formatDate(b.date)} at {b.time}</Text>
          <StatusPill status={b.status} />
          {b.status === 'PENDING' || b.status === 'CONFIRMED' ? (
            <View style={styles.row}>
              {b.status === 'PENDING' ? action(b.id, 'CONFIRMED', 'Confirm') : action(b.id, 'COMPLETED', 'Mark done')}
              {action(b.id, 'CANCELLED', 'Cancel booking', 'danger')}
            </View>
          ) : null}
        </Card>
      )}
      empty={{ title: 'No bookings here', body: 'Sessions members book with your trainers appear here.' }}
    />
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
