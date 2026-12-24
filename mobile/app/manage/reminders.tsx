import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createReminder, getReminders, type ReminderAudience } from '@/api/more';
import { Button } from '@/components/Button';
import { Card, ListRow, StatusPill } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { ErrorState, FormError, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatDate, formatTime } from '@/lib/format';
import { reminderTime, type RemindIn } from '@/lib/taskList';
import { useTheme } from '@/providers/ThemeProvider';
import { space } from '@/theme';

const TEMPLATES: Record<string, { audience: ReminderAudience; title: string; message: string }> = {
  'Fee due': { audience: 'FEES_DUE', title: 'Fee reminder', message: 'Your gym fee is due. You can pay from the Payments page or at the front desk.' },
  'Plan ending': { audience: 'EXPIRING', title: 'Your plan is ending soon', message: 'Renew before your end date to keep training without a break.' },
  'Gym closed': { audience: 'ALL', title: 'Gym closed tomorrow', message: 'The gym will stay closed tomorrow. Regular timings resume the day after.' },
};

export default function Reminders() {
  const gymId = useWorkGym()!;
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [audience, setAudience] = useState<ReminderAudience>('ALL');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [when, setWhen] = useState<RemindIn>('none');
  const reminders = useQuery({ queryKey: ['gym', gymId, 'reminders'], queryFn: () => getReminders(gymId), enabled: !!gymId });
  const send = useMutation({
    mutationFn: () => createReminder(gymId, { title: title.trim(), message: message.trim(), audience, sendEmail, sendAt: reminderTime(when) }),
    onSuccess: () => {
      setTitle('');
      setMessage('');
      setWhen('none');
      queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'reminders'] });
    },
  });
  const reach = reminders.data?.audiences[audience] ?? 0;

  return (
    <Screen edges={['bottom']} refreshing={reminders.isRefetching} onRefresh={() => reminders.refetch()}>
      <Card>
        <Text variant="heading">Send a reminder</Text>
        <FormError error={send.error} />
        <Chips
          label="Start from"
          options={Object.keys(TEMPLATES)}
          value={Object.keys(TEMPLATES).find((t) => TEMPLATES[t]!.title === title && TEMPLATES[t]!.message === message)}
          onChange={(t) => {
            const from = t ? TEMPLATES[t]! : { audience, title: '', message: '' };
            setAudience(from.audience);
            setTitle(from.title);
            setMessage(from.message);
          }}
        />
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
        <Segmented<RemindIn>
          label="When"
          value={when}
          onChange={setWhen}
          options={[
            { value: 'none', label: 'Now' },
            { value: 'evening', label: '6 pm' },
            { value: 'tomorrow', label: 'Tomorrow 9 am' },
          ]}
        />
        {send.isSuccess ? (
          <Text color={colors.success} accessibilityLiveRegion="polite">
            {send.data.status === 'SCHEDULED' ? `Will be sent ${formatDate(send.data.sendAt)}, ${formatTime(send.data.sendAt)}.` : `Sent to ${send.data.recipientCount} members.`}
          </Text>
        ) : null}
        <Button
          label={`${when === 'none' ? 'Send' : 'Schedule'} to ${reach} ${reach === 1 ? 'member' : 'members'}`}
          icon="send-outline"
          onPress={() => send.mutate()}
          disabled={(!reach && when === 'none') || title.trim().length < 2 || message.trim().length < 2}
          loading={send.isPending}
        />
        <Text variant="small" muted>To message one person, open them from Members.</Text>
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
