import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { checkOutVisit, getGymAttendance, getGymMembers } from '../api/gym';
import { Button } from '../components/Button';
import { ListRow, StatusPill } from '../components/Card';
import { Field } from '../components/Field';
import { QueryList } from '../components/QueryList';
import { FormError } from '../components/States';
import { Text } from '../components/Text';
import { useWorkGym } from '../hooks/useWorkGym';
import { desktop } from '../lib/desktop';
import { localDateKey } from '../lib/format';
import { newId, sendOrKeep, useOutbox } from '../lib/offline';
import { useTheme } from '../providers/ThemeProvider';

export default function CheckInScreen() {
  const gymId = useWorkGym();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const today = localDateKey();
  const outbox = useOutbox();

  const members = useQuery({ queryKey: ['gym', gymId, 'members'], queryFn: () => getGymMembers(gymId!), enabled: !!gymId });
  const attendance = useQuery({
    queryKey: ['gym', gymId, 'attendance', today],
    queryFn: () => getGymAttendance(gymId!, today),
    enabled: !!gymId,
  });
  const nameOf = (memberId: string) => members.data?.find((m) => m.id === memberId)?.user.username ?? 'Member';
  const checkIn = useMutation({
    mutationFn: (memberId: string) =>
      sendOrKeep(
        { id: newId(), kind: 'checkIn', label: `Check-in: ${nameOf(memberId)}`, path: `/attendance/gym/${gymId}`, body: { memberId } },
        (checkIn) => ({ checkIn }),
      ),
    onSuccess: (result, memberId) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setNotice(`${nameOf(memberId)} checked in.${result === 'kept' ? " It will be sent when the internet is back." : ''}`);
      queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'attendance'] });
      queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'stats'] });
    },
  });

  const checkOut = useMutation({
    mutationFn: checkOutVisit,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'attendance'] }),
  });

  const visits = new Map((attendance.data?.records ?? []).map((r) => [r.memberId, r]));
  // Check-ins made without internet count too.
  const kept = new Set(
    outbox.filter((i) => i.kind === 'checkIn' && !i.error && localDateKey(new Date(i.at)) === today).map((i) => String(i.body.memberId)),
  );
  const inToday = new Set([...(attendance.data?.records ?? []).map((r) => r.memberId), ...kept]);
  const q = search.trim().toLowerCase();
  const items = members.data?.filter((m) => m.status === 'ACTIVE' && m.user.username.toLowerCase().includes(q));

  const checkInFirst = () => {
    const next = q && !checkIn.isPending ? items?.find((m) => !inToday.has(m.id)) : undefined;
    if (next) checkIn.mutate(next.id, { onSuccess: () => setSearch('') });
  };

  return (
    <QueryList
      title="Check-in"
      subtitle={`${inToday.size} checked in today`}
      query={members}
      items={items}
      keyExtractor={(m) => m.id}
      header={
        <>
          <Field label="Search members" placeholder="Name" value={search} onChangeText={setSearch} autoCorrect={false}
            // On the front desk computer: type a name, press Enter.
            autoFocus={!!desktop} submitBehavior="submit" onSubmitEditing={checkInFirst} />
          {notice ? (
            <Text color={colors.success} accessibilityLiveRegion="polite">
              {notice}
            </Text>
          ) : null}
          <FormError error={checkIn.error ?? checkOut.error} />
        </>
      }
      renderItem={(m) => (
        <ListRow
          avatar={m.user.username}
          title={m.user.username}
          subtitle={m.membershipPlan?.name}
          right={
            visits.get(m.id)?.checkOut ? (
              <StatusPill status="Left" tone="neutral" />
            ) : visits.has(m.id) ? (
              <Button
                compact
                variant="secondary"
                label="Check out"
                loading={checkOut.isPending && checkOut.variables === visits.get(m.id)?.id}
                onPress={() => checkOut.mutate(visits.get(m.id)!.id)}
              />
            ) : kept.has(m.id) ? (
              <StatusPill status="Waiting to send" tone="warning" />
            ) : (
              <Button
                compact
                label="Check in"
                loading={checkIn.isPending && checkIn.variables === m.id}
                onPress={() => checkIn.mutate(m.id)}
              />
            )
          }
        />
      )}
      empty={{ title: 'No active members found', body: 'Only active members can be checked in.' }}
    />
  );
}
