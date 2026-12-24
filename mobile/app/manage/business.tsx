import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getBusiness } from '@/api/shop';
import { Button } from '@/components/Button';
import { Card, ListRow, Stat } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { ErrorState, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { categoryName, formatMoney } from '@/lib/format';
import { useTheme } from '@/providers/ThemeProvider';
import { radius, space } from '@/theme';

const monthName = (key: string, month: 'long' | 'short') => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y!, m! - 1, 1).toLocaleDateString('en-IN', month === 'long' ? { month, year: 'numeric' } : { month });
};

export default function BusinessScreen() {
  const gymId = useWorkGym()!;
  const router = useRouter();
  const { colors } = useTheme();
  const [back, setBack] = useState(0);
  const query = useQuery({ queryKey: ['gym', gymId, 'business', back], queryFn: () => getBusiness(gymId, back), enabled: !!gymId, placeholderData: keepPreviousData });

  if (query.isPending) return <Screen edges={['bottom']} scroll={false}><Loading /></Screen>;
  if (query.isError) return <Screen edges={['bottom']} scroll={false}><ErrorState error={query.error} onRetry={() => query.refetch()} /></Screen>;

  const { current: c, months, byMethod, byCategory, toCollect, toPay, stock } = query.data;
  const most = Math.max(...months.flatMap((m) => [m.moneyIn, m.moneyOut]), 1);
  const line = (label: string, amount: number, bold?: boolean) => (
    <View key={label} style={styles.between}>
      <Text variant={bold ? 'label' : undefined} muted={!bold}>{label}</Text>
      <Text variant={bold ? 'label' : undefined}>{amount < 0 ? '-' : ''}{formatMoney(Math.abs(amount))}</Text>
    </View>
  );

  return (
    <Screen edges={['bottom']} refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      <View style={styles.between}>
        <Button compact variant="secondary" icon="chevron-back" label="Earlier" onPress={() => setBack(back + 1)} disabled={back >= 60} />
        <Text variant="heading" accessibilityLiveRegion="polite">{monthName(c.month, 'long')}</Text>
        <Button compact variant="secondary" icon="chevron-forward" label="Later" onPress={() => setBack(back - 1)} disabled={back === 0} />
      </View>
      <View style={styles.stats}>
        <Stat label="Money in" value={c.moneyIn} format={formatMoney} icon="arrow-down-outline" tone="success" />
        <Stat label="Money out" value={c.moneyOut} format={formatMoney} icon="arrow-up-outline" tone="warning" />
        <Stat label={c.profit < 0 ? 'Loss' : 'Profit'} value={Math.abs(c.profit)} format={formatMoney} icon="trending-up-outline" tone={c.profit < 0 ? 'danger' : 'accent'} />
      </View>

      <Card>
        <View style={styles.between}>
          <Text variant="heading">Last six months</Text>
          <Text variant="small" muted><Text variant="small" color={colors.success}>■</Text> In  <Text variant="small" color={colors.warning}>■</Text> Out</Text>
        </View>
        {months.map((m) => (
          <View key={m.month} style={styles.month} accessible accessibilityLabel={`${monthName(m.month, 'long')}: ${formatMoney(m.moneyIn)} in, ${formatMoney(m.moneyOut)} out`}>
            <Text variant="small" muted style={styles.monthName}>{monthName(m.month, 'short')}</Text>
            <View style={styles.bars}>
              <View style={[styles.bar, { width: `${(m.moneyIn / most) * 100}%`, backgroundColor: colors.success }]} />
              <View style={[styles.bar, { width: `${(m.moneyOut / most) * 100}%`, backgroundColor: colors.warning }]} />
            </View>
            <Text variant="small" style={styles.amount}>{m.profit < 0 ? '-' : ''}{formatMoney(Math.abs(m.profit))}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <Text variant="heading">Profit and loss</Text>
        {line('Fees', c.fees)}
        {line('Shop sales', c.sales)}
        {line('Money in', c.moneyIn, true)}
        {byCategory.map((p) => line(categoryName(p.name), p.total))}
        {line('Salaries (payroll)', c.salaries)}
        {line('Supplier bills', c.purchases)}
        {line('Money out', c.moneyOut, true)}
        {line(c.profit < 0 ? 'Loss' : 'Profit', c.profit, true)}
      </Card>

      {byMethod.length ? (
        <Card>
          <Text variant="heading">How people paid</Text>
          {byMethod.map((p) => line(categoryName(p.name), p.total))}
        </Card>
      ) : null}

      <Text variant="heading">Still open</Text>
      <ListRow icon="cash-outline" title={`${formatMoney(toCollect.total)} to collect`} subtitle={`${toCollect.count} unpaid fees`} onPress={() => router.navigate('/partner/fees')} />
      <ListRow icon="cube-outline" title={`${formatMoney(toPay.suppliers.total)} to suppliers`} subtitle={`${toPay.suppliers.count} unpaid bills`} onPress={() => router.navigate('/manage/purchases')} />
      <ListRow icon="people-outline" title={`${formatMoney(toPay.salaries.total)} in salaries`} subtitle={`${toPay.salaries.count} payslips not paid. Pay them on the website.`} />
      {stock.low.length ? (
        <ListRow icon="alert-circle-outline" title="Running low in the shop" subtitle={stock.low.map((p) => `${p.name} (${p.stock})`).join(', ')} subtitleLines={4} onPress={() => router.navigate('/manage/shop')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  month: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  monthName: { width: 34 },
  bars: { flex: 1, gap: 3 },
  bar: { height: 8, borderRadius: radius.pill },
  amount: { width: 84, textAlign: 'right' },
});
