import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { updateBooking } from '@/api/gym';
import { createBooking, getMyBookings, getSlots, getTrainers } from '@/api/more';
import { Button } from '@/components/Button';
import { Card, ListRow, StatusPill } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { EmptyState, ErrorState, FormError, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { useMemberProfile } from '@/hooks/useMemberData';
import { formatDate, localDateKey } from '@/lib/format';
import { useTheme } from '@/providers/ThemeProvider';
import { minTouch, radius, space } from '@/theme';

const nextDays = () =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return { value: localDateKey(d), label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }) };
  });

function Choice({ label, selected, disabled, onPress }: { label: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={disabled ? `${label}, taken` : label}
      accessibilityState={{ selected, disabled }}
      style={[
        styles.choice,
        { backgroundColor: selected ? colors.accent : colors.surface, borderColor: selected ? colors.accent : colors.border, opacity: disabled ? 0.4 : 1 },
      ]}
    >
      <Text variant="label" color={selected ? colors.onAccent : colors.text}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function BookTrainer() {
  const queryClient = useQueryClient();
  const gymId = useMemberProfile().data?.gymId;
  const [trainerId, setTrainerId] = useState('');
  const [date, setDate] = useState(localDateKey());
  const [time, setTime] = useState('');

  const trainers = useQuery({ queryKey: ['member', 'trainers', gymId], queryFn: () => getTrainers(gymId!), enabled: !!gymId });
  const slots = useQuery({ queryKey: ['slots', trainerId, date], queryFn: () => getSlots(trainerId, date), enabled: !!trainerId });
  const bookings = useQuery({ queryKey: ['member', 'bookings'], queryFn: getMyBookings });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['member', 'bookings'] });
    queryClient.invalidateQueries({ queryKey: ['slots'] });
  };
  const book = useMutation({
    mutationFn: () => createBooking({ trainerId, date, time }),
    onSuccess: () => setTime(''),
    onSettled: refresh,
  });
  const cancel = useMutation({ mutationFn: (id: string) => updateBooking(id, 'CANCELLED'), onSettled: refresh });
  const upcoming = (bookings.data ?? []).filter((b) => b.date >= localDateKey() && b.status !== 'CANCELLED');

  return (
    <Screen edges={['bottom']} refreshing={bookings.isRefetching} onRefresh={() => { trainers.refetch(); refresh(); }}>
      {upcoming.length > 0 && (
        <View style={styles.section}>
          <Text variant="heading">Your sessions</Text>
          <FormError error={cancel.error} />
          {upcoming.map((b) => (
            <Card key={b.id}>
              <Text variant="label">{b.trainer.username}</Text>
              <Text muted>{formatDate(b.date)} at {b.time}</Text>
              <StatusPill status={b.status} />
              {b.status !== 'COMPLETED' && (
                <Button compact variant="danger" label="Cancel session" onPress={() => cancel.mutate(b.id)} loading={cancel.isPending && cancel.variables === b.id} />
              )}
            </Card>
          ))}
        </View>
      )}

      <Text variant="heading">Choose a trainer</Text>
      {trainers.isError ? (
        <ErrorState error={trainers.error} onRetry={() => trainers.refetch()} />
      ) : trainers.isPending ? (
        <Loading />
      ) : trainers.data.length === 0 ? (
        <EmptyState title="No trainers yet" body="Your gym has not added any trainers." />
      ) : (
        trainers.data.map((t) => (
          <ListRow
            key={t.id}
            avatar={t.user.username}
            title={t.user.username}
            subtitle={t.specialization ?? 'Personal trainer'}
            right={trainerId === t.user.id ? <StatusPill status="Selected" tone="accent" /> : undefined}
            onPress={() => { setTrainerId(t.user.id); setTime(''); }}
          />
        ))
      )}

      {trainerId ? (
        <>
          <Text variant="heading">Pick a day and time</Text>
          <View style={styles.wrap}>
            {nextDays().map((d) => (
              <Choice key={d.value} label={d.label} selected={date === d.value} onPress={() => { setDate(d.value); setTime(''); }} />
            ))}
          </View>
          {slots.isPending ? (
            <Loading />
          ) : slots.isError ? (
            <ErrorState error={slots.error} onRetry={() => slots.refetch()} />
          ) : slots.data.some((s) => s.available) ? (
            <View style={styles.wrap}>
              {slots.data.map((s) => (
                <Choice key={s.time} label={s.time} selected={time === s.time} disabled={!s.available} onPress={() => setTime(s.time)} />
              ))}
            </View>
          ) : (
            <Text muted>No free times on this day. Try another one.</Text>
          )}
          <FormError error={book.error} />
          {book.isSuccess && !time ? <Text accessibilityLiveRegion="polite">Request sent. Your trainer will confirm it.</Text> : null}
          <Button label="Book session" onPress={() => book.mutate()} disabled={!time} loading={book.isPending} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  choice: { minHeight: minTouch, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.control, borderWidth: 1 },
});
