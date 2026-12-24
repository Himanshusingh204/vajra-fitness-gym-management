import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { getMember, getMemberFees } from '@/api/gym';
import { addFee, getMemberships, messageMember, renewMembership, setMemberStatus } from '@/api/manage';
import { getPlans } from '@/api/more';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card, ListRow, StatusPill } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { ContactButtons } from '@/components/ContactButtons';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { ErrorState, FormError, Loading } from '@/components/States';
import { TakePayment } from '@/components/TakePayment';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { daysLeftLabel, daysUntil, formatDate, formatMoney, isOutstandingFee, isOverdue, localDateKey, statusLabel } from '@/lib/format';
import { useTheme } from '@/providers/ThemeProvider';
import { space } from '@/theme';

type Form = 'message' | 'fee' | 'renew';

export default function MemberDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const gymId = useWorkGym()!;
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form | null>(null);
  const [done, setDone] = useState('');
  const member = useQuery({ queryKey: ['member-detail', id], queryFn: () => getMember(id) });
  const fees = useQuery({ queryKey: ['member', 'fees', id], queryFn: () => getMemberFees(id) });
  const memberships = useQuery({ queryKey: ['gym', gymId, 'memberships', id], queryFn: () => getMemberships(gymId, id), enabled: !!gymId });

  const refresh = () => {
    member.refetch();
    fees.refetch();
    memberships.refetch();
  };
  const saved = (text: string) => {
    setForm(null);
    setDone(text);
    refresh();
    queryClient.invalidateQueries({ queryKey: ['gym', gymId] });
  };
  const setStatus = useMutation({
    mutationFn: (status: 'ACTIVE' | 'INACTIVE') => setMemberStatus(id, status),
    onSuccess: (_r, status) => saved(status === 'ACTIVE' ? 'Member approved.' : 'Member set to inactive.'),
  });

  if (member.isPending) return <Screen edges={['bottom']} scroll={false}><Loading /></Screen>;
  if (member.isError) return <Screen edges={['bottom']} scroll={false}><ErrorState error={member.error} onRetry={refresh} /></Screen>;

  const m = member.data;
  const current = memberships.data?.[0];
  const canRenew = !!current && current.status !== 'FROZEN';
  const open = (f: Form) => {
    setDone('');
    setForm(form === f ? null : f);
  };

  return (
    <Screen edges={['bottom']} refreshing={member.isRefetching || fees.isRefetching} onRefresh={refresh}>
      <Card>
        <Avatar name={m.user.username} size={60} />
        <Text variant="heading">{m.user.username}</Text>
        <StatusPill status={m.status} />
        {m.user.email ? <Text muted>{m.user.email}</Text> : null}
        {m.user.phone ? <Text muted>{m.user.phone}</Text> : null}
        <Text muted>Plan: {current?.plan?.name ?? m.membershipPlan?.name ?? 'None'}</Text>
        {current ? <Text muted>Ends {formatDate(current.endDate)} ({daysLeftLabel(daysUntil(current.endDate)).toLowerCase()})</Text> : null}
        <Text muted>Joined {formatDate(m.joiningDate)}</Text>
        <ContactButtons phone={m.user.phone} text={`Hi ${m.user.username}, this is ${m.gym.name}.`} />
        <View style={styles.row}>
          {m.status === 'PENDING' ? (
            <>
              <Button compact icon="checkmark" label="Approve" onPress={() => setStatus.mutate('ACTIVE')} loading={setStatus.isPending && setStatus.variables === 'ACTIVE'} />
              <Button compact variant="danger" label="Reject" onPress={() => setStatus.mutate('INACTIVE')} loading={setStatus.isPending && setStatus.variables === 'INACTIVE'} />
            </>
          ) : null}
          {m.status === 'ACTIVE' ? <Button compact variant="secondary" icon="chatbubble-outline" label="Message" onPress={() => open('message')} /> : null}
          {canRenew ? <Button compact variant="secondary" icon="refresh-outline" label="Renew" onPress={() => open('renew')} /> : null}
          <Button compact variant="secondary" icon="add" label="Add a fee" onPress={() => open('fee')} />
        </View>
        <FormError error={setStatus.error} />
        {done ? <Text color={colors.success} accessibilityLiveRegion="polite">{done}</Text> : null}
      </Card>

      {form === 'message' ? <MessageForm gymId={gymId} memberId={id} onDone={() => saved(`Message sent to ${m.user.username}.`)} /> : null}
      {form === 'fee' ? <FeeForm gymId={gymId} memberId={id} onDone={() => saved('Fee added.')} /> : null}
      {form === 'renew' && current ? <RenewForm gymId={gymId} membershipId={current.id} planId={current.plan?.id} onDone={() => saved('Membership renewed. Its fee is below.')} /> : null}

      <Text variant="heading">Fees</Text>
      {fees.isPending ? (
        <Loading />
      ) : fees.isError ? (
        <ErrorState error={fees.error} onRetry={() => fees.refetch()} />
      ) : fees.data.length === 0 ? (
        <Text muted>No fees recorded.</Text>
      ) : (
        fees.data.map((f) =>
          isOutstandingFee(f) ? (
            <Card key={f.id}>
              <View style={styles.between}>
                <Text variant="label">{formatMoney(f.amount)}, due {formatDate(f.dueDate)}</Text>
                <StatusPill status={isOverdue(f) ? 'OVERDUE' : f.status} />
              </View>
              <TakePayment fee={f} />
            </Card>
          ) : (
            <ListRow key={f.id} title={formatMoney(f.amount)} subtitle={f.status === 'PAID' ? `Paid ${formatDate(f.paymentDate)}` : statusLabel(f.status)} right={<StatusPill status={f.status} />} />
          ),
        )
      )}
    </Screen>
  );
}

type FormProps = { gymId: string; memberId: string; onDone: () => void };

function MessageForm({ gymId, memberId, onDone }: FormProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const send = useMutation({ mutationFn: () => messageMember(gymId, memberId, title.trim(), message.trim()), onSuccess: onDone });
  return (
    <Card>
      <Text variant="heading">Send a message</Text>
      <Text variant="small" muted>They see it in their account, as a notification and by email.</Text>
      <FormError error={send.error} />
      <Field label="Title" value={title} onChangeText={setTitle} maxLength={100} />
      <Field label="Message" value={message} onChangeText={setMessage} maxLength={1000} multiline style={styles.message} />
      <Button label="Send" icon="send-outline" onPress={() => send.mutate()} loading={send.isPending} disabled={title.trim().length < 2 || message.trim().length < 2} />
    </Card>
  );
}

const DUE = { 'Due today': 0, 'In 7 days': 7, 'In 30 days': 30 } as const;

function FeeForm({ gymId, memberId, onDone }: FormProps) {
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [when, setWhen] = useState('Paid now');
  const add = useMutation({
    mutationFn: () => {
      const due = new Date();
      due.setDate(due.getDate() + (DUE[when as keyof typeof DUE] ?? 0));
      return addFee(gymId, {
        memberId,
        amount: Number(amount),
        notes: notes.trim() || undefined,
        dueDate: localDateKey(due),
        ...(when === 'Paid now' ? { status: 'PAID', paymentMethod: 'CASH' } : { status: 'PENDING' }),
      });
    },
    onSuccess: onDone,
  });
  return (
    <Card>
      <Text variant="heading">Add a fee</Text>
      <FormError error={add.error} />
      <Field label="Amount (₹)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
      <Field label="What for (optional)" value={notes} onChangeText={setNotes} maxLength={200} />
      <Chips label="Payment" options={['Paid now', ...Object.keys(DUE)]} value={when} onChange={(w) => setWhen(w!)} text={(w) => (w === 'Paid now' ? 'Paid now in cash' : w)} required />
      <Button label="Add fee" onPress={() => add.mutate()} loading={add.isPending} disabled={!(Number(amount) > 0)} />
    </Card>
  );
}

function RenewForm({ gymId, membershipId, planId, onDone }: { gymId: string; membershipId: string; planId?: string; onDone: () => void }) {
  const plans = useQuery({ queryKey: ['gym', gymId, 'plans'], queryFn: () => getPlans(gymId) });
  const [chosen, setChosen] = useState(planId);
  const renew = useMutation({ mutationFn: () => renewMembership(gymId, membershipId, chosen), onSuccess: onDone });
  const options = plans.data?.filter((p) => p.isActive || p.id === planId) ?? [];
  return (
    <Card>
      <Text variant="heading">Renew membership</Text>
      <Text variant="small" muted>Starts when the current one ends, or today if it already has.</Text>
      <FormError error={renew.error} />
      {plans.isPending ? (
        <Loading />
      ) : (
        <Chips label="Plan" options={options.map((p) => p.id)} value={chosen} onChange={(p) => setChosen(p)} required text={(p) => { const plan = options.find((x) => x.id === p)!; return `${plan.name}, ${formatMoney(plan.price)}`; }} />
      )}
      <Button label="Renew" icon="refresh-outline" onPress={() => renew.mutate()} loading={renew.isPending} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, flexWrap: 'wrap' },
  message: { minHeight: 96, textAlignVertical: 'top' },
});
