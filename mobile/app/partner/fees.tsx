import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getGymFees } from '@/api/gym';
import type { Fee } from '@/api/types';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Card, StatusPill } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { Field } from '@/components/Field';
import { QueryList } from '@/components/QueryList';
import { TakePayment } from '@/components/TakePayment';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatDate, formatMoney, isOverdue, isOutstandingFee } from '@/lib/format';
import { space } from '@/theme';

const group = (f: Fee) => (f.status === 'PAID' ? 'Paid' : isOverdue(f) ? 'Overdue' : isOutstandingFee(f) ? 'Pending' : 'Other');

export default function PartnerFees() {
  const gymId = useWorkGym();
  const router = useRouter();
  const [filter, setFilter] = useState<string>();
  const [search, setSearch] = useState('');
  const fees = useQuery({ queryKey: ['gym', gymId, 'fees'], queryFn: () => getGymFees(gymId!), enabled: !!gymId });

  const q = search.trim().toLowerCase();
  const time = (d: string) => new Date(d).getTime();
  const items = (fees.data ?? [])
    .filter((f) => (filter ? group(f) === filter : isOutstandingFee(f)) && (f.member?.user.username ?? '').toLowerCase().includes(q))
    // Unpaid: soonest due first. Paid: latest first.
    .sort((a, b) => (filter === 'Paid' ? time(b.paymentDate) - time(a.paymentDate) : time(a.dueDate) - time(b.dueDate)));
  const total = items.reduce((s, f) => s + Number(f.amount), 0);

  return (
    <QueryList
      title="Fees"
      subtitle={fees.data ? `${items.length} fees, ${formatMoney(total)} ${filter === 'Paid' ? 'paid' : 'outstanding'}` : undefined}
      query={fees}
      items={fees.data ? items : undefined}
      keyExtractor={(f) => f.id}
      header={
        <>
          <Field label="Search" placeholder="Member name" value={search} onChangeText={setSearch} autoCorrect={false} />
          <Chips label="Show" options={['Pending', 'Overdue', 'Paid']} value={filter} onChange={setFilter} all="All unpaid" />
        </>
      }
      renderItem={(f) => (
        <Card>
          <View style={styles.between}>
            <Text variant="label" style={styles.fill}>{f.member?.user.username ?? 'Member'}</Text>
            <StatusPill status={isOverdue(f) ? 'OVERDUE' : f.status} />
          </View>
          <Text muted>
            {formatMoney(f.amount)}, {f.status === 'PAID' ? `paid ${formatDate(f.paymentDate)}` : `due ${formatDate(f.dueDate)}`}
          </Text>
          {isOutstandingFee(f) ? <TakePayment fee={f} /> : null}
          <Button compact variant="ghost" label="Open member" onPress={() => router.push({ pathname: '/members/[id]', params: { id: f.memberId } })} />
        </Card>
      )}
      empty={{ title: filter === 'Paid' ? 'No payments here' : 'Nothing to collect' }}
    />
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
});
