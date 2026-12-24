import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PAYMENT_METHODS } from '@/api/manage';
import { getPurchases, updatePurchase } from '@/api/shop';
import { Button } from '@/components/Button';
import { Card, StatusPill } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { QueryList } from '@/components/QueryList';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { categoryName, formatDate, formatMoney } from '@/lib/format';
import { space } from '@/theme';

export default function Purchases() {
  const gymId = useWorkGym()!;
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string>();
  const [paying, setPaying] = useState<string>();
  const purchases = useQuery({ queryKey: ['gym', gymId, 'purchases'], queryFn: () => getPurchases(gymId), enabled: !!gymId });
  const act = useMutation({
    mutationFn: ({ id, method }: { id: string; method?: string }) => updatePurchase(id, method ? 'pay' : 'receive', method),
    onSuccess: () => setPaying(undefined),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['gym', gymId] }),
  });
  const items = purchases.data?.filter((p) => !filter || (filter === 'To receive' ? p.status === 'ORDERED' : !p.paidAt && p.status !== 'CANCELLED'));

  return (
    <QueryList
      edges={['bottom']}
      query={purchases}
      items={items}
      keyExtractor={(p) => p.id}
      header={
        <>
          <Chips label="Show" options={['To receive', 'To pay']} value={filter} onChange={setFilter} all="All" />
          <FormError error={act.error} />
        </>
      }
      renderItem={(p) => {
        const canPay = !p.paidAt && p.status !== 'CANCELLED';
        return (
          <Card>
            <Text variant="label">{p.supplierName}, {formatMoney(p.total)}</Text>
            <Text variant="small" muted>{formatDate(p.createdAt)}. {p.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</Text>
            <View style={styles.row}>
              <StatusPill status={p.status} tone={p.status === 'RECEIVED' ? 'success' : p.status === 'ORDERED' ? 'warning' : 'neutral'} />
              {p.status !== 'CANCELLED' ? <StatusPill status={p.paidAt ? 'PAID' : 'UNPAID'} tone={p.paidAt ? 'success' : 'danger'} /> : null}
            </View>
            {paying === p.id ? (
              <Chips label="Paid by" options={PAYMENT_METHODS} onChange={(method) => act.mutate({ id: p.id, method })} text={categoryName} />
            ) : null}
            <View style={styles.row}>
              {p.status === 'ORDERED' ? <Button compact label="Mark received" onPress={() => act.mutate({ id: p.id })} loading={act.isPending && act.variables.id === p.id && !act.variables.method} /> : null}
              {canPay && paying !== p.id ? <Button compact variant="secondary" label="Pay bill" onPress={() => setPaying(p.id)} /> : null}
            </View>
          </Card>
        );
      }}
      empty={{ title: 'No purchases here', body: 'Order stock from suppliers on the website, under Inventory & POS.' }}
    />
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
