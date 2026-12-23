import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createReminder, getReminders, type ReminderAudience } from '@/api/more';
import { Button } from '@/components/Button';
import { Card, ListRow, StatusPill } from '@/components/Card';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { ErrorState, FormError, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatDate, formatTime } from '@/lib/format';
import { useTheme } from '@/providers/ThemeProvider';
import { space } from '@/theme';

export default function Reminders() {
  const gymId = useWorkGym()!;
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [audience, setAudience] = useState<ReminderAudience>('ALL');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const reminders = useQuery({ queryKey: ['gym', gymId, 'reminders'], queryFn: () => getReminders(gymId), enabled: !!gymId });
  const send = useMutation({
    mutationFn: () => createReminder(gymId, { title: title.trim(), message: message.trim(), audience, sendEmail }),
    onSuccess: () => {
      setTitle('');
      setMessage('');
      queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'reminders'] });
    },
  });
  const reach = reminders.data?.audiences[audience] ?? 0;

  return (
    <Screen edges={['bottom']} refreshing={reminders.isRefetching} onRefresh={() => reminders.refetch()}>
      <Card>
        <Text variant="heading">Send a reminder</Text>
        <FormError error={send.error} />
        <Segmented
          label="Who gets it"
          value={audience}
          onChange={setAudience}
          options={[
            { value: 'ALL', label: 'Everyone' },
            { value: 'EXPIRING', label: 'Ending' },
            { value: 'FEES_DUE', label: 'Fees due' },
          ]}
        />
        <Field label="Title" value={title} onChangeText={setTitle} maxLength={100} placeholder="Gym closed tomorrow" />
        <Field label="Message" value={message} onChangeText={setMessage} maxLength={1000} multiline style={styles.message} />
        <View style={styles.between}>
          <Text variant="label">Send by email too</Text>
          <Switch value={sendEmail} onValueChange={setSendEmail} trackColor={{ true: colors.accent, false: colors.border }} accessibilityLabel="Send by email too" />
        </View>
        {send.isSuccess ? <Text color={colors.success} accessibilityLiveRegion="polite">Sent to {send.data.recipientCount} members.</Text> : null}
        <Button
          label={`Send to ${reach} ${reach === 1 ? 'member' : 'members'}`}
          icon="send-outline"
          onPress={() => send.mutate()}
          disabled={!reach || title.trim().length < 2 || message.trim().length < 2}
          loading={send.isPending}
        />
        <Text variant="small" muted>Schedule for later or pick single members on the website.</Text>
      </Card>

      <Text variant="heading">History</Text>
      {reminders.isPending ? (
        <Loading />
      ) : reminders.isError ? (
        <ErrorState error={reminders.error} onRetry={() => reminders.refetch()} />
      ) : reminders.data.reminders.length === 0 ? (
        <Text muted>Nothing sent yet.</Text>
      ) : (
        reminders.data.reminders.map((r) => {
          const at = r.sentAt ?? r.sendAt;
          return (
            <ListRow
              key={r.id}
              title={r.title}
              subtitle={`${formatDate(at)}, ${formatTime(at)}${r.status === 'SENT' ? `, ${r.recipientCount} members` : ''}`}
              right={<StatusPill status={r.status} tone={r.status === 'SENT' ? 'success' : r.status === 'SCHEDULED' ? 'warning' : 'neutral'} />}
            />
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  message: { minHeight: 96, textAlignVertical: 'top' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: space.md },
});
