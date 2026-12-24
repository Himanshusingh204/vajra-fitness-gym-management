import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookClass, cancelClassBooking, getClasses, getMyClassBookings } from '@/api/more';
import { Button } from '@/components/Button';
import { Card, StatusPill } from '@/components/Card';
import { ItemPhoto } from '@/components/ItemPhoto';
import { QueryList } from '@/components/QueryList';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useMemberProfile } from '@/hooks/useMemberData';
import { space } from '@/theme';

export default function Classes() {
  const queryClient = useQueryClient();
  const profile = useMemberProfile();
  const gymId = profile.data?.gymId;
  const classes = useQuery({ queryKey: ['member', 'classes', gymId], queryFn: () => getClasses(gymId!), enabled: !!gymId });
  const bookings = useQuery({ queryKey: ['member', 'class-bookings'], queryFn: getMyClassBookings });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['member', 'class-bookings'] });
  const book = useMutation({ mutationFn: bookClass, onSuccess: refresh });
  const cancel = useMutation({ mutationFn: cancelClassBooking, onSuccess: refresh });
  const busy = book.isPending || cancel.isPending;

  return (
    <QueryList
      cards
      edges={['bottom']}
      query={gymId ? classes : profile}
      items={classes.data?.filter((c) => c.isActive)}
      keyExtractor={(c) => c.id}
      header={<FormError error={book.error ?? cancel.error ?? bookings.error} />}
      renderItem={(c) => {
        const mine = bookings.data?.find((b) => b.classId === c.id);
        return (
          <Card>
            <View style={styles.between}>
              <ItemPhoto src={c.imageUrl} name={c.name} kind="class" />
              <Text variant="heading" style={styles.name}>
                {c.name}
              </Text>
              {mine ? <StatusPill status={mine.status === 'BOOKED' ? 'Booked' : 'On the waiting list'} tone={mine.status === 'BOOKED' ? 'success' : 'warning'} /> : null}
            </View>
            <Text muted>{[c.dayOfWeek, c.startTime, `${c.duration} min`].filter(Boolean).join(', ')}</Text>
            {c.trainer || c.location ? (
              <Text variant="small" muted>
                {[c.trainer && `With ${c.trainer.user.username}`, c.location].filter(Boolean).join(', ')}
              </Text>
            ) : null}
            {c.description ? <Text muted>{c.description}</Text> : null}
            {mine ? (
              <Button
                label="Cancel booking"
                variant="danger"
                onPress={() => cancel.mutate(mine.id)}
                loading={cancel.isPending && cancel.variables === mine.id}
                disabled={busy}
              />
            ) : (
              <Button
                label="Book a place"
                icon="calendar-outline"
                onPress={() => book.mutate(c.id)}
                loading={book.isPending && book.variables === c.id}
                disabled={busy || !bookings.data}
              />
            )}
          </Card>
        );
      }}
      empty={{ title: 'No classes yet', body: 'Group classes your gym adds appear here.' }}
    />
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  name: { flex: 1 },
});
